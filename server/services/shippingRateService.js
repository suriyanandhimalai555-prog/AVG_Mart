// server/services/shippingRateService.js
// Shipping cost (pickup pincode -> drop pincode) from Shypfy  POST /data/v3/serviceability
//
// Request  : pickupPincode, dropPincode, length, width, height (cm), weight (grams),
//            paymentType (COD | Prepaid), invoiceAmount, codAmount (COD only) -- all strings
// Response : one entry per courier group, each with
//            forwardDeliveredCharges.totalForwardDeliveredEstimate
//            reverseDeliveredCharges.totalReverseDeliveredCharges
//            rtoDeliveredCharges.totalRTODeliveredEstimate, tat {min,max}
import axios from "axios";
import { pool } from "../config/db.js";
import {
  SHYPFY_BASE,
  HTTP_TIMEOUT_MS,
  clean,
  posInt,
  pinNumber,
  getShypfyAuthToken,
  packageWeightGrams,
  groupItemsBySeller,
  SELLER_COLUMNS_SQL,
} from "./shypfyService.js";

const CACHE_MS = 10 * 60 * 1000;
const cache = new Map();
let httpPost = (url, body, cfg) => axios.post(url, body, cfg); // replaceable in tests
export const __setHttpForTests = (fn) => { httpPost = fn; cache.clear(); };

const num = (v) => {
  if (v === undefined || v === null || String(v).trim() === "") return null;
  const n = Number(String(v ?? "").replace(/[^\d.\-]/g, ""));
  return Number.isFinite(n) ? n : null;
};
const r2 = (n) => (n === null || n === undefined ? null : Math.round(n * 100) / 100);

/** Package size: the same defaults the booking code sends, so estimate == booked package. */
export const packageSpec = () => ({
  weight: posInt(process.env.SHYPFY_DEFAULT_WEIGHT_GRAMS, 500),
  length: posInt(process.env.SHYPFY_DEFAULT_LENGTH_CM, 10),
  width: posInt(process.env.SHYPFY_DEFAULT_WIDTH_CM, 10),
  height: posInt(process.env.SHYPFY_DEFAULT_HEIGHT_CM, 10),
});

/** Find the courier list in whatever shape Shypfy returns it. */
const findList = (data) => {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== "object") return [];
  for (const k of ["data", "result", "results", "couriers", "courierPartners", "serviceability", "response"]) {
    const v = data[k];
    if (Array.isArray(v)) return v;
    if (v && typeof v === "object") { const inner = findList(v); if (inner.length) return inner; }
  }
  return [];
};
const pick = (o, ...keys) => { for (const k of keys) if (o && o[k] !== undefined && o[k] !== null) return o[k]; return undefined; };

/** Pure: normalise Shypfy's reply into options + cheapest forward / reverse. */
export const normaliseRates = (data) => {
  const list = findList(data);
  const options = list
    .map((o) => {
      const f = pick(o, "forwardDeliveredCharges", "forwardCharges") || {};
      const rv = pick(o, "reverseDeliveredCharges", "reverseCharges") || {};
      const rto = pick(o, "rtoDeliveredCharges", "rtoCharges") || {};
      return {
        courier: clean(pick(o, "courierGroup", "courierName", "courier", "name")) || "Courier",
        tat_min: o.tat?.min ?? null,
        tat_max: o.tat?.max ?? null,
        forward: {
          freight: r2(num(f.forwardFreight)),
          fuel: r2(num(f.forwardFuelSurcharge)),
          cod: r2(num(f.codCharges)),
          tax: r2(num(f.deliveredTotalTax)),
          total: r2(num(pick(f, "totalForwardDeliveredEstimate", "total"))),
        },
        reverse: {
          freight: r2(num(rv.reverseFreight)),
          fuel: r2(num(rv.reverseFuelSurcharge)),
          tax: r2(num(rv.reverseTotalTax)),
          total: r2(num(pick(rv, "totalReverseDeliveredCharges", "total"))),
        },
        rto_total: r2(num(pick(rto, "totalRTODeliveredEstimate", "total"))),
      };
    });
  // keep a courier even if only some charges parsed; drop only rows with nothing at all
  const usable = options.filter((o) => o.forward.total !== null || o.reverse.total !== null || o.rto_total !== null);

  const cheapestBy = (pickFn) =>
    usable.filter((o) => pickFn(o) !== null).sort((a, b) => pickFn(a) - pickFn(b))[0] || null;

  return {
    serviceable: usable.length > 0,
    options: usable,
    cheapest_forward: cheapestBy((o) => o.forward.total),
    cheapest_reverse: cheapestBy((o) => o.reverse.total),
    raw_count: list.length,
  };
};

/** One Shypfy rate call. Never throws: returns {serviceable:false,error} on failure. */
export const getRate = async ({ pickupPincode, dropPincode, isCod = false, invoiceAmount = 1, codAmount, spec: specOverride }) => {
  const pickup = String(pinNumber(pickupPincode));
  const drop = String(pinNumber(dropPincode));
  const spec = { ...packageSpec(), ...(specOverride || {}) };
  const invoice = Math.max(1, Math.round(Number(invoiceAmount) || 1));
  const body = {
    pickupPincode: pickup,
    dropPincode: drop,
    length: String(spec.length),
    width: String(spec.width),
    height: String(spec.height),
    weight: String(spec.weight),
    paymentType: isCod ? "COD" : "Prepaid",
    invoiceAmount: String(invoice),
    ...(isCod ? { codAmount: String(Math.min(49999, Math.max(0, Math.round(Number(codAmount ?? invoice))))) } : {}),
  };

  const key = JSON.stringify(body);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;

  try {
    const token = await getShypfyAuthToken();
    if (!token) return { serviceable: false, error: "Shypfy login failed (check SHYPFY_* env)", pickup, drop };
    const resp = await httpPost(`${SHYPFY_BASE}/data/v3/serviceability`, body, {
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      timeout: HTTP_TIMEOUT_MS,
    });
    const value = { ...normaliseRates(resp.data), pickup, drop };
    if (!value.serviceable) {
      value.error = value.raw_count > 0
        ? "Shypfy returned couriers but their charges could not be read (see debug below)"
        : "Shypfy returned no courier for this pickup/drop pincode pair";
      value.debug = { http_status: resp.status, request: body, response: resp.data };
      console.warn("[Rates] not serviceable", JSON.stringify(value.debug).slice(0, 1500));
      return value; // do not cache failures
    }
    cache.set(key, { at: Date.now(), value });
    return value;
  } catch (err) {
    const d = err.response?.data;
    const msg = (typeof d === "string" ? d : d?.message || d?.error || err.message) || "Rate lookup failed";
    console.error("[Rates] Shypfy serviceability error:", d || err.message);
    return {
      serviceable: false, error: String(msg).slice(0, 300), pickup, drop,
      debug: { http_status: err.response?.status ?? null, request: body, response: d ?? err.message },
    };
  }
};

const sellerPin = (row) => row?.seller_pincode || row?.pincode || process.env.SHYPFY_SELLER_PINCODE;

/** Customer checkout: one line per seller package in the cart. */
export const quoteCart = async ({ userId, addressId, isCod = false }) => {
  const { rows: addrRows } = await pool.query(
    "SELECT * FROM addresses WHERE id::text = $1::text AND user_id::text = $2::text LIMIT 1;",
    [String(addressId), String(userId)]
  );
  const address = addrRows[0];
  if (!address) throw Object.assign(new Error("Delivery address not found."), { status: 404 });

  const { rows: items } = await pool.query(
    `SELECT c.*, ${SELLER_COLUMNS_SQL}
       FROM cart c
       LEFT JOIN products p ON p.id::text = c.product_id::text
       LEFT JOIN sellers  s ON s.id::text = p.seller_id::text
      WHERE c.user_id::text = $1::text;`,
    [String(userId)]
  );
  if (!items.length) throw Object.assign(new Error("Cart is empty."), { status: 400 });

  const packages = await Promise.all(
    groupItemsBySeller(items).map(async (g) => {
      const invoice = g.items.reduce((s, i) => s + Number(i.price || 0) * Number(i.quantity || 1), 0);
      const from = sellerPin(g.seller);
      const weight = packageWeightGrams(g.items);
      const rate = await getRate({
        pickupPincode: from, dropPincode: address.pincode, isCod, invoiceAmount: invoice,
        spec: { weight },
      });
      return {
        seller_key: g.sellerKey,
        seller_name: g.seller?.store_name || "AVG Mart",
        from_pincode: rate.pickup, from_city: g.seller?.seller_city || null,
        to_pincode: rate.drop, to_city: address.city,
        weight_grams: weight,
        items: g.items.map((i) => ({ name: i.name, quantity: i.quantity })),
        serviceable: rate.serviceable,
        courier: rate.cheapest_forward?.courier || null,
        charge: rate.cheapest_forward?.forward || null,
        eta_days: rate.cheapest_forward ? [rate.cheapest_forward.tat_min, rate.cheapest_forward.tat_max] : null,
        error: rate.error || null,
      };
    })
  );
  const total = r2(packages.reduce((s, p) => s + (p.charge?.total || 0), 0));
  return {
    packages,
    total_shipping: total,
    all_serviceable: packages.every((p) => p.serviceable),
    // true when the order total is NOT increased: AVG Mart pays the courier
    included_in_price: true,
  };
};

/** Admin: courier cost per package of a placed order. */
export const quoteOrder = async (orderId) => {
  const { rows: ord } = await pool.query(
    `SELECT o.id, o.payment_id, o.total_price, a.pincode, a.city
       FROM orders o LEFT JOIN addresses a ON a.id::text = o.address_id::text
      WHERE o.id::text = $1::text LIMIT 1;`,
    [String(orderId)]
  );
  const order = ord[0];
  if (!order) throw Object.assign(new Error("Order not found."), { status: 404 });
  const isCod = order.payment_id === "CASH_ON_DELIVERY";

  const { rows: items } = await pool.query(
    `SELECT oi.name, oi.price, oi.quantity, ${SELLER_COLUMNS_SQL}
       FROM order_items oi
       LEFT JOIN products p ON p.id::text = oi.product_id::text
       LEFT JOIN sellers  s ON s.id::text = p.seller_id::text
      WHERE oi.order_id::text = $1::text;`,
    [String(orderId)]
  );
  const packages = await Promise.all(
    groupItemsBySeller(items).map(async (g) => {
      const invoice = g.items.reduce((s, i) => s + Number(i.price || 0) * Number(i.quantity || 1), 0);
      const weight = packageWeightGrams(g.items);
      const rate = await getRate({ pickupPincode: sellerPin(g.seller), dropPincode: order.pincode, isCod, invoiceAmount: invoice, spec: { weight } });
      return {
        seller_key: g.sellerKey, seller_name: g.seller?.store_name || "AVG Mart", weight_grams: weight,
        from_pincode: rate.pickup, to_pincode: rate.drop,
        serviceable: rate.serviceable, error: rate.error || null,
        courier: rate.cheapest_forward?.courier || null,
        charge: rate.cheapest_forward?.forward || null,
        rto_total: rate.cheapest_forward?.rto_total ?? null,
      };
    })
  );
  return { order_id: String(orderId), is_cod: isCod, packages, total_shipping: r2(packages.reduce((s, p) => s + (p.charge?.total || 0), 0)) };
};

/** Admin: reverse (customer -> seller) cost per return package. */
export const quoteReturn = async (returnId) => {
  const { rows } = await pool.query(
    "SELECT id, seller_key, items, pickup, drop_to FROM return_shipments WHERE return_id::text = $1::text ORDER BY id;",
    [String(returnId)]
  );
  if (!rows.length) throw Object.assign(new Error("No return packages yet. Approve the return first."), { status: 404 });
  const parse = (v) => (typeof v === "string" ? JSON.parse(v) : v) || {};
  const packages = await Promise.all(
    rows.map(async (r) => {
      const from = parse(r.pickup), to = parse(r.drop_to), items = parse(r.items);
      const invoice = (Array.isArray(items) ? items : []).reduce((s, i) => s + Number(i.price || 0) * Number(i.quantity || 1), 0);
      const weight = packageWeightGrams(Array.isArray(items) ? items : []);
      const rate = await getRate({ pickupPincode: to.pin, dropPincode: from.pin, isCod: false, invoiceAmount: invoice, spec: { weight } });
      // Shypfy prices the reverse leg from the seller (warehouse) pincode: pickup=seller, drop=customer.
      return {
        shipment_id: r.id, seller_key: r.seller_key, weight_grams: weight,
        from_pincode: String(from.pin ?? ""), to_pincode: String(to.pin ?? ""), // physical direction
        serviceable: rate.serviceable, error: rate.error || null,
        courier: rate.cheapest_reverse?.courier || null,
        charge: rate.cheapest_reverse?.reverse || null,
      };
    })
  );
  return { return_id: String(returnId), packages, total_shipping: r2(packages.reduce((s, p) => s + (p.charge?.total || 0), 0)) };
};