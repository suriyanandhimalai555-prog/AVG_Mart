// server/services/returnShipmentService.js
//
// Reverse logistics for approved returns (Amazon / Flipkart style):
//   customer address  --courier-->  seller address      (one package per seller)
//
//   approve  -> createReturnShipments()  books a Shypfy reverse pickup per seller
//   courier  -> syncReturnShipments()    reads live status: picked from customer / delivered to seller
//   seller   -> confirmReceived()        seller (or admin) confirms the item really arrived
//   admin    -> refund                   allowed only after EVERY package reached its seller
//
// Shypfy reverse shipment (from the Shypfy API docs, "Reverse Shipments"):
//   payment_mode  = "Pickup"
//   return_reason = why the customer returns it
//   drop_location   = the CUSTOMER address     (docs: "semantically opposite to what happens on the ground")
//   pickup_location = the SELLER's registered Shypfy location (sellers.shypfy_pickup_alias)
//   return_location = ignored
// Shypfy then collects from the customer and delivers to the seller.
// If a booking fails (missing seller location, pincode not serviceable ...) the package is
// marked 'failed' with Shypfy's message, and the admin can still book it in the Shypfy
// dashboard and paste the tracking id (setReturnTracking). SHYPFY_REVERSE_MODE=manual skips the API.
import axios from "axios";
import { pool } from "../config/db.js";
import {
  SHYPFY_BASE,
  HTTP_TIMEOUT_MS,
  clean,
  text,
  posInt,
  money,
  phoneNumber,
  pinNumber,
  errText,
  extractTracking,
  getShypfyAuthToken,
  packageWeightGrams,
  getTrackingStatus,
  cancelCourierShipments,
} from "./shypfyService.js";
import { classifyCourierStatus } from "./courierStatus.js";

const REBOOKABLE_SQL = "('pending', 'failed', 'manual_needed')"; // constant, never user input

/* ------------------------------------------------------------------ */
/* address snapshots                                                   */
/* ------------------------------------------------------------------ */
const customerPickup = (addr, user) => ({
  name: text(user?.name || addr?.name, "Customer"),
  phone: phoneNumber(addr?.phone),
  address: [clean(addr?.street_name || addr?.streetName), clean(addr?.landmark)].filter(Boolean).join(", ") || "Customer address",
  city: text(addr?.city, "Bengaluru"),
  state: text(addr?.state, "Karnataka"),
  pin: pinNumber(addr?.pincode),
  country: "India",
});

const sellerDrop = (s) => ({
  name: text(s?.store_name || s?.owner_name || process.env.SHYPFY_SELLER_NAME, "AVG Mart Seller"),
  phone: phoneNumber(s?.phone || process.env.SHYPFY_SELLER_PHONE),
  address: text(s?.pickup_address || process.env.SHYPFY_SELLER_ADDRESS, "Seller address"),
  city: text(s?.city || process.env.SHYPFY_SELLER_CITY, "Bengaluru"),
  state: text(s?.state || process.env.SHYPFY_SELLER_STATE, "Karnataka"),
  pin: pinNumber(s?.pincode || process.env.SHYPFY_SELLER_PINCODE),
  country: "India",
  gst: clean(s?.gst_number || process.env.SHYPFY_SELLER_GST),
  alias: clean(s ? s.shypfy_pickup_alias : process.env.SHYPFY_PICKUP_ALIAS), // registered Shypfy location name
  seller_found: s ? Boolean(s.store_name || s.owner_name) : true,
});

/* ------------------------------------------------------------------ */
/* payload (pure)                                                      */
/* ------------------------------------------------------------------ */
export const buildReversePayload = ({ orderNumber, items, customer, seller, reason }) => {
  const safe = items.length ? items : [{}];
  const total = money(
    safe.reduce((s, it) => s + money(it.price, 1) * posInt(it.quantity, 1), 0),
    1
  );
  const taxable = money(Math.round((total / 1.18) * 100) / 100, total);
  const tax = Math.max(0, Math.round((total - taxable) * 100) / 100);
  const loc = (p, extra = {}) => ({
    name: p.name,
    phone: p.phone,
    address: p.address,
    city: p.city,
    state: p.state,
    country: "India",
    pin: p.pin,
    ...extra,
  });
  const sellerLoc = loc(seller, { name: seller.alias }); // name MUST be the location registered in Shypfy
  return {
    seller_name: seller.name,
    seller_address: [seller.address, seller.city, seller.state, seller.pin].join(", "),
    ...(seller.gst ? { seller_gst_tin: seller.gst } : {}),
    seller_gst_amount: tax,
    consignee_gst_amount: 0,
    integrated_gst_amount: 0,
    order_number: orderNumber,
    invoice_number: `INV-${orderNumber}`,
    invoice_date: new Date().toISOString().split("T")[0],
    consignee_name: customer.name,
    products_desc: text(safe.map((i) => `${text(i.name, "Product")} (${posInt(i.quantity, 1)})`).join(", "), "Returned goods"),
    payment_mode: "Pickup", // <- marks this as a REVERSE shipment
    return_reason: text(reason, "Customer return"),
    category_of_goods: "General",
    total_amount: total,
    tax_value: tax,
    taxable_amount: taxable,
    commodity_value: String(taxable),
    cod_amount: 0,
    quantity: safe.reduce((s, i) => s + posInt(i.quantity, 1), 0),
    weight: packageWeightGrams(safe),
    length: posInt(process.env.SHYPFY_DEFAULT_LENGTH_CM, 10),
    width: posInt(process.env.SHYPFY_DEFAULT_WIDTH_CM, 10),
    height: posInt(process.env.SHYPFY_DEFAULT_HEIGHT_CM, 10),
    drop_location: loc(customer, { location_type: "Home" }), // customer
    pickup_location: sellerLoc, // seller (registered alias)
    return_location: sellerLoc, // docs: can be ignored
    items: safe.map((it, i) => ({
      product_name: text(it.name, `Item ${i + 1}`),
      sku: text(it.product_id, `SKU-${i + 1}`),
      quantity: posInt(it.quantity, 1),
      taxable_value: money(it.price, 1),
    })),
  };
};

/* ------------------------------------------------------------------ */
/* booking                                                             */
/* ------------------------------------------------------------------ */
const bookOne = async (row) => {
  // atomic claim: two admins clicking at once cannot double-book
  const { rows: claimed } = await pool.query(
    `UPDATE return_shipments SET booking_status = 'booking', updated_at = NOW()
      WHERE id = $1 AND (booking_status IN ${REBOOKABLE_SQL} OR (booking_status = 'booking' AND updated_at < NOW() - INTERVAL '2 minutes'))
      RETURNING *;`,
    [row.id]
  );
  if (claimed.length === 0) return row; // already booked / being booked
  const r = claimed[0];

  const finish = async (fields) => {
    const { rows } = await pool.query(
      `UPDATE return_shipments
          SET booking_status = $2, tracking_id = $3, tracking_source = $4, error = $5, updated_at = NOW()
        WHERE id = $1 RETURNING *;`,
      [r.id, fields.status, fields.trackingId ?? null, fields.source ?? null, fields.error ?? null]
    );
    return rows[0];
  };

  if (clean(process.env.SHYPFY_REVERSE_MODE).toLowerCase() === "manual") {
    return finish({ status: "manual_needed", error: "Reverse pickup must be booked manually in the Shypfy dashboard." });
  }

  // always book with the seller's CURRENT details (they may have been fixed after the first attempt)
  let seller = r.drop_to;
  if (r.seller_id) {
    const { rows: srows } = await pool.query(
      `SELECT store_name, owner_name, phone, pickup_address, city, state, pincode, gst_number, shypfy_pickup_alias
         FROM sellers WHERE id::text = $1::text;`,
      [String(r.seller_id)]
    );
    if (srows[0]) {
      seller = sellerDrop(srows[0]);
      await pool.query("UPDATE return_shipments SET drop_to = $2 WHERE id = $1;", [r.id, JSON.stringify(seller)]);
    } else {
      return finish({
        status: "failed",
        error: `Seller #${r.seller_id} was not found in the sellers table, so the delivery address is unknown.`,
      });
    }
  }
  if (!seller.alias) {
    return finish({
      status: "failed",
      error:
        `${seller.name} has no Shypfy location set. Add the seller's address in Shypfy -> Settings -> Addresses, ` +
        `then run: UPDATE sellers SET shypfy_pickup_alias = '<exact name>' WHERE id = ${r.seller_id ?? "<id>"};`,
    });
  }

  const { rows: rrows } = await pool.query("SELECT reason FROM order_returns WHERE id = $1;", [r.return_id]);

  const token = await getShypfyAuthToken();
  if (!token) return finish({ status: "failed", error: "Shypfy authentication failed" });

  const payload = buildReversePayload({
    orderNumber: r.order_number,
    items: r.items,
    customer: r.pickup,
    seller,
    reason: rrows[0]?.reason,
  });
  try {
    const resp = await axios.put(`${SHYPFY_BASE}/api/v1/package/create`, payload, {
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      timeout: HTTP_TIMEOUT_MS,
    });
    const trackingId = extractTracking(resp.data);
    console.log(`[Reverse] booked ${r.order_number} tracking=${trackingId}`, resp.data);
    if (!trackingId) {
      return finish({ status: "failed", error: `Shypfy accepted the request but returned no tracking id: ${errText({ response: { data: resp.data } })}` });
    }
    return finish({ status: "booked", trackingId, source: "api" });
  } catch (err) {
    console.error(`[Reverse] booking FAILED ${r.order_number}:`, err.response?.data || err.message);
    return finish({ status: "failed", error: errText(err) });
  }
};

// Called after the admin approves a return. Never throws.
export const createReturnShipments = async (returnId) => {
  try {
    const { rows: rr } = await pool.query("SELECT * FROM order_returns WHERE id = $1;", [returnId]);
    const ret = rr[0];
    if (!ret) return [];

    const { rows: ctx } = await pool.query(
      `SELECT a.*, u.name AS user_name
         FROM orders o
         LEFT JOIN addresses a ON a.id::text = o.address_id::text
         LEFT JOIN users u ON u.id::text = o.user_id::text
        WHERE o.id::text = $1::text LIMIT 1;`,
      [ret.order_id]
    );
    const addr = ctx[0];
    if (!addr) {
      console.error(`[Reverse] return ${returnId}: delivery address not found`);
      return [];
    }
    const pickup = customerPickup(addr, { name: addr.user_name });

    // item -> seller
    const ids = ret.items.map((i) => String(i.product_id));
    const { rows: prod } = await pool.query(
      `SELECT p.id::text AS pid, p.seller_id::text AS seller_id,
              s.store_name, s.owner_name, s.phone, s.pickup_address, s.city, s.state, s.pincode,
              s.gst_number, s.shypfy_pickup_alias, p.weight_grams
         FROM products p LEFT JOIN sellers s ON s.id::text = p.seller_id::text
        WHERE p.id::text IN (${ids.map((_, i) => `$${i + 1}`).join(", ")});`,
      ids
    );
    const byProduct = new Map(prod.map((p) => [p.pid, p]));

    const groups = new Map();
    for (const it of ret.items) {
      const p = byProduct.get(String(it.product_id));
      const key = p?.seller_id ? String(p.seller_id) : "DEFAULT";
      if (!groups.has(key)) groups.set(key, { key, seller: p?.seller_id ? p : null, items: [] });
      groups.get(key).items.push({ ...it, weight_grams: p?.weight_grams ?? null });
    }

    const out = [];
    for (const g of groups.values()) {
      const orderNumber = `RET-${ret.id}-${g.key}`;
      await pool.query(
        `INSERT INTO return_shipments (return_id, seller_key, seller_id, items, pickup, drop_to, order_number)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT (return_id, seller_key) DO NOTHING;`,
        [
          ret.id,
          g.key,
          g.key === "DEFAULT" ? null : g.key,
          JSON.stringify(g.items),
          JSON.stringify(pickup),
          JSON.stringify(sellerDrop(g.seller)),
          orderNumber,
        ]
      );
    }

    const { rows: all } = await pool.query("SELECT * FROM return_shipments WHERE return_id = $1 ORDER BY id;", [ret.id]);
    for (const row of all) {
      try {
        out.push(await bookOne(row));
      } catch (e) {
        console.error(`[Reverse] unexpected error row ${row.id}:`, e);
        out.push(row);
      }
    }
    return out;
  } catch (e) {
    console.error("[Reverse] createReturnShipments failed:", e);
    return [];
  }
};

// admin: try the failed/manual packages again
export const retryReturnBooking = async (returnId) => {
  const { rows } = await pool.query(
    `SELECT * FROM return_shipments WHERE return_id = $1 AND booking_status IN ${REBOOKABLE_SQL} ORDER BY id;`,
    [returnId]
  );
  if (rows.length === 0) {
    // the rows might not exist yet (approve happened before this feature / insert failed)
    const { rows: any } = await pool.query("SELECT 1 FROM return_shipments WHERE return_id = $1 LIMIT 1;", [returnId]);
    if (any.length === 0) return createReturnShipments(returnId);
    return [];
  }
  const out = [];
  for (const r of rows) out.push(await bookOne(r));
  return out;
};

// admin booked the pickup in the Shypfy dashboard and pastes the tracking id
export const setReturnTracking = async (shipmentId, trackingId) => {
  const t = clean(trackingId);
  if (t.length < 3) throw new Error("Enter a valid tracking id.");
  const { rows } = await pool.query(
    `UPDATE return_shipments
        SET tracking_id = $2, booking_status = 'booked', tracking_source = 'manual', error = NULL, updated_at = NOW()
      WHERE id = $1 AND delivered_at IS NULL
      RETURNING *;`,
    [shipmentId, t]
  );
  if (rows.length === 0) throw new Error("Package not found or already delivered.");
  return rows[0];
};

/* ------------------------------------------------------------------ */
/* live status + return status                                         */
/* ------------------------------------------------------------------ */
// return status follows its packages: all delivered -> reverse_delivered, any picked -> picked_up
export const recomputeReturnStatus = async (returnId) => {
  const { rows: ships } = await pool.query(
    "SELECT * FROM return_shipments WHERE return_id = $1 AND booking_status <> 'cancelled';",
    [returnId]
  );
  if (ships.length === 0) return null;
  const allDelivered = ships.every((s) => s.delivered_at);
  const anyPicked = ships.some((s) => s.picked_at || s.delivered_at);

  if (allDelivered) {
    await pool.query(
      `UPDATE order_returns
          SET status = 'reverse_delivered', reverse_delivered_at = COALESCE(reverse_delivered_at, NOW()),
              picked_up_at = COALESCE(picked_up_at, NOW()), updated_at = NOW()
        WHERE id = $1 AND status IN ('approved', 'picked_up');`,
      [returnId]
    );
  } else if (anyPicked) {
    await pool.query(
      `UPDATE order_returns SET status = 'picked_up', picked_up_at = COALESCE(picked_up_at, NOW()), updated_at = NOW()
        WHERE id = $1 AND status = 'approved';`,
      [returnId]
    );
  }
  return { allDelivered, anyPicked };
};

export const syncReturnShipments = async (returnId) => {
  const { rows } = await pool.query(
    `SELECT * FROM return_shipments
      WHERE return_id = $1 AND booking_status = 'booked' AND tracking_id IS NOT NULL AND delivered_at IS NULL
      ORDER BY id;`,
    [returnId]
  );
  for (const s of rows) {
    const t = await getTrackingStatus(s.tracking_id);
    if (!t.ok) {
      console.error(`[Reverse] lookup failed ${s.order_number} tracking=${s.tracking_id}:`, t.error);
      continue;
    }
    const cls = classifyCourierStatus(t.raw);
    console.log(`[Reverse] ${s.order_number} tracking=${s.tracking_id} raw="${t.raw}" -> ${cls}`);

    if (cls === "cancelled") {
      await pool.query(
        `UPDATE return_shipments
            SET booking_status = 'failed', courier_status = $2, tracking_id = NULL, picked_at = NULL,
                error = $3, status_checked_at = NOW(), updated_at = NOW()
          WHERE id = $1;`,
        [s.id, t.raw, `Courier cancelled the pickup (tracking ${s.tracking_id}). Book it again.`]
      );
      continue;
    }
    const picked = cls === "picked" || cls === "delivered";
    // delivered to the SELLER is trusted only from the courier: status text is "delivered"
    await pool.query(
      `UPDATE return_shipments
          SET courier_status = $2,
              picked_at = CASE WHEN $3 THEN COALESCE(picked_at, NOW()) ELSE picked_at END,
              delivered_at = CASE WHEN $4 THEN COALESCE(delivered_at, NOW()) ELSE delivered_at END,
              confirmed_by = CASE WHEN $4 AND confirmed_by IS NULL THEN 'courier' ELSE confirmed_by END,
              status_checked_at = NOW(), updated_at = NOW()
        WHERE id = $1;`,
      [s.id, t.raw, picked, cls === "delivered"]
    );
  }
  return recomputeReturnStatus(returnId);
};

/* ------------------------------------------------------------------ */
/* receipt confirmation (seller or admin)                              */
/* ------------------------------------------------------------------ */
// by = 'seller' | 'admin'. sellerId is required for 'seller' (ownership check).
export const confirmReceived = async ({ returnId, shipmentId = null, by, sellerId = null, note = "" }) => {
  const params = [returnId, by, String(note || "").slice(0, 500)];
  let where = "return_id = $1 AND booking_status <> 'cancelled'";
  if (by === "seller") {
    params.push(String(sellerId));
    where += ` AND seller_id = $${params.length}`;
  }
  if (shipmentId) {
    params.push(shipmentId);
    where += ` AND id = $${params.length}`;
  }
  const { rowCount } = await pool.query(
    `UPDATE return_shipments
        SET delivered_at = COALESCE(delivered_at, NOW()),
            picked_at = COALESCE(picked_at, NOW()),
            seller_confirmed_at = NOW(), confirmed_by = $2, seller_note = NULLIF($3, ''), updated_at = NOW()
      WHERE ${where};`,
    params
  );
  if (rowCount === 0) throw new Error("No matching return package found.");
  return recomputeReturnStatus(returnId);
};

// admin rejects after approval: stop the courier booking if the parcel has not been collected
export const cancelReturnShipments = async (returnId) => {
  const { rows } = await pool.query(
    "SELECT * FROM return_shipments WHERE return_id = $1 AND booking_status <> 'cancelled';",
    [returnId]
  );
  if (rows.some((r) => r.picked_at || r.delivered_at)) {
    return { ok: false, message: "The courier has already collected the item, so this return can no longer be rejected." };
  }
  const booked = rows.filter((r) => r.booking_status === "booked" && r.tracking_id && r.tracking_source !== "manual");
  const result = await cancelCourierShipments(booked.map((r) => ({ id: null, tracking_id: r.tracking_id })));
  if (result.failed.length > 0) {
    return { ok: false, message: "Could not cancel the reverse pickup with the courier. Try again, or cancel it in the Shypfy dashboard first." };
  }
  await pool.query(
    "UPDATE return_shipments SET booking_status = 'cancelled', updated_at = NOW() WHERE return_id = $1;",
    [returnId]
  );
  return { ok: true };
};

/* ------------------------------------------------------------------ */
/* views                                                               */
/* ------------------------------------------------------------------ */
// every return of this seller with its package
export const listSellerReturns = async (sellerId) => {
  const { rows } = await pool.query(
    `SELECT rs.id AS shipment_id, rs.return_id, rs.items, rs.pickup, rs.drop_to, rs.tracking_id,
            rs.booking_status, rs.courier_status, rs.picked_at, rs.delivered_at, rs.seller_confirmed_at,
            rs.seller_note, rs.confirmed_by,
            r.status AS return_status, r.reason, r.comment, r.order_id, r.created_at
       FROM return_shipments rs
       JOIN order_returns r ON r.id = rs.return_id
      WHERE rs.seller_id = $1 AND r.status NOT IN ('requested', 'rejected', 'cancelled')
      ORDER BY rs.id DESC LIMIT 200;`,
    [String(sellerId)]
  );
  return rows;
};