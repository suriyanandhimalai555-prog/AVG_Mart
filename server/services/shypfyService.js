// server/services/shypfyService.js
//
// Multi-seller Shypfy dispatch.
//   * one Shypfy package per seller in the order
//   * pickup_location.name = the seller's REGISTERED Shypfy location name
//     (sellers.shypfy_pickup_alias) - Shypfy rejects any name that is not
//     registered under Settings -> Addresses
//   * one failing seller never blocks the other sellers
//   * every package is recorded in order_shipments so it can be retried/cancelled
import axios from "axios";
import { pool } from "../config/db.js";

export const SHYPFY_BASE = "https://app.shypfy.com";
export const HTTP_TIMEOUT_MS = 25000;

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */
export const clean = (v) => String(v ?? "").trim();

// never returns null / undefined / "" (Shypfy crashes with PARTNER_API_EXCEPTION on null strings)
export const text = (v, fallback) => {
  const s = clean(v);
  return s.length > 0 ? s : String(fallback);
};

export const posInt = (v, fallback = 1) => {
  const n = Number(String(v ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.max(1, Math.round(n)) : fallback;
};

export const money = (v, fallback = 1) => {
  const n = Number(String(v ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.max(1, Math.round(n * 100) / 100) : fallback;
};

const digits = (v) => String(v ?? "").replace(/\D/g, "");
export const phoneNumber = (v, fallback = 9999999999) => {
  const d = digits(v);
  return d.length >= 10 ? Number(d.slice(-10)) : fallback; // "+91 98765 43210" -> 9876543210
};
export const pinNumber = (v, fallback = 560001) => {
  const d = digits(v);
  return d.length >= 6 ? Number(d.slice(0, 6)) : fallback;
};

export const errText = (err) => {
  const body = err?.response?.data ?? err?.message ?? err;
  try {
    return (typeof body === "string" ? body : JSON.stringify(body)).slice(0, 1500);
  } catch {
    return String(err).slice(0, 1500);
  }
};

export const extractTracking = (data) =>
  data?.tracking_id ||
  data?.awb_number ||
  data?.data?.tracking_id ||
  data?.data?.awb_number ||
  null;

/* ------------------------------------------------------------------ */
/* SQL fragment: seller columns used when reading cart / order items   */
/* ------------------------------------------------------------------ */
export const SELLER_COLUMNS_SQL = `
  p.seller_id,
  s.store_name,
  s.owner_name  AS seller_owner_name,
  s.phone       AS seller_phone,
  s.pickup_address AS seller_pickup_address,
  s.city        AS seller_city,
  s.state       AS seller_state,
  s.pincode     AS seller_pincode,
  s.gst_number  AS seller_gst_number,
  s.shypfy_pickup_alias,
  s.shypfy_return_alias,
  p.weight_grams AS product_weight_grams,
  p.length_cm   AS product_length_cm,
  p.width_cm    AS product_width_cm,
  p.height_cm   AS product_height_cm,
  p.gst_percent AS gst_percent,
  p.hsn_code    AS hsn_code
`;


/* ------------------------------------------------------------------ */
/* package weight                                                      */
/* ------------------------------------------------------------------ */
// Weight of a package = sum over its lines of (product weight WITH packing) x quantity.
// A product without a weight uses SHYPFY_DEFAULT_WEIGHT_GRAMS (default 500 g) per unit.
// Reads  item.product_weight_grams  (cart / order rows)  or  item.weight_grams  (return rows).
export const packageWeightGrams = (items) => {
  const fallback = posInt(process.env.SHYPFY_DEFAULT_WEIGHT_GRAMS, 500);
  const list = Array.isArray(items) && items.length ? items : [{}];
  const total = list.reduce((sum, it) => {
    const unit = Number(it?.product_weight_grams ?? it?.weight_grams);
    const perUnit = Number.isFinite(unit) && unit >= 1 ? Math.round(unit) : fallback;
    return sum + perUnit * posInt(it?.quantity, 1);
  }, 0);
  return Math.max(1, total);
};

/* ------------------------------------------------------------------ */
/* package size (cm)                                                   */
/* ------------------------------------------------------------------ */
// Size of ONE package that holds all the lines of a seller's order:
//   length = longest product length, width = widest product width,
//   height = sum of (product height x quantity)   (boxes are stacked).
// A product without length/width/height uses SHYPFY_DEFAULT_LENGTH_CM / _WIDTH_CM / _HEIGHT_CM (default 10).
// Reads  item.product_length_cm ...  (cart / order rows)  or  item.length_cm ...  (return rows).
export const packageDimensionsCm = (items) => {
  const dL = posInt(process.env.SHYPFY_DEFAULT_LENGTH_CM, 10);
  const dW = posInt(process.env.SHYPFY_DEFAULT_WIDTH_CM, 10);
  const dH = posInt(process.env.SHYPFY_DEFAULT_HEIGHT_CM, 10);
  const pick = (v, d) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : d;
  };
  const list = Array.isArray(items) && items.length ? items : [{}];
  let length = 1;
  let width = 1;
  let height = 0;
  for (const it of list) {
    const qty = posInt(it?.quantity, 1);
    length = Math.max(length, pick(it?.product_length_cm ?? it?.length_cm, dL));
    width = Math.max(width, pick(it?.product_width_cm ?? it?.width_cm, dW));
    height += pick(it?.product_height_cm ?? it?.height_cm, dH) * qty;
  }
  return {
    length: Math.max(1, Math.ceil(length)),
    width: Math.max(1, Math.ceil(width)),
    height: Math.max(1, Math.ceil(height)),
  };
};

/* ------------------------------------------------------------------ */
/* auth                                                                */
/* ------------------------------------------------------------------ */
export const getShypfyAuthToken = async () => {
  const clientId = clean(process.env.SHYPFY_CLIENT_ID);
  const username = clean(process.env.SHYPFY_EMAIL || process.env.SHYPFY_USERNAME);
  const password = clean(process.env.SHYPFY_PASSWORD);

  if (!clientId || !username || !password) {
    console.error(
      "Shypfy: SHYPFY_CLIENT_ID, SHYPFY_EMAIL/SHYPFY_USERNAME and SHYPFY_PASSWORD are required."
    );
    return null;
  }

  try {
    const resp = await axios.post(
      `${SHYPFY_BASE}/integrations/v2/auth/token/${clientId}`,
      { username, password },
      { headers: { "Content-Type": "application/json" }, timeout: HTTP_TIMEOUT_MS }
    );
    const token = resp.data?.access_token;
    if (!token) {
      console.error("Shypfy Auth Error: missing access_token", resp.data);
      return null;
    }
    return String(token).trim();
  } catch (err) {
    console.error("Shypfy Auth Error:", err.response?.data || err.message);
    return null;
  }
};

/* ------------------------------------------------------------------ */
/* grouping + amount split (pure functions)                            */
/* ------------------------------------------------------------------ */

// Items from different sellers -> separate groups. Products without a seller
// (AVG Mart's own stock) go into one "DEFAULT" group.
export const groupItemsBySeller = (items) => {
  const map = new Map();
  for (const item of items) {
    const hasSeller = item.seller_id !== null && item.seller_id !== undefined;
    const key = hasSeller ? String(item.seller_id) : "DEFAULT";
    if (!map.has(key)) {
      map.set(key, { sellerKey: key, seller: hasSeller ? item : null, items: [] });
    }
    map.get(key).items.push(item);
  }
  return Array.from(map.values());
};

// Splits the order total across groups (integer paise, so the parts always add
// up exactly to the total; the last group takes the rounding remainder).
export const allocateAmounts = (groups, totalAmount) => {
  const totalPaise = Math.round(Number(totalAmount) * 100);
  if (groups.length === 1) return [totalPaise / 100];

  const sums = groups.map((g) =>
    g.items.reduce(
      (s, it) => s + Math.round(Number(it.price || 0) * 100) * posInt(it.quantity, 1),
      0
    )
  );
  const itemsTotal = sums.reduce((a, b) => a + b, 0);

  let allocated = 0;
  return groups.map((_, i) => {
    let paise;
    if (i === groups.length - 1) {
      paise = totalPaise - allocated;
    } else {
      paise =
        itemsTotal > 0
          ? Math.round((sums[i] / itemsTotal) * totalPaise)
          : Math.floor(totalPaise / groups.length);
      allocated += paise;
    }
    return Math.max(paise, 100) / 100; // Shypfy needs >= Rs.1
  });
};

/* ------------------------------------------------------------------ */
/* payload                                                             */
/* ------------------------------------------------------------------ */
export const buildShypfyPayload = ({
  shipmentNumber,
  pickupAlias,
  returnAlias,
  seller, // cart/order item row that carries the seller_* columns, or null for default warehouse
  items,
  amount,
  isCod,
  addressObj,
  userDetails,
}) => {
  const safeItems = Array.isArray(items) && items.length > 0 ? items : [{}];

  const totalQty = safeItems.reduce((s, it) => s + posInt(it.quantity, 1), 0);
  // ---- GST (product prices are GST-inclusive) ----
  // GST in a line = line total - line total / (1 + rate/100)
  const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const lineGst = (it) => {
    const rate = Number(it.gst_percent ?? it.gstPercent ?? 0) || 0;
    const line = money(it.price, 1) * posInt(it.quantity, 1);
    return { rate, gst: rate > 0 ? r2(line - line / (1 + rate / 100)) : 0 };
  };

  // Printed by Shypfy in the "Product" column of the label.
  const productsDesc = text(
    safeItems
      .map((it) => {
        const g = lineGst(it);
        const hsn = clean(it.hsn_code ?? it.hsnCode);
        const tax = g.rate > 0 ? ` GST ${g.rate}% incl Rs.${g.gst.toFixed(2)}` : "";
        return `${text(it.name, "Product")} (${posInt(it.quantity, 1)})${tax}${hsn ? ` HSN ${hsn}` : ""}`;
      })
      .join(", "),
    "General Merchandise"
  );
  const itemsSum = safeItems.reduce(
    (s, it) => s + money(it.price, 1) * posInt(it.quantity, 1),
    0
  );

  const totalVal = money(amount, itemsSum);
  const taxVal = Math.min(r2(safeItems.reduce((s, it) => s + lineGst(it).gst, 0)), totalVal);
  const taxableVal = money(r2(totalVal - taxVal), totalVal);

  // ---- seller / pickup side ----
  const sellerName = text(
    seller?.store_name || seller?.seller_owner_name || process.env.SHYPFY_SELLER_NAME,
    "AVG Mart Seller"
  );
  const pickupStreet = text(
    seller?.seller_pickup_address || process.env.SHYPFY_SELLER_ADDRESS,
    "Pickup Address"
  );
  const pickupCity = text(seller?.seller_city || process.env.SHYPFY_SELLER_CITY, "Bengaluru");
  const pickupState = text(seller?.seller_state || process.env.SHYPFY_SELLER_STATE, "Karnataka");
  const pickupPin = pinNumber(seller?.seller_pincode || process.env.SHYPFY_SELLER_PINCODE, 560001);
  const pickupPhone = phoneNumber(
    seller?.seller_phone || process.env.SHYPFY_SELLER_PHONE,
    phoneNumber(addressObj?.phone)
  );
  const sellerGst = clean(seller?.seller_gst_number || process.env.SHYPFY_SELLER_GST);
  const sellerAddress = [pickupStreet, pickupCity, pickupState, pickupPin].join(", ");


  // ---- buyer / drop side ----
  const dropStreet = text(addressObj?.street_name || addressObj?.streetName, "Main Road");
  const dropLandmark = clean(addressObj?.landmark);
  const dropAddress = dropLandmark ? `${dropStreet}, ${dropLandmark}` : dropStreet;
  const consigneeName = text(userDetails?.name || addressObj?.name, "Customer");

  const pickup = (name) => ({
    name, // <-- MUST equal a location registered in Shypfy -> Settings -> Addresses
    phone: pickupPhone,
    address: pickupStreet,
    city: pickupCity,
    state: pickupState,
    country: "India",
    pin: pickupPin,
  });

  const payload = {
    seller_name: sellerName,
    seller_address: sellerAddress,
    ...(sellerGst ? { seller_gst_tin: sellerGst } : {}),
    seller_gst_amount: taxVal,
    consignee_gst_amount: 0,
    integrated_gst_amount: 0,
    order_number: text(shipmentNumber, `ORD_${Date.now()}`),
    invoice_number: `INV-${text(shipmentNumber, Date.now())}`,
    invoice_date: new Date().toISOString().split("T")[0],
    consignee_name: consigneeName,
    products_desc: productsDesc,
    payment_mode: isCod ? "COD" : "Prepaid",
    category_of_goods: "General",
    return_reason: "NA", // listed as required in the Shypfy docs; a missing value may be what caused the null-trim 500
    total_amount: totalVal,
    tax_value: taxVal,
    taxable_amount: taxableVal,
    commodity_value: String(taxableVal),
    cod_amount: isCod ? totalVal : 0,
    quantity: totalQty,
    weight: packageWeightGrams(safeItems),
    ...packageDimensionsCm(safeItems), // length, width, height from the products (cm)
    drop_location: {
      name: consigneeName,
      phone: phoneNumber(addressObj?.phone),
      address: dropAddress,
      city: text(addressObj?.city, "Bengaluru"),
      state: text(addressObj?.state, "Karnataka"),
      country: "India",
      pin: pinNumber(addressObj?.pincode),
      location_type: clean(addressObj?.tag) === "Home" ? "Home" : "Office",
    },
    pickup_location: pickup(pickupAlias),
    return_location: pickup(returnAlias || pickupAlias),
    items: safeItems.map((it, idx) => ({
      product_name: text(it.name, `Item ${idx + 1}`),
      sku: text(it.product_id, `SKU-${idx + 1}`),
      quantity: posInt(it.quantity, 1),
      taxable_value: money(it.price, 1),
    })),
  };

  return payload;
};

/* ------------------------------------------------------------------ */
/* order_shipments persistence                                         */
/* ------------------------------------------------------------------ */
const upsertShipmentRow = async ({ orderId, sellerKey, shipmentNumber, amount }) => {
  const { rows } = await pool.query(
    `INSERT INTO order_shipments (order_id, seller_id, shipment_order_number, amount, status)
     VALUES ($1, $2, $3, $4, 'pending')
     ON CONFLICT (order_id, shipment_order_number)
     DO UPDATE SET amount = EXCLUDED.amount, updated_at = NOW()
     RETURNING *;`,
    [String(orderId), sellerKey === "DEFAULT" ? null : String(sellerKey), shipmentNumber, amount]
  );
  return rows[0];
};

const updateShipmentRow = async (id, { status, trackingId = null, error = null, pickupAlias = null }) => {
  const { rows } = await pool.query(
    `UPDATE order_shipments
        SET status = $1, tracking_id = $2, error = $3, pickup_alias = $4, updated_at = NOW()
      WHERE id = $5
      RETURNING *;`,
    [status, trackingId, error, pickupAlias, id]
  );
  return rows[0];
};

/* ------------------------------------------------------------------ */
/* main entry: create one Shypfy package per seller                    */
/* ------------------------------------------------------------------ */
export const createShipmentsForOrder = async ({
  orderId,
  addressObj,
  userDetails,
  cartItems,
  totalAmount,
  isCod,
}) => {
  const groups = groupItemsBySeller(cartItems);
  const amounts = allocateAmounts(groups, totalAmount);

  let tokenPromise = null;
  const getToken = () => (tokenPromise ??= getShypfyAuthToken());

  const results = [];

  for (let i = 0; i < groups.length; i++) {
    const group = groups[i];
    const amount = amounts[i];
    const shipmentNumber =
      groups.length === 1 ? String(orderId) : `${orderId}-S${group.sellerKey}`;

    // each seller is isolated: an error here must not stop the next seller
    try {
      const row = await upsertShipmentRow({
        orderId,
        sellerKey: group.sellerKey,
        shipmentNumber,
        amount,
      });

      if (row.status === "created") {
        results.push(row); // already booked earlier (retry is idempotent)
        continue;
      }

      const seller = group.seller;
      const pickupAlias = clean(
        seller ? seller.shypfy_pickup_alias : process.env.SHYPFY_PICKUP_ALIAS
      );
      const returnAlias =
        clean(seller ? seller.shypfy_return_alias : process.env.SHYPFY_RETURN_ALIAS) ||
        pickupAlias;

      if (!pickupAlias) {
        const msg = seller
          ? `Seller #${seller.seller_id} (${seller.store_name}) has no Shypfy pickup location. ` +
            `Add the address in Shypfy -> Settings -> Addresses, then set sellers.shypfy_pickup_alias to its exact name.`
          : "SHYPFY_PICKUP_ALIAS is not set for AVG Mart's own products.";
        console.error(`[Shypfy] Order=${orderId} ${msg}`);
        results.push(await updateShipmentRow(row.id, { status: "location_missing", error: msg }));
        continue;
      }

      const token = await getToken();
      if (!token) {
        results.push(
          await updateShipmentRow(row.id, {
            status: "failed",
            error: "Shypfy authentication failed",
            pickupAlias,
          })
        );
        continue;
      }

      const payload = buildShypfyPayload({
        shipmentNumber,
        pickupAlias,
        returnAlias,
        seller,
        items: group.items,
        amount,
        isCod,
        addressObj,
        userDetails,
      });

      console.log(
        `[Shypfy Dispatch] Order=${shipmentNumber} | Seller=${group.sellerKey} | ` +
          `PickupLocation="${pickupAlias}" | PickupPin=${payload.pickup_location.pin} | ` +
          `DropPin=${payload.drop_location.pin} | Items=${group.items.length} | Amount=${amount}`
      );

      try {
        const resp = await axios.put(`${SHYPFY_BASE}/api/v1/package/create`, payload, {
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          timeout: HTTP_TIMEOUT_MS,
        });
        const trackingId = extractTracking(resp.data);
        console.log(`[Shypfy] Created ${shipmentNumber} tracking=${trackingId}`, resp.data);
        results.push(
          await updateShipmentRow(row.id, { status: "created", trackingId, pickupAlias })
        );
      } catch (apiErr) {
        console.error(
          `[Shypfy] FAILED ${shipmentNumber}:`,
          apiErr.response?.data || apiErr.message,
          "\nPayload sent:",
          JSON.stringify(payload)
        );
        results.push(
          await updateShipmentRow(row.id, {
            status: "failed",
            error: errText(apiErr),
            pickupAlias,
          })
        );
      }
    } catch (groupErr) {
      console.error(`[Shypfy] Unexpected error for seller ${group.sellerKey}:`, groupErr);
      results.push({ seller_id: group.sellerKey, status: "failed", error: String(groupErr.message) });
    }
  }

  // keep orders.tracking_id populated (first package) for existing UI code
  const firstTracking = results.find((r) => r?.tracking_id)?.tracking_id;
  if (firstTracking) {
    await pool
      .query("UPDATE orders SET tracking_id = $1 WHERE id::text = $2::text AND tracking_id IS NULL;", [
        firstTracking,
        String(orderId),
      ])
      .catch((e) => console.error("orders.tracking_id update failed:", e.message));
  }

  return results;
};

/* ------------------------------------------------------------------ */
/* retry failed / location_missing packages (admin)                    */
/* ------------------------------------------------------------------ */
export const retryShipmentsForOrder = async (orderId) => {
  const { rows: orderRows } = await pool.query(
    "SELECT id, user_id, address_id, total_price, payment_id, status FROM orders WHERE id::text = $1::text LIMIT 1;",
    [String(orderId)]
  );
  if (orderRows.length === 0) throw new Error("Order not found.");
  const order = orderRows[0];
  if (String(order.status || "").toLowerCase().includes("cancel")) {
    throw new Error("Order is cancelled - shipments cannot be created.");
  }

  const { rows: addrRows } = await pool.query(
    "SELECT * FROM addresses WHERE id::text = $1::text LIMIT 1;",
    [String(order.address_id)]
  );
  if (addrRows.length === 0) throw new Error("Delivery address not found for this order.");

  const { rows: userRows } = await pool.query(
    "SELECT name, email FROM users WHERE id::text = $1::text LIMIT 1;",
    [String(order.user_id)]
  );

  const { rows: items } = await pool.query(
    `SELECT oi.product_id, oi.name, oi.price, oi.quantity, ${SELLER_COLUMNS_SQL}
       FROM order_items oi
       LEFT JOIN products p ON p.id::text = oi.product_id::text
       LEFT JOIN sellers  s ON s.id::text = p.seller_id::text
      WHERE oi.order_id::text = $1::text;`,
    [String(orderId)]
  );
  if (items.length === 0) throw new Error("Order has no items.");

  return createShipmentsForOrder({
    orderId: order.id,
    addressObj: addrRows[0],
    userDetails: userRows[0] || { name: "Customer", email: "" },
    cartItems: items,
    totalAmount: order.total_price,
    isCod: order.payment_id === "CASH_ON_DELIVERY",
  });
};

/* ------------------------------------------------------------------ */
/* cancel every package of an order                                    */
/* ------------------------------------------------------------------ */
export const cancelShipmentsForOrder = async (order) => {
  const { rows } = await pool.query(
    `SELECT id, tracking_id FROM order_shipments
      WHERE order_id::text = $1::text AND status = 'created' AND tracking_id IS NOT NULL;`,
    [String(order.id)]
  );

  const targets = rows.length
    ? rows
    : order.tracking_id
    ? [{ id: null, tracking_id: order.tracking_id }] // orders placed before this migration
    : [];
  if (targets.length === 0) return;

  const token = await getShypfyAuthToken();
  if (!token) return;

  for (const t of targets) {
    try {
      const resp = await axios.delete(`${SHYPFY_BASE}/api/v1/package/cancel`, {
        params: { tracking_id: String(t.tracking_id) },
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        timeout: HTTP_TIMEOUT_MS,
      });
      console.log("Shypfy Cancel Response:", t.tracking_id, resp.data);
      if (t.id) {
        await pool.query(
          "UPDATE order_shipments SET status = 'cancelled', updated_at = NOW() WHERE id = $1;",
          [t.id]
        );
      }
    } catch (err) {
      console.error(
        `Shypfy cancel failed for ${t.tracking_id} (non-fatal):`,
        err.response?.data || err.message
      );
    }
  }
};

/* ------------------------------------------------------------------ */
/* live tracking status of one package                                 */
/* ------------------------------------------------------------------ */
export const getTrackingStatus = async (trackingId) => {
  try {
    const resp = await axios.get(`${SHYPFY_BASE}/api/v1/track/${encodeURIComponent(trackingId)}`, {
      timeout: HTTP_TIMEOUT_MS,
    });
    const d = resp.data;
    const raw = d?.track?.status ?? d?.status ?? d?.data?.track?.status ?? d?.data?.status ?? null;
    return { ok: true, raw: raw ? String(raw) : null };
  } catch (err) {
    return { ok: false, error: err.response?.data || err.message };
  }
};

/* ------------------------------------------------------------------ */
/* strict cancel: tells the caller which packages could NOT be cancelled */
/* ------------------------------------------------------------------ */
export const cancelCourierShipments = async (shipments) => {
  const result = { cancelled: [], failed: [] };
  const targets = shipments.filter((s) => s.tracking_id);
  if (targets.length === 0) return result;

  const token = await getShypfyAuthToken();
  if (!token) {
    result.failed = targets.map((t) => ({ tracking_id: t.tracking_id, error: "Shypfy auth failed" }));
    return result;
  }

  for (const t of targets) {
    try {
      const resp = await axios.delete(`${SHYPFY_BASE}/api/v1/package/cancel`, {
        params: { tracking_id: String(t.tracking_id) },
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        timeout: HTTP_TIMEOUT_MS,
      });
      console.log("[Shypfy] cancelled", t.tracking_id, resp.data);
      if (t.id) {
        await pool.query(
          "UPDATE order_shipments SET status = 'cancelled', updated_at = NOW() WHERE id = $1;",
          [t.id]
        );
      }
      result.cancelled.push(t.tracking_id);
    } catch (err) {
      console.error(`[Shypfy] cancel FAILED ${t.tracking_id}:`, err.response?.data || err.message);
      result.failed.push({ tracking_id: t.tracking_id, error: errText(err) });
    }
  }
  return result;
};