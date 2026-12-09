import { pool } from "../config/db.js";
import {
  RETURN_WINDOW_DAYS,
  RETURN_REASONS,
  CANCEL_REASONS,
  syncOrderShipments,
  markOrderDeliveredIfComplete,
  decideCancellation,
  computeReturnEligibility,
} from "../services/orderPolicyService.js";
import { createRefundRecord, processRefund, markManualRefundPaid } from "../services/refundService.js";
import {
  createReturnShipments,
  retryReturnBooking,
  setReturnTracking,
  syncReturnShipments,
  confirmReceived,
  cancelReturnShipments,
  listSellerReturns,
} from "../services/returnShipmentService.js";

const UPI_REGEX = /^[\w.\-]{2,256}@[A-Za-z]{2,64}$/;

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */
// Admin guard. Set ADMIN_ROLES=admin,super_admin (whatever role strings your JWT uses) in .env.
export const requireSeller = (req, res, next) => {
  if (!req.user || req.user.role !== "seller") {
    return res.status(403).json({ message: "Seller access required." });
  }
  next();
};

export const requireAdmin = (req, res, next) => {
  const allowed = (process.env.ADMIN_ROLES || "admin,super_admin").split(",").map((s) => s.trim());
  if (!req.user || !allowed.includes(req.user.role)) {
    return res.status(403).json({ message: "Admin access required." });
  }
  next();
};

// order + live courier state + items + earlier returns (read-only, no locks)
const loadOrderContext = async (orderId, userId) => {
  const { rows: found } = await pool.query(
    "SELECT * FROM orders WHERE id::text = $1::text AND user_id::text = $2::text LIMIT 1;",
    [String(orderId), String(userId)]
  );
  if (found.length === 0) return null;

  const shipments = await syncOrderShipments(found[0]);
  await markOrderDeliveredIfComplete(found[0], shipments);

  const { rows: fresh } = await pool.query("SELECT * FROM orders WHERE id::text = $1::text;", [
    String(orderId),
  ]);
  const order = fresh[0];

  // status was set to Delivered by an admin without a date -> start the return window now, once
  if (/deliver/i.test(order.status || "") && !order.delivered_at) {
    await pool.query("UPDATE orders SET delivered_at = NOW() WHERE id::text = $1::text;", [
      String(order.id),
    ]);
    order.delivered_at = new Date();
  }

  const { rows: items } = await pool.query(
    `SELECT oi.product_id, oi.name, oi.image, oi.price, oi.quantity, p.seller_id
       FROM order_items oi
       LEFT JOIN products p ON p.id::text = oi.product_id::text
      WHERE oi.order_id::text = $1::text
      ORDER BY oi.id;`,
    [String(order.id)]
  );
  const { rows: returns } = await pool.query(
    "SELECT * FROM order_returns WHERE order_id = $1 ORDER BY id DESC;",
    [String(order.id)]
  );
  return { order, shipments, items, returns };
};

/* ------------------------------------------------------------------ */
/* CUSTOMER: what can I do with this order?                            */
/* GET /orders/:orderId/eligibility                                    */
/* ------------------------------------------------------------------ */
export const getOrderEligibility = async (req, res) => {
  try {
    const ctx = await loadOrderContext(req.params.orderId, req.user.id);
    if (!ctx) return res.status(404).json({ message: "Order not found." });

    const cancel = decideCancellation({ order: ctx.order, shipments: ctx.shipments });
    const items = computeReturnEligibility({
      order: ctx.order,
      items: ctx.items,
      shipments: ctx.shipments,
      returns: ctx.returns,
    });

    return res.status(200).json({
      orderId: ctx.order.id,
      isCod: ctx.order.payment_id === "CASH_ON_DELIVERY",
      cancel: { allowed: cancel.allowed, reason: cancel.reason || null },
      returnWindowDays: RETURN_WINDOW_DAYS,
      returnReasons: RETURN_REASONS,
      cancelReasons: CANCEL_REASONS,
      items,
      returns: ctx.returns,
    });
  } catch (error) {
    console.error("Eligibility error:", error);
    return res.status(500).json({ message: "Could not check order eligibility." });
  }
};

/* ------------------------------------------------------------------ */
/* CUSTOMER: request a return                                          */
/* POST /orders/:orderId/return                                        */
/* body: { items:[{product_id, quantity}], reason, comment?, images?[], payout_upi? (COD) } */
/* ------------------------------------------------------------------ */
export const requestReturn = async (req, res) => {
  const client = await pool.connect();
  try {
    const { orderId } = req.params;
    const { items, reason, comment = "", images = [], payout_upi } = req.body || {};

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "Select at least one item to return." });
    }
    if (!RETURN_REASONS.includes(reason)) {
      return res.status(400).json({ message: "Please choose a valid return reason." });
    }

    // network call to the courier happens BEFORE we take a lock
    const ctx = await loadOrderContext(orderId, req.user.id);
    if (!ctx) return res.status(404).json({ message: "Order not found." });

    await client.query("BEGIN");
    await client.query("SELECT id FROM orders WHERE id::text = $1::text FOR UPDATE;", [String(ctx.order.id)]);

    // re-read returns under the lock so two quick clicks can't both pass
    const { rows: returns } = await client.query(
      "SELECT * FROM order_returns WHERE order_id = $1 ORDER BY id DESC;",
      [String(ctx.order.id)]
    );
    const eligibility = computeReturnEligibility({
      order: ctx.order,
      items: ctx.items,
      shipments: ctx.shipments,
      returns,
    });

    const picked = [];
    let refundAmount = 0;
    for (const wanted of items) {
      const e = eligibility.find((x) => String(x.product_id) === String(wanted.product_id));
      const qty = Number(wanted.quantity);
      const fail = (message) => {
        throw Object.assign(new Error(message), { http: 400 });
      };
      if (!e) fail("One of the items is not part of this order.");
      if (!e.eligible) fail(`"${e.name}": ${e.reason}`);
      if (!Number.isInteger(qty) || qty < 1 || qty > e.returnable_qty) {
        fail(`"${e.name}": you can return at most ${e.returnable_qty}.`);
      }
      if (picked.some((p) => String(p.product_id) === String(e.product_id))) {
        fail("Each item can only be listed once.");
      }
      picked.push({ product_id: e.product_id, name: e.name, image: e.image, price: e.price, quantity: qty });
      refundAmount += e.price * qty;
    }
    refundAmount = Math.round(refundAmount * 100) / 100;

    const isCod = ctx.order.payment_id === "CASH_ON_DELIVERY";
    const upi = String(payout_upi || "").trim();
    if (isCod && !UPI_REGEX.test(upi)) {
      throw Object.assign(new Error("Enter a valid UPI ID (like name@bank) to receive your refund."), {
        http: 400,
      });
    }

    // never promise more than the customer paid
    const { rows: money } = await client.query(
      `SELECT
         COALESCE((SELECT SUM(amount) FROM order_refunds WHERE order_id = $1 AND status <> 'failed'), 0) AS refunded,
         COALESCE((SELECT SUM(refund_amount) FROM order_returns
                    WHERE order_id = $1 AND status IN ('requested','approved','picked_up','received')), 0) AS in_flight;`,
      [String(ctx.order.id)]
    );
    if (
      Number(money[0].refunded) + Number(money[0].in_flight) + refundAmount >
      Number(ctx.order.total_price) + 0.01
    ) {
      throw Object.assign(new Error("Refund amount exceeds what was paid for this order."), { http: 400 });
    }

    const cleanImages = (Array.isArray(images) ? images : [])
      .filter((u) => typeof u === "string" && /^https?:\/\//.test(u))
      .slice(0, 5);

    const { rows } = await client.query(
      `INSERT INTO order_returns
         (order_id, user_id, status, reason, comment, images, items, refund_amount, refund_method, payout_upi)
       VALUES ($1, $2, 'requested', $3, $4, $5, $6, $7, $8, $9)
       RETURNING *;`,
      [
        String(ctx.order.id),
        String(req.user.id),
        reason,
        String(comment).slice(0, 500),
        JSON.stringify(cleanImages),
        JSON.stringify(picked),
        refundAmount,
        isCod ? "manual" : "original",
        isCod ? upi : null,
      ]
    );
    await client.query("COMMIT");

    return res.status(201).json({
      message: "Return request submitted. We'll review it shortly.",
      return: rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    if (error.http) return res.status(error.http).json({ message: error.message });
    console.error("Request return error:", error);
    return res.status(500).json({ message: "Could not submit the return request." });
  } finally {
    client.release();
  }
};

// POST /returns/:returnId/cancel  (customer changes their mind before approval)
export const cancelMyReturn = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `UPDATE order_returns SET status = 'cancelled', updated_at = NOW()
        WHERE id = $1 AND user_id = $2 AND status = 'requested'
        RETURNING *;`,
      [req.params.returnId, String(req.user.id)]
    );
    if (rows.length === 0) {
      return res.status(400).json({ message: "This return can no longer be cancelled." });
    }
    return res.status(200).json({ message: "Return request cancelled.", return: rows[0] });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const getMyReturns = async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT * FROM order_returns WHERE user_id = $1 ORDER BY id DESC;",
      [String(req.user.id)]
    );
    return res.status(200).json(rows);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

/* ------------------------------------------------------------------ */
/* ADMIN                                                               */
/* ------------------------------------------------------------------ */
// GET /admin/returns?status=requested
export const listReturnsAdmin = async (req, res) => {
  try {
    const params = [];
    let where = "";
    if (req.query.status) {
      params.push(String(req.query.status));
      where = "WHERE r.status = $1";
    }
    // refresh live courier status of returns that are on the road (best effort, never blocks the list)
    {
      const { rows: active } = await pool.query(
        `SELECT DISTINCT return_id FROM return_shipments rs JOIN order_returns r ON r.id = rs.return_id
          WHERE r.status IN ('approved', 'picked_up') AND rs.booking_status = 'booked' AND rs.delivered_at IS NULL
          LIMIT 20;`
      );
      await Promise.allSettled(active.map((a) => syncReturnShipments(a.return_id)));
    }

    const { rows } = await pool.query(
      `SELECT r.*, u.name AS customer, u.email, o.payment_id, o.total_price,
              COALESCE((SELECT json_agg(rs ORDER BY rs.id) FROM return_shipments rs WHERE rs.return_id = r.id), '[]') AS shipments,
              COALESCE((SELECT json_agg(f ORDER BY f.id) FROM order_refunds f WHERE f.return_id = r.id), '[]') AS refunds
         FROM order_returns r
         LEFT JOIN orders o ON o.id::text = r.order_id
         LEFT JOIN users  u ON u.id::text = r.user_id
         ${where}
        ORDER BY r.id DESC
        LIMIT 200;`,
      params
    );
    return res.status(200).json(rows);
  } catch (error) {
    console.error("List returns error:", error);
    return res.status(500).json({ message: error.message });
  }
};

// PATCH /admin/returns/:returnId
// body: { action: approve | reject | mark_picked_up | mark_received | retry_refund | mark_refund_paid,
//         admin_note?, restock? (bool, with mark_received), reference? (with mark_refund_paid) }
export const updateReturnStatus = async (req, res) => {
  const client = await pool.connect();
  let refundToProcess = null;
  let afterCommit = null; // network work that must run only after the DB change is stored
  try {
    const { returnId } = req.params;
    const {
      action,
      admin_note = "",
      restock = false,
      reference = "",
      shipment_id = null,
      tracking_id = "",
    } = req.body || {};

    await client.query("BEGIN");
    const { rows } = await client.query("SELECT * FROM order_returns WHERE id = $1 FOR UPDATE;", [returnId]);
    const ret = rows[0];
    if (!ret) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Return not found." });
    }

    const bad = async (message) => {
      await client.query("ROLLBACK");
      return res.status(400).json({ message });
    };
    const setStatus = (status, extra = "") =>
      client.query(
        `UPDATE order_returns SET status = $1, admin_note = COALESCE(NULLIF($2,''), admin_note),
                updated_at = NOW() ${extra} WHERE id = $3;`,
        [status, String(admin_note).slice(0, 500), ret.id]
      );

    if (action === "approve") {
      if (ret.status !== "requested") return bad("Only requested returns can be approved.");
      await setStatus("approved");
      // book the reverse pickup (customer address -> seller address) once the approval is stored
      afterCommit = () => createReturnShipments(ret.id);
    } else if (action === "reject") {
      if (!["requested", "approved"].includes(ret.status)) return bad("This return can't be rejected now.");
      if (!String(admin_note).trim()) return bad("Please enter a reason for rejecting.");
      if (ret.status === "approved") {
        const stopped = await cancelReturnShipments(ret.id); // cancels the courier pickup if not yet collected
        if (!stopped.ok) return bad(stopped.message);
      }
      await setStatus("rejected");
    } else if (action === "mark_picked_up") {
      if (ret.status !== "approved") return bad("Approve the return first.");
      await setStatus("picked_up", ", picked_up_at = COALESCE(picked_up_at, NOW())");
      await client.query(
        "UPDATE return_shipments SET picked_at = COALESCE(picked_at, NOW()) WHERE return_id = $1 AND booking_status <> 'cancelled';",
        [ret.id]
      );
    } else if (action === "mark_received") {
      if (ret.status !== "reverse_delivered") {
        return bad(
          "Refund is possible only after the item has reached the seller. " +
            "Wait for the courier to deliver it, or use 'Seller received' once the seller confirms."
        );
      }

      await setStatus("received", ", received_at = NOW()");

      if (restock) {
        for (const it of ret.items) {
          await client.query(
            "UPDATE products SET count = COALESCE(count, 0) + $1 WHERE id::text = $2::text;",
            [Number(it.quantity), String(it.product_id)]
          );
        }
        await client.query("UPDATE order_returns SET restocked = TRUE WHERE id = $1;", [ret.id]);
      }

      const { rows: ord } = await client.query(
        "SELECT payment_id FROM orders WHERE id::text = $1::text;",
        [ret.order_id]
      );
      refundToProcess = await createRefundRecord(client, {
        orderId: ret.order_id,
        returnId: ret.id,
        kind: "return",
        amount: ret.refund_amount,
        method: ret.refund_method === "manual" ? "manual" : "razorpay",
        paymentId: ord[0]?.payment_id || null,
        payoutUpi: ret.payout_upi,
      });
    } else if (action === "retry_pickup") {
      if (ret.status !== "approved") return bad("Pickup can only be re-booked for an approved return.");
      afterCommit = () => retryReturnBooking(ret.id);
    } else if (action === "set_tracking") {
      if (!["approved", "picked_up"].includes(ret.status)) return bad("This return is not waiting for a pickup.");
      if (!shipment_id) return bad("Package id is required.");
      const { rows: own } = await client.query(
        "SELECT id FROM return_shipments WHERE id = $1 AND return_id = $2;",
        [shipment_id, ret.id]
      );
      if (own.length === 0) return bad("That package does not belong to this return.");
      afterCommit = () => setReturnTracking(shipment_id, tracking_id);
    } else if (action === "mark_seller_received") {
      if (!["approved", "picked_up"].includes(ret.status)) return bad("This return is not in transit.");
      afterCommit = () =>
        confirmReceived({ returnId: ret.id, shipmentId: shipment_id || null, by: "admin", note: admin_note });
    } else if (action === "retry_refund") {
      if (ret.status !== "refund_failed") return bad("Only failed refunds can be retried.");
      const { rows: f } = await client.query("SELECT * FROM order_refunds WHERE return_id = $1;", [ret.id]);
      if (!f[0]) return bad("No refund record found.");
      await client.query("UPDATE order_refunds SET status = 'pending', error = NULL WHERE id = $1;", [f[0].id]);
      refundToProcess = f[0];
    } else if (action === "mark_refund_paid") {
      if (ret.status !== "refund_pending") return bad("This return is not waiting for a manual payout.");
      if (!String(reference).trim()) return bad("Enter the UPI/UTR reference of the payment you made.");
      const { rows: f } = await client.query("SELECT * FROM order_refunds WHERE return_id = $1;", [ret.id]);
      if (!f[0]) return bad("No refund record found.");
      await client.query("COMMIT");
      const paid = await markManualRefundPaid(f[0].id, reference);
      return res.status(200).json({ message: "Marked as refunded.", refund: paid });
    } else {
      return bad("Unknown action.");
    }

    await client.query("COMMIT");

    if (afterCommit) {
      try {
        await afterCommit();
      } catch (e) {
        console.error("Return follow-up failed:", e);
        return res.status(400).json({ message: e.message || "Follow-up action failed." });
      }
    }

    // money moves only after the status change is safely stored
    let refund = null;
    if (refundToProcess) refund = await processRefund(refundToProcess.id);

    const { rows: updated } = await pool.query("SELECT * FROM order_returns WHERE id = $1;", [ret.id]);
    const { rows: shipments } = await pool.query(
      "SELECT * FROM return_shipments WHERE return_id = $1 ORDER BY id;",
      [ret.id]
    );
    const msgs = {
      approve: shipments.some((s) => s.booking_status === "booked")
        ? "Return approved. Reverse pickup booked."
        : "Return approved, but the reverse pickup could not be booked automatically - use the pickup details to book it in Shypfy and paste the tracking id.",
      retry_pickup: "Pickup booking retried.",
      set_tracking: "Tracking id saved.",
      mark_seller_received: "Marked as received by the seller. You can refund now.",
    };
    return res.status(200).json({ message: msgs[action] || "Return updated.", return: updated[0], shipments, refund });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Update return error:", error);
    return res.status(500).json({ message: error.message || "Failed to update return." });
  } finally {
    client.release();
  }
};

// POST /admin/refunds/:refundId/retry  (cancellation refunds that failed)
export const retryRefundAdmin = async (req, res) => {
  try {
    await pool.query(
      "UPDATE order_refunds SET status = 'pending', error = NULL WHERE id = $1 AND status = 'failed';",
      [req.params.refundId]
    );
    const refund = await processRefund(Number(req.params.refundId));
    return res.status(200).json({ refund });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};


/* ------------------------------------------------------------------ */
/* SELLER: returns coming back to me                                    */
/* ------------------------------------------------------------------ */
// GET /seller/returns  (customer's street address is NOT shown to the seller)
export const getSellerReturns = async (req, res) => {
  try {
    const rows = await listSellerReturns(req.user.id);
    return res.status(200).json(
      rows.map((r) => ({
        ...r,
        pickup: { city: r.pickup?.city, state: r.pickup?.state, pin: r.pickup?.pin },
      }))
    );
  } catch (error) {
    console.error("Seller returns error:", error);
    return res.status(500).json({ message: error.message });
  }
};

// POST /seller/returns/:returnId/received   body: { note? }
export const sellerConfirmReceived = async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT status FROM order_returns WHERE id = $1;",
      [req.params.returnId]
    );
    if (!rows[0] || !["approved", "picked_up", "reverse_delivered"].includes(rows[0].status)) {
      return res.status(400).json({ message: "This return is not waiting for the seller." });
    }
    await confirmReceived({
      returnId: Number(req.params.returnId),
      by: "seller",
      sellerId: req.user.id,
      note: req.body?.note,
    });
    return res.status(200).json({ message: "Thanks! Receipt confirmed - the refund can now be released." });
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
};