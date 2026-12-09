import { quoteCart, quoteOrder, quoteReturn, getRate } from "../services/shippingRateService.js";

const wrap = (fn) => async (req, res) => {
  try {
    return res.status(200).json(await fn(req));
  } catch (err) {
    if (!err.status) console.error("Shipping quote error:", err);
    return res.status(err.status || 500).json({ message: err.message || "Could not fetch shipping charges." });
  }
};

// Customer (checkout): POST /api/auth/shipping/estimate  { address_id, payment_method: 'cod'|'online' }
export const estimateCartShipping = wrap((req) => {
  const { address_id, payment_method } = req.body || {};
  if (!address_id) throw Object.assign(new Error("address_id is required."), { status: 400 });
  return quoteCart({ userId: req.user.id, addressId: address_id, isCod: payment_method === "cod" });
});

// Admin
export const adminOrderShippingQuote = wrap((req) => quoteOrder(req.params.orderId));
export const adminReturnShippingQuote = wrap((req) => quoteReturn(req.params.returnId));

// Admin test tool: POST /api/auth/admin/shipping/check
// { pickup_pincode, drop_pincode, weight_grams?, length_cm?, width_cm?, height_cm?, payment_type?: 'Prepaid'|'COD', invoice_amount? }
export const adminCheckShipping = wrap(async (req) => {
  const b = req.body || {};
  const pin = (v) => String(v ?? "").trim();
  const pickup = pin(b.pickup_pincode), drop = pin(b.drop_pincode);
  if (!/^\d{6}$/.test(pickup) || !/^\d{6}$/.test(drop)) {
    throw Object.assign(new Error("Enter valid 6-digit pickup and drop pincodes."), { status: 400 });
  }
  const pos = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 1 ? n : undefined; };
  const spec = {};
  if (pos(b.weight_grams)) spec.weight = pos(b.weight_grams);
  if (pos(b.length_cm)) spec.length = pos(b.length_cm);
  if (pos(b.width_cm)) spec.width = pos(b.width_cm);
  if (pos(b.height_cm)) spec.height = pos(b.height_cm);
  const isCod = String(b.payment_type).toUpperCase() === "COD";
  const invoice = pos(b.invoice_amount) || 500;
  const rate = await getRate({ pickupPincode: pickup, dropPincode: drop, isCod, invoiceAmount: invoice, codAmount: invoice, spec });
  return { ...rate, input: { pickup, drop, payment_type: isCod ? "COD" : "Prepaid", invoice_amount: invoice, spec: { weight: 500, length: 10, width: 10, height: 10, ...spec } } };
});