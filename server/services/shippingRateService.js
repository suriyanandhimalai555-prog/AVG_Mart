// server/services/shippingRateService.js
// Shipping cost (pickup pincode -> drop pincode) from Shypfy
//   POST https://api.shypfy.com/api/v2/pricing/estimate      (B2C Shipping Pricing Estimate API)
//
// Request (all NUMBERS, serviceType a string):
//   { length, width, height (cm), weight (grams), pickupPincode, dropPincode,
//     serviceType: "SURFACE", invoiceAmount }
// The API has no COD / reverse parameters, so one estimate is used for forward,
// COD and return legs. The response shape is not documented, so normaliseRates()
// reads it defensively and the failure path returns the raw reply in `debug`.
import axios from "axios";
import { pool } from "../config/db.js";
import {
  HTTP_TIMEOUT_MS,
  clean,
  posInt,
  pinNumber,
  getShypfyAuthToken,
  packageWeightGrams,
  groupItemsBySeller,
  SELLER_COLUMNS_SQL,
  packageDimensionsCm,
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

const PRICING_URL = () =>
  clean(process.env.SHYPFY_PRICING_URL) || "https://api.shypfy.com/api/v2/pricing/estimate";
const SERVICE_TYPE = () => clean(process.env.SHYPFY_SERVICE_TYPE).toUpperCase() || "SURFACE";

/** Find the list of options in whatever shape Shypfy returns it. */
const findList = (data) => {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== "object") return [];
  for (const k of ["data", "result", "results", "couriers", "courierPartners", "rates", "estimates", "pricing", "response"]) {
    const v = data[k];
    if (Array.isArray(v)) return v;
    if (v && typeof v === "object") { const inner = findList(v); if (inner.length) return inner; }
  }
  return [];
};

const pick = (o, ...keys) => { for (const k of keys) if (o && o[k] !== undefined && o[k] !== null) return o[k]; return undefined; };
const keyOf = (o, name) => Object.keys(o).find((x) => x.toLowerCase() === name.toLowerCase());
const TOTAL_KEYS = [
  "totalCharges", "totalCharge", "total_charges", "totalShippingCharges", "totalShippingCharge",
  "totalForwardDeliveredEstimate", "totalEstimate", "estimatedCharges", "estimatedCharge", "estimatedPrice",
  "shippingCharges", "shippingCharge", "shippingCost", "grandTotal", "totalAmount", "total",
  "price", "rate", "charges", "charge", "amount", "cost",
];

/** Total charge in one option / response object (number or null). */
const findTotal = (o, depth = 0) => {
  if (o === null || o === undefined || depth > 4) return null;
  if (typeof o !== "object") return num(o);
  if (Array.isArray(o)) return null;
  for (const k of TOTAL_KEYS) {
    const key = keyOf(o, k);
    if (key !== undefined) { const v = findTotal(o[key], depth + 1); if (v !== null) return v; }
  }
  for (const k of ["data", "result", "response", "pricing", "estimate"]) {
    const key = keyOf(o, k);
    if (key !== undefined && o[key] && typeof o[key] === "object") { const v = findTotal(o[key], depth + 1); if (v !== null) return v; }
  }
  // last resort: any numeric field whose name looks like a charge
  for (const [k, v] of Object.entries(o)) {
    if (/total|charge|price|rate|cost|amount/i.test(k) && !/pincode|weight|tax|gst|cod/i.test(k)) {
      const n = typeof v === "object" ? null : num(v);
      if (n !== null) return n;
    }
  }
  return null;
};

const findNum = (o, re) => {
  if (!o || typeof o !== "object") return null;
  for (const [k, v] of Object.entries(o)) if (re.test(k) && typeof v !== "object") { const n = num(v); if (n !== null) return n; }
  for (const v of Object.values(o)) if (v && typeof v === "object" && !Array.isArray(v)) { const n = findNum(v, re); if (n !== null) return n; }
  return null;
};

/** Pure: normalise Shypfy's reply into options + cheapest forward / reverse. */
export const normaliseRates = (data) => {
  let list = findList(data);
  if (!list.length && data && typeof data === "object") list = [data]; // single-estimate reply
  const options = list.map((o) => {
    const total = r2(findTotal(o));
    const tat = o?.tat || o?.deliveryTime || {};
    return {
      courier: clean(pick(o, "courierGroup", "courierName", "courier", "carrier", "serviceType", "name")) || "Shypfy",
      tat_min: tat.min ?? o?.minDays ?? o?.estimatedDeliveryDays ?? null,
      tat_max: tat.max ?? o?.maxDays ?? o?.estimatedDeliveryDays ?? null,
      forward: {
        freight: r2(findNum(o, /freight/i)),
        fuel: r2(findNum(o, /fuel/i)),
        cod: r2(findNum(o, /^cod/i)),
        tax: r2(findNum(o, /tax|gst/i)),
        total,
      },
      // the pricing API has no separate reverse / RTO price: reuse the same estimate
      reverse: { freight: null, fuel: null, tax: null, total },
      rto_total: total,
    };
  });
  const usable = options.filter((o) => o.forward.total !== null && o.forward.total >= 0);
  const cheapest = usable.slice().sort((a, b) => a.forward.total - b.forward.total)[0] || null;
  return {
    serviceable: usable.length > 0,
    options: usable,
    cheapest_forward: cheapest,
    cheapest_reverse: cheapest,
    raw_count: list.length,
  };
};

/** One Shypfy rate call. Never throws: returns {serviceable:false,error} on failure. */
export const getRate = async ({ pickupPincode, dropPincode, isCod = false, invoiceAmount = 1, spec: specOverride }) => {
  const pickup = pinNumber(pickupPincode);
  const drop = pinNumber(dropPincode);
  const spec = { ...packageSpec(), ...(specOverride || {}) };
  const body = {
    length: Number(spec.length),
    width: Number(spec.width),
    height: Number(spec.height),
    weight: Number(spec.weight),
    pickupPincode: pickup,
    dropPincode: drop,
    serviceType: SERVICE_TYPE(),
    invoiceAmount: Math.max(1, Math.round((Number(invoiceAmount) || 1) * 100) / 100),
  };

  const key = JSON.stringify(body);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;

  try {
    const token = await getShypfyAuthToken();
    if (!token) return { serviceable: false, error: "Shypfy login failed (check SHYPFY_* env)", pickup: String(pickup), drop: String(drop) };
    const resp = await httpPost(PRICING_URL(), body, {
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
      timeout: HTTP_TIMEOUT_MS,
    });
    const value = { ...normaliseRates(resp.data), pickup: String(pickup), drop: String(drop), is_cod: !!isCod };
    if (!value.serviceable) {
      value.error = "Shypfy returned no shipping charge for this pickup/drop pincode pair";
      value.debug = { http_status: resp.status, request: body, response: resp.data };
      console.warn("[Rates] not serviceable", JSON.stringify(value.debug).slice(0, 1500));
      return value; // do not cache failures
    }
    cache.set(key, { at: Date.now(), value });
    return value;
  } catch (err) {
    const d = err.response?.data;
    const msg = (typeof d === "string" ? d : d?.message || d?.error || err.message) || "Rate lookup failed";
    console.error("[Rates] Shypfy pricing error:", err.response?.status, d || err.message);
    return {
      serviceable: false, error: String(msg).slice(0, 300), pickup: String(pickup), drop: String(drop),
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
        spec: { weight, ...packageDimensionsCm(g.items) },
      });
      return {
        seller_key: g.sellerKey,
        seller_name: g.seller?.store_name || "AVG Mart",
        from_pincode: rate.pickup, from_city: g.seller?.seller_city || null,
        to_pincode: rate.drop, to_city: address.city,
        weight_grams: weight,
        dimensions_cm: packageDimensionsCm(g.items),
        items: g.items.map((i) => {
          const qty = Number(i.quantity || 1);
          const line = r2(Number(i.price || 0) * qty);
          const rate = Number(i.gst_percent || 0);
          return {
            name: i.name,
            quantity: qty,
            price: Number(i.price || 0),
            line_total: line,
            image: i.image || null,
            size: i.selected_size || i.size || null,
            gst_percent: rate,
            gst_included: rate > 0 ? r2(line - line / (1 + rate / 100)) : 0,
          };
        }),
        serviceable: rate.serviceable,
        courier: rate.cheapest_forward?.courier || null,
        charge: rate.cheapest_forward?.forward || null,
        eta_days: rate.cheapest_forward ? [rate.cheapest_forward.tat_min, rate.cheapest_forward.tat_max] : null,
        error: rate.error || null,
      };
    })
  );
  const total = r2(packages.reduce((s, p) => s + (p.charge?.total || 0), 0));
  const all = packages.every((p) => p.serviceable);

  // Optional flat charge used only when Shypfy cannot quote (set SHIPPING_FALLBACK_CHARGE in .env)
  const fbRaw = String(process.env.SHIPPING_FALLBACK_CHARGE ?? "").trim();
  const fb = fbRaw === "" ? NaN : Number(fbRaw);
  const hasFallback = Number.isFinite(fb) && fb >= 0;

  const allItems = packages.flatMap((p) => p.items);
  const subtotal = r2(allItems.reduce((a, i) => a + i.line_total, 0));
  const gstTotal = r2(allItems.reduce((a, i) => a + i.gst_included, 0));

  return {
    packages,
    subtotal,
    gst_total: gstTotal,
    taxable_total: r2(subtotal - gstTotal),
    total_shipping: total,
    all_serviceable: all,
    // What the customer pays for delivery (added to the order total).
    // null = could not be calculated, the order must not be placed.
    payable_shipping: all ? total : hasFallback ? r2(fb) : null,
    used_fallback: !all && hasFallback,
    included_in_price: false,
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
      const rate = await getRate({ pickupPincode: sellerPin(g.seller), dropPincode: order.pincode, isCod, invoiceAmount: invoice, spec: { weight, ...packageDimensionsCm(g.items) } });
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
      const rate = await getRate({ pickupPincode: to.pin, dropPincode: from.pin, isCod: false, invoiceAmount: invoice, spec: { weight, ...packageDimensionsCm(Array.isArray(items) ? items : []) } });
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