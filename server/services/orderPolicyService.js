// Business rules for cancellation and returns (Amazon / Flipkart style).
//
//  CANCEL : only while NO package of the order has been picked up by the courier.
//  RETURN : only after delivery, only inside RETURN_WINDOW_DAYS, per item / quantity.
//  REFUND : cancel -> full refund; return -> refund after the item is received back.
import { pool } from "../config/db.js";
import { getTrackingStatus } from "./shypfyService.js";
import { classifyCourierStatus } from "./courierStatus.js";

export const RETURN_WINDOW_DAYS = Number(process.env.RETURN_WINDOW_DAYS) || 7;

export const CANCEL_REASONS = [
  "Ordered by mistake",
  "Found a better price elsewhere",
  "Delivery is taking too long",
  "Want to change address / product",
  "Other",
];

export const RETURN_REASONS = [
  "Product damaged / defective",
  "Wrong item received",
  "Item not as described",
  "Size / fit issue",
  "Quality not as expected",
  "No longer needed",
];

const PICKED_MSG =
  "Your order has already been picked up by the courier, so it can no longer be cancelled. " +
  "You can request a return once it is delivered.";

/* ------------------------------------------------------------------ */
/* live courier sync                                                   */
/* ------------------------------------------------------------------ */
// Reads the live Shypfy status of every booked package of the order and stores
// courier_status / picked_at / delivered_at on order_shipments.
export const syncOrderShipments = async (order) => {
  const { rows } = await pool.query(
    `SELECT * FROM order_shipments
      WHERE order_id::text = $1::text AND status = 'created' AND tracking_id IS NOT NULL
      ORDER BY id;`,
    [String(order.id)]
  );

  // orders placed before order_shipments existed
  const targets =
    rows.length > 0
      ? rows
      : order.tracking_id && order.tracking_id !== "N/A"
      ? [{ id: null, seller_id: null, tracking_id: order.tracking_id, picked_at: null, delivered_at: null }]
      : [];

  const out = [];
  for (const s of targets) {
    const t = await getTrackingStatus(s.tracking_id);
    if (!t.ok) {
      console.error(`[courier] lookup failed order=${order.id} tracking=${s.tracking_id}:`, t.error);
      out.push({ ...s, cls: "unknown", lookup_failed: true });
      continue;
    }

    const cls = classifyCourierStatus(t.raw);
    console.log(`[courier] order=${order.id} tracking=${s.tracking_id} raw="${t.raw}" -> ${cls}`);

    let pickedAt = s.picked_at;
    let deliveredAt = s.delivered_at;
    if ((cls === "picked" || cls === "delivered") && !pickedAt) pickedAt = new Date();
    if (cls === "delivered" && !deliveredAt) deliveredAt = new Date();

    if (s.id) {
      await pool.query(
        `UPDATE order_shipments
            SET courier_status = $1, picked_at = $2, delivered_at = $3, status_checked_at = NOW()
          WHERE id = $4;`,
        [t.raw, pickedAt, deliveredAt, s.id]
      );
    }
    out.push({ ...s, courier_status: t.raw, cls, picked_at: pickedAt, delivered_at: deliveredAt });
  }
  return out;
};

// all packages delivered -> orders.status = Delivered (so the UI and return window work)
export const markOrderDeliveredIfComplete = async (order, shipments) => {
  if (shipments.length === 0) return;
  if (!shipments.every((s) => s.cls === "delivered")) return;
  await pool.query(
    `UPDATE orders
        SET status = 'Delivered', delivered_at = COALESCE(delivered_at, NOW())
      WHERE id::text = $1::text AND LOWER(COALESCE(status,'')) NOT LIKE '%cancel%';`,
    [String(order.id)]
  );
};

/* ------------------------------------------------------------------ */
/* pure rules (unit-tested)                                            */
/* ------------------------------------------------------------------ */
export const decideCancellation = ({ order, shipments = [] }) => {
  const st = String(order.status || "").toLowerCase();

  if (st.includes("cancel")) return { allowed: false, reason: "This order is already cancelled." };
  if (st.includes("deliver")) {
    return { allowed: false, reason: "This order has been delivered. You can request a return instead." };
  }
  if (/dispatched|in transit|transit|shipped|picked|out for delivery/.test(st)) {
    return { allowed: false, reason: PICKED_MSG };
  }
  if (shipments.some((s) => s.cls === "picked" || s.cls === "delivered")) {
    return { allowed: false, reason: PICKED_MSG };
  }
  if (shipments.some((s) => s.cls === "unknown")) {
    return {
      allowed: false,
      retry: true,
      reason: "We couldn't confirm the courier status just now. Please try again in a minute.",
    };
  }
  return { allowed: true };
};

// A delivery timestamp is trusted only if it is a real date that is NOT before the order
// was placed and NOT in the future. Bad data (e.g. "03/12/2026" read as 12 March by a
// month/day mix-up) is ignored, and the return window then starts from "now".
export const trustedDeliveryDate = (value, order, now = new Date()) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  const placed = order?.created_at ? new Date(order.created_at) : null;
  if (placed && !Number.isNaN(placed.getTime()) && d.getTime() < placed.getTime() - 60 * 1000) return null;
  if (d.getTime() > now.getTime() + 24 * 60 * 60 * 1000) return null;
  return d;
};

export const computeReturnEligibility = ({
  order,
  items,
  shipments = [],
  returns = [],
  now = new Date(),
  windowDays = RETURN_WINDOW_DAYS,
}) => {
  const orderCancelled = String(order.status || "").toLowerCase().includes("cancel");
  const orderDelivered = String(order.status || "").toLowerCase().includes("deliver");

  // quantity already tied up in open / completed returns
  const used = {};
  for (const r of returns) {
    if (["rejected", "cancelled"].includes(r.status)) continue;
    for (const it of r.items || []) {
      used[String(it.product_id)] = (used[String(it.product_id)] || 0) + Number(it.quantity || 0);
    }
  }

  return items.map((it) => {
    const ship = shipments.find((s) => String(s.seller_id ?? "") === String(it.seller_id ?? ""));
    const deliveredAt =
      trustedDeliveryDate(ship?.delivered_at, order, now) ||
      (orderDelivered ? trustedDeliveryDate(order.delivered_at, order, now) : null);
    const isDelivered = Boolean(ship?.delivered_at) || ship?.cls === "delivered" || orderDelivered;
    const returnableQty = Math.max(0, Number(it.quantity) - (used[String(it.product_id)] || 0));

    const base = {
      product_id: it.product_id,
      name: it.name,
      image: it.image,
      price: Number(it.price),
      ordered_qty: Number(it.quantity),
      returnable_qty: returnableQty,
      eligible: false,
      reason: "",
      deadline: null,
    };

    if (orderCancelled) return { ...base, reason: "This order was cancelled." };
    if (!isDelivered) return { ...base, reason: "You can return this item after it is delivered." };

    const start = deliveredAt ? new Date(deliveredAt) : now;
    const deadline = new Date(start.getTime() + windowDays * 24 * 60 * 60 * 1000);
    base.deadline = deadline.toISOString();

    if (returnableQty === 0) return { ...base, reason: "A return was already requested for this item." };
    if (now > deadline) {
      return {
        ...base,
        reason: `The ${windowDays}-day return window closed on ${deadline.toLocaleDateString("en-IN")}.`,
      };
    }
    return { ...base, eligible: true };
  });
};
