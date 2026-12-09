// Refunds. Money only ever moves from here, and only through an order_refunds row,
// so a refund can never be issued twice and every rupee is traceable.
//
//  prepaid (Razorpay) -> refunded to the ORIGINAL payment method via Razorpay
//  COD                -> no gateway payment exists; the refund is queued as
//                        'manual_pending' and an admin pays the customer's UPI,
//                        then calls markManualRefundPaid(reference)
import "dotenv/config";
import Razorpay from "razorpay";
import { pool } from "../config/db.js";

const clean = (v) => String(v ?? "").replace(/['"]/g, "").trim();

let rzp = null;
const getRazorpay = () => {
  if (rzp) return rzp;
  const key_id = clean(process.env.RAZORPAY_KEY_ID);
  const key_secret = clean(process.env.RAZORPAY_KEY_SECRET);
  if (!key_id || !key_secret) return null;
  rzp = new Razorpay({ key_id, key_secret });
  return rzp;
};
export const __setRazorpayForTests = (x) => {
  rzp = x;
};

/* ------------------------------------------------------------------ */
/* create the refund row (call INSIDE your DB transaction)             */
/* ------------------------------------------------------------------ */
export const createRefundRecord = async (
  client,
  { orderId, returnId = null, kind, amount, method, paymentId = null, payoutUpi = null }
) => {
  const existing = returnId
    ? await client.query("SELECT * FROM order_refunds WHERE return_id = $1;", [returnId])
    : await client.query(
        "SELECT * FROM order_refunds WHERE order_id = $1 AND kind = 'cancellation';",
        [String(orderId)]
      );
  if (existing.rows[0]) return existing.rows[0];

  const { rows } = await client.query(
    `INSERT INTO order_refunds
       (order_id, return_id, kind, amount, method, status, razorpay_payment_id, payout_upi)
     VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7)
     RETURNING *;`,
    [String(orderId), returnId, kind, amount, method, paymentId, payoutUpi]
  );
  return rows[0];
};

/* ------------------------------------------------------------------ */
/* keep orders / order_returns in step with the refund                 */
/* ------------------------------------------------------------------ */
const updateRefund = async (id, { status, razorpayRefundId = null, error = null, reference = null }) => {
  const { rows } = await pool.query(
    `UPDATE order_refunds
        SET status = $1,
            razorpay_refund_id = COALESCE($2, razorpay_refund_id),
            error = $3,
            reference = COALESCE($4, reference),
            updated_at = NOW()
      WHERE id = $5
      RETURNING *;`,
    [status, razorpayRefundId, error, reference, id]
  );
  const refund = rows[0];

  await pool.query("UPDATE orders SET refund_status = $1 WHERE id::text = $2::text;", [
    status,
    refund.order_id,
  ]);

  if (refund.return_id) {
    const returnStatus =
      status === "processed" || status === "processing" || status === "manual_paid"
        ? "refunded"
        : status === "manual_pending"
        ? "refund_pending"
        : status === "failed"
        ? "refund_failed"
        : null;
    if (returnStatus) {
      await pool.query(
        `UPDATE order_returns
            SET status = $1, updated_at = NOW(),
                refunded_at = CASE WHEN $1 = 'refunded' THEN NOW() ELSE refunded_at END
          WHERE id = $2;`,
        [returnStatus, refund.return_id]
      );
    }
  }
  return refund;
};

/* ------------------------------------------------------------------ */
/* send the money (call AFTER the transaction has committed)           */
/* ------------------------------------------------------------------ */
export const processRefund = async (refundId) => {
  const { rows } = await pool.query("SELECT * FROM order_refunds WHERE id = $1;", [refundId]);
  const r = rows[0];
  if (!r) return null;
  if (["processed", "processing", "manual_paid"].includes(r.status)) return r; // already done

  // COD (or anything without a gateway payment): queue for a manual UPI payout
  if (r.method === "manual") {
    return updateRefund(r.id, { status: "manual_pending" });
  }

  const gateway = getRazorpay();
  const paymentId = r.razorpay_payment_id;
  if (!gateway || !paymentId || paymentId === "CASH_ON_DELIVERY") {
    return updateRefund(r.id, {
      status: "failed",
      error: "Razorpay is not configured or the order has no online payment id.",
    });
  }

  // never refund more than the customer paid
  const { rows: sumRows } = await pool.query(
    `SELECT COALESCE(SUM(f.amount), 0) AS already, o.total_price
       FROM orders o
       LEFT JOIN order_refunds f
              ON f.order_id = o.id::text AND f.id <> $2 AND f.status NOT IN ('failed', 'pending')
      WHERE o.id::text = $1::text
      GROUP BY o.total_price;`,
    [r.order_id, r.id]
  );
  const already = Number(sumRows[0]?.already || 0);
  const total = Number(sumRows[0]?.total_price || 0);
  if (already + Number(r.amount) > total + 0.01) {
    return updateRefund(r.id, {
      status: "failed",
      error: `Refund of ${r.amount} would exceed the order total (${total}, already refunded ${already}).`,
    });
  }

  try {
    // crash-safety: if a previous attempt reached Razorpay but we missed the reply, don't refund twice
    try {
      const list = await gateway.payments.fetchMultipleRefund(paymentId, { count: 100 });
      const hit = (list?.items || []).find((x) => String(x?.notes?.refund_row_id) === String(r.id));
      if (hit) {
        return updateRefund(r.id, {
          status: hit.status === "processed" ? "processed" : "processing",
          razorpayRefundId: hit.id,
        });
      }
    } catch (_) {
      /* lookup is best-effort */
    }

    const refund = await gateway.payments.refund(paymentId, {
      amount: Math.round(Number(r.amount) * 100), // paise
      speed: "optimum",
      receipt: `rfd_${r.id}`,
      notes: { refund_row_id: String(r.id), order_id: String(r.order_id), kind: r.kind },
    });

    console.log("[Refund] Razorpay refund created:", refund.id, refund.status, "row", r.id);
    return updateRefund(r.id, {
      status: refund.status === "processed" ? "processed" : "processing",
      razorpayRefundId: refund.id,
    });
  } catch (err) {
    const msg = err?.error?.description || err?.message || "Razorpay refund failed";
    console.error("[Refund] FAILED row", r.id, msg);
    return updateRefund(r.id, { status: "failed", error: String(msg).slice(0, 500) });
  }
};

// admin paid a COD customer by UPI/bank transfer
export const markManualRefundPaid = async (refundId, reference) => {
  const { rows } = await pool.query("SELECT * FROM order_refunds WHERE id = $1;", [refundId]);
  const r = rows[0];
  if (!r) throw new Error("Refund not found.");
  if (r.method !== "manual") throw new Error("Only manual (COD) refunds can be marked paid.");
  if (r.status === "manual_paid") return r;
  return updateRefund(r.id, { status: "manual_paid", reference: String(reference).trim() });
};