// Finds which field makes Shypfy answer PARTNER_API_EXCEPTION (null trim).
//
//   node scripts/shypfyProbe.js "<pickup location name>"
//
// Sends the payload from your failing log plus small variations. A variant that
// SUCCEEDS creates a real package, so it is cancelled straight away
// (the wallet is not charged until pickup/manifest, but check the Shipments page).
// Run it with the control address too, to see whether the registered record is the problem:
//   node scripts/shypfyProbe.js "1ST FLOOR/ 4TH BLOCK, 472/7, BALAJI ARCADE, ..." (exact name)
import dotenv from "dotenv";
import axios from "axios";
import { getShypfyAuthToken } from "../services/shypfyService.js";

dotenv.config();

const pickupName = process.argv[2];
if (!pickupName) {
  console.error('Usage: node scripts/shypfyProbe.js "<exact Shypfy location name>"');
  process.exit(1);
}

const BASE = "https://app.shypfy.com";
const token = await getShypfyAuthToken();
if (!token) process.exit(1);
const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

const loc = {
  name: pickupName,
  phone: 6385931500,
  address: pickupName,
  city: "Thiruvarur",
  state: "Tamil Nadu",
  country: "India",
  pin: 612604,
};

const base = () => ({
  seller_name: "Shypfy",
  seller_address: "Muthu, 369, North Agraharam, Kandiramanickkam, Thiruvarur, Tamil Nadu, 612604",
  seller_gst_tin: "22AAAAA0000A1Z5",
  seller_gst_amount: 68.64,
  consignee_gst_amount: 0,
  integrated_gst_amount: 0,
  order_number: "",
  invoice_number: "",
  invoice_date: new Date().toISOString().split("T")[0],
  consignee_name: "Muthu V",
  products_desc: "Test Item (1)",
  payment_mode: "Prepaid",
  category_of_goods: "General",
  total_amount: 450,
  tax_value: 68.64,
  taxable_amount: 381.36,
  commodity_value: "381.36",
  cod_amount: 0,
  quantity: 1,
  weight: 500,
  length: 10,
  width: 10,
  height: 10,
  drop_location: {
    name: "Muthu V",
    phone: 8300244942,
    address: "JR Greenpark, AVG Primetech",
    city: "Marasuru",
    state: "Karnataka",
    country: "India",
    pin: 562107,
    location_type: "Office",
  },
  pickup_location: { ...loc },
  return_location: { ...loc },
  items: [{ product_name: "Test Item", sku: "48", quantity: 1, taxable_value: 450 }],
});

const variants = {
  "A  baseline (same as failing log)": (p) => p,
  "B  without return_location": (p) => { delete p.return_location; return p; },
  "C  without seller_gst_tin": (p) => { delete p.seller_gst_tin; return p; },
  "D  + emails (pickup/drop/consignee/seller)": (p) => {
    p.pickup_location.email = "seller@avgmart.com";
    p.return_location.email = "seller@avgmart.com";
    p.drop_location.email = "customer@avgmart.com";
    p.consignee_email = "customer@avgmart.com";
    p.seller_email = "seller@avgmart.com";
    return p;
  },
  "E  + alternate phones / landmark": (p) => {
    p.pickup_location.alternate_phone = 6385931500;
    p.drop_location.alternate_phone = 8300244942;
    p.pickup_location.landmark = "NA";
    p.drop_location.landmark = "NA";
    return p;
  },
  "F  + item hsn/description fields": (p) => {
    p.items[0].hsn_code = "9999";
    p.items[0].description = "Test Item";
    p.items[0].price = 450;
    return p;
  },
  "H  + return_reason (docs list it as required)": (p) => { p.return_reason = "NA"; return p; },
  "I  + return_reason + gst + all optional": (p) => { p.return_reason = "NA"; p.pickup_location.location_type = "Office"; return p; },
  "G  + consignee/seller phone & invoice amount": (p) => {
    p.consignee_phone = 8300244942;
    p.seller_phone = 6385931500;
    p.invoice_amount = 450;
    return p;
  },
};

let n = 0;
for (const [label, mutate] of Object.entries(variants)) {
  n += 1;
  const stamp = `PROBE${Date.now()}${n}`;
  const payload = mutate(base());
  payload.order_number = stamp;
  payload.invoice_number = `INV-${stamp}`;
  try {
    const resp = await axios.put(`${BASE}/api/v1/package/create`, payload, { headers, timeout: 25000 });
    const tracking = resp.data?.tracking_id || resp.data?.awb_number || resp.data?.data?.tracking_id;
    console.log(`OK    ${label}  -> tracking ${tracking}`);
    console.log("      response:", JSON.stringify(resp.data).slice(0, 400));
    if (tracking) {
      await axios
        .delete(`${BASE}/api/v1/package/cancel`, { params: { tracking_id: String(tracking) }, headers })
        .then(() => console.log("      (cancelled)"))
        .catch((e) => console.log("      cancel failed, cancel manually:", JSON.stringify(e.response?.data || e.message)));
    }
  } catch (e) {
    const d = e.response?.data;
    console.log(`FAIL  ${label}  -> ${d?.message || e.message} | ${d?.description || ""}`);
  }
}