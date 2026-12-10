// server/controllers/invoiceController.js
//
// GST tax invoice (PDF) for an order. One invoice page per seller, because each
// seller is the supplier for its own items (own GSTIN, own state).
//
//   GET /api/auth/orders/:orderId/invoice            -> opens in browser
//   GET /api/auth/orders/:orderId/invoice?download=1 -> downloads
//
// Prices are GST-inclusive:  GST = line total - line total / (1 + rate/100)
// Same state  -> CGST + SGST (half each)      Different state -> IGST
import PDFDocument from "pdfkit";
import { pool } from "../config/db.js";
import { SELLER_COLUMNS_SQL, groupItemsBySeller } from "../services/shypfyService.js";

const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const inr = (n) => Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const norm = (s) => String(s ?? "").trim().toLowerCase();

const NAVY = "#0B2A5B";
const SAFFRON = "#FF9933";
const GREY = "#6B7280";
const LINE = "#D1D5DB";

/* ---------- tax maths for one line ---------- */
export const taxLine = (item, intraState) => {
  const rate = Number(item.oi_gst ?? item.gst_percent ?? 0) || 0;
  const qty = Math.max(1, Number(item.quantity || 1));
  const total = r2(Number(item.price || 0) * qty);
  const gst = rate > 0 ? r2(total - total / (1 + rate / 100)) : 0;
  const taxable = r2(total - gst);
  const half = r2(gst / 2);
  return {
    name: item.name || "Product",
    hsn: String(item.oi_hsn ?? item.hsn_code ?? "").trim(),
    qty,
    unit: r2(Number(item.price || 0)),
    rate,
    taxable,
    total,
    gst,
    cgst: intraState ? half : 0,
    sgst: intraState ? r2(gst - half) : 0,
    igst: intraState ? 0 : gst,
  };
};

/* ---------- PDF drawing ---------- */
const drawGroup = (doc, { order, addr, buyer, group, pageNo, pageCount, shipShare = 0 }) => {
  const L = 30;
  const W = doc.page.width - 60;
  const seller = group.seller;

  const sellerName = seller?.store_name || seller?.seller_owner_name || process.env.SHYPFY_SELLER_NAME || "AVG Mart";
  const sellerGstin = seller?.seller_gst_number || process.env.SHYPFY_SELLER_GST || "";
  const sellerState = seller?.seller_state || process.env.SHYPFY_SELLER_STATE || "Karnataka";
  const sellerAddress = [
    seller?.seller_pickup_address || process.env.SHYPFY_SELLER_ADDRESS,
    seller?.seller_city || process.env.SHYPFY_SELLER_CITY,
    sellerState,
    seller?.seller_pincode || process.env.SHYPFY_SELLER_PINCODE,
  ].filter(Boolean).join(", ");

  const intra = norm(sellerState) === norm(addr?.state);
  const lines = group.items.map((it) => taxLine(it, intra));

  const sum = (k) => r2(lines.reduce((s, l) => s + l[k], 0));
  const totals = { taxable: sum("taxable"), cgst: sum("cgst"), sgst: sum("sgst"), igst: sum("igst"), gst: sum("gst"), total: sum("total"), qty: lines.reduce((s, l) => s + l.qty, 0) };

  const ship = r2(shipShare);
  const grand = r2(totals.total + ship);

  // ---- header band ----
  doc.rect(0, 0, doc.page.width, 78).fill(NAVY);
  doc.rect(0, 78, doc.page.width, 4).fill(SAFFRON);
  doc.fillColor("#fff").font("Helvetica-Bold").fontSize(20).text("AVG MART", L, 24);
  doc.font("Helvetica-Bold").fontSize(11).fillColor("#fff")
    .text(`TAX INVOICE`, L, 28, { width: W, align: "right" });
  doc.font("Helvetica").fontSize(9).fillColor("#CBD5E1")
    .text(pageCount > 1 ? `Invoice ${pageNo} of ${pageCount}` : "Original for recipient", L, 46, { width: W, align: "right" });

  // ---- meta blocks ----
  let y = 98;
  const colW = (W - 12) / 2;
  const box = (x, title, rows) => {
    doc.roundedRect(x, y, colW, 92, 6).strokeColor(LINE).lineWidth(0.8).stroke();
    doc.fillColor(NAVY).font("Helvetica-Bold").fontSize(8).text(title, x + 10, y + 8);
    let yy = y + 22;
    for (const [txt, bold] of rows) {
      doc.fillColor("#111827").font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(bold ? 10 : 8.5);
      doc.text(txt, x + 10, yy, { width: colW - 20 });
      yy = doc.y + 2;
    }
  };
  box(L, "SOLD BY", [
    [sellerName, true],
    [sellerAddress || "-", false],
    [`GSTIN: ${sellerGstin || "Not registered"}`, false],
  ]);
  box(L + colW + 12, "BILL TO / SHIP TO", [
    [buyer?.name || "Customer", true],
    [[addr?.street_name || addr?.streetName, addr?.landmark, addr?.city, addr?.district, addr?.state, addr?.pincode].filter(Boolean).join(", ") || "-", false],
    [`Phone: ${addr?.phone || "-"}`, false],
  ]);
  y += 104;

  const invNo = `INV-${order.id}${group.sellerKey !== "DEFAULT" && pageCount > 1 ? `-S${group.sellerKey}` : ""}`;
  doc.fillColor(GREY).font("Helvetica").fontSize(8.5);
  doc.text(`Invoice No: `, L, y, { continued: true }).fillColor("#111827").font("Helvetica-Bold").text(invNo);
  doc.fillColor(GREY).font("Helvetica").text(`Order No: `, L, doc.y + 2, { continued: true }).fillColor("#111827").font("Helvetica-Bold").text(String(order.id));
  doc.fillColor(GREY).font("Helvetica").text(`Invoice Date: `, L, doc.y + 2, { continued: true }).fillColor("#111827").font("Helvetica-Bold")
    .text(new Date(order.created_at || Date.now()).toLocaleDateString("en-GB"));
  doc.fillColor(GREY).font("Helvetica").text(`Payment: `, L, doc.y + 2, { continued: true }).fillColor("#111827").font("Helvetica-Bold")
    .text(order.payment_id === "CASH_ON_DELIVERY" ? "Cash on Delivery" : "Prepaid (Online)");
  doc.fillColor(GREY).font("Helvetica").text(`Place of supply: `, L, doc.y + 2, { continued: true }).fillColor("#111827").font("Helvetica-Bold")
    .text(addr?.state || sellerState);
  y = doc.y + 14;

  // ---- table ----
  const cols = intra
    ? [["Sr.\nno", 24, "c"], ["Item Description", 146, "l"], ["Qty.", 28, "c"], ["Unit Price\n(incl. GST)", 56, "r"], ["Taxable\nValue", 56, "r"], ["CGST\n(%)", 34, "c"], ["CGST\n(INR)", 46, "r"], ["SGST\n(%)", 34, "c"], ["SGST\n(INR)", 46, "r"], ["Total\n(INR)", 62, "r"]]
    : [["Sr.\nno", 24, "c"], ["Item Description", 188, "l"], ["Qty.", 30, "c"], ["Unit Price\n(incl. GST)", 62, "r"], ["Taxable\nValue", 62, "r"], ["IGST\n(%)", 38, "c"], ["IGST\n(INR)", 52, "r"], ["Total\n(INR)", 62, "r"]];
  const scale = W / cols.reduce((s, c) => s + c[1], 0);
  const widths = cols.map((c) => c[1] * scale);
  const xs = widths.reduce((a, w, i) => (a.push(i ? a[i - 1] + widths[i - 1] : L), a), []);

  const cell = (i, text, yy, h, opt = {}) => {
    const align = cols[i][2] === "l" ? "left" : cols[i][2] === "r" ? "right" : "center";
    doc.text(text, xs[i] + 4, yy, { width: widths[i] - 8, height: h, align, ...opt });
  };

  // head
  const headH = 28;
  doc.rect(L, y, W, headH).fill("#EEF2F8");
  doc.fillColor(NAVY).font("Helvetica-Bold").fontSize(7.5);
  cols.forEach((c, i) => cell(i, c[0], y + 5, headH));
  doc.moveTo(L, y).lineTo(L + W, y).strokeColor(NAVY).lineWidth(1).stroke();
  y += headH;

  // rows
  lines.forEach((l, idx) => {
    const desc = `${l.name}${l.hsn ? ` (HSN-${l.hsn})` : ""}`;
    doc.font("Helvetica").fontSize(8.5);
    const h = Math.max(24, doc.heightOfString(desc, { width: widths[1] - 8 }) + 12);
    if (y + h > doc.page.height - 150) { doc.addPage(); y = 40; }
    doc.fillColor("#111827");
    const v = intra
      ? [String(idx + 1), desc, String(l.qty), inr(l.unit), inr(l.taxable), l.rate.toFixed(2), inr(l.cgst), l.rate.toFixed(2), inr(l.sgst), inr(l.total)]
      : [String(idx + 1), desc, String(l.qty), inr(l.unit), inr(l.taxable), l.rate.toFixed(2), inr(l.igst), inr(l.total)];
    v.forEach((t, i) => cell(i, t, y + 7, h));
    y += h;
    doc.moveTo(L, y).lineTo(L + W, y).strokeColor(LINE).lineWidth(0.6).stroke();
  });

  // total row
  const tH = 24;
  doc.rect(L, y, W, tH).fill("#F7F8FB");
  doc.fillColor(NAVY).font("Helvetica-Bold").fontSize(9);
  const tv = intra
    ? ["", "Total", String(totals.qty), "", inr(totals.taxable), "", inr(totals.cgst), "", inr(totals.sgst), inr(totals.total)]
    : ["", "Total", String(totals.qty), "", inr(totals.taxable), "", inr(totals.igst), inr(totals.total)];
  tv.forEach((t, i) => cell(i, t, y + 7, tH));
  y += tH;
  doc.moveTo(L, y).lineTo(L + W, y).strokeColor(NAVY).lineWidth(1).stroke();

  // summary box
  y += 14;
  const sw = 230, sx = L + W - sw;
  const sumRows = [
    ["Taxable value", inr(totals.taxable)],
    ...(intra ? [["CGST", inr(totals.cgst)], ["SGST", inr(totals.sgst)]] : [["IGST", inr(totals.igst)]]),
    ["Delivery charges", ship > 0 ? inr(ship) : "FREE"],
  ];
  doc.font("Helvetica").fontSize(9);
  sumRows.forEach(([a, b]) => {
    doc.fillColor(GREY).text(a, sx, y, { width: sw - 90 });
    doc.fillColor("#111827").text(b, sx + sw - 90, y, { width: 90, align: "right" });
    y += 15;
  });
  doc.rect(sx, y + 2, sw, 28).fill(SAFFRON);
  doc.fillColor(NAVY).font("Helvetica-Bold").fontSize(11)
    .text("Grand Total", sx + 10, y + 11, { width: 100 })
    .text(`Rs. ${inr(grand)}`, sx + sw - 120, y + 11, { width: 110, align: "right" });
  y += 44;

  doc.fillColor(GREY).font("Helvetica").fontSize(8)
    .text(`Amount of GST included in the price: Rs. ${inr(totals.gst)}. All prices are inclusive of applicable taxes.`, L, y, { width: W - 250 + 230 > W ? W : W });
  doc.fillColor(GREY).fontSize(7.5)
    .text("This is a computer generated invoice and does not require a signature.", L, doc.page.height - 50, { width: W, align: "center" });
};

export const renderInvoice = (doc, data) => {
  const groups = groupItemsBySeller(data.items);
  // delivery charge of the order, shared between seller invoices in proportion to their items
  const shipTotal = Number(data.order?.shipping_charge || 0);
  const sums = groups.map((g) => g.items.reduce((s, it) => s + Number(it.price || 0) * Number(it.quantity || 1), 0));
  const allSum = sums.reduce((a, b) => a + b, 0);
  let given = 0;
  groups.forEach((group, i) => {
    if (i > 0) doc.addPage();
    const share = i === groups.length - 1 ? r2(shipTotal - given) : r2(allSum > 0 ? (shipTotal * sums[i]) / allSum : 0);
    given += share;
    drawGroup(doc, { ...data, group, pageNo: i + 1, pageCount: groups.length, shipShare: share });
  });
};

/* ---------- controller ---------- */
export const downloadInvoice = async (req, res) => {
  try {
    if (!req.user?.id) return res.status(401).json({ message: "Access denied." });
    const orderId = String(req.params.orderId);

    const { rows: orderRows } = await pool.query("SELECT * FROM orders WHERE id::text = $1::text LIMIT 1;", [orderId]);
    if (orderRows.length === 0) return res.status(404).json({ message: "Order not found." });
    const order = orderRows[0];

    const isStaff = ["admin", "super_admin", "branch_admin"].includes(String(req.user.role || ""));
    if (!isStaff && String(order.user_id) !== String(req.user.id)) {
      return res.status(403).json({ message: "You cannot access this invoice." });
    }

    const [{ rows: addrRows }, { rows: userRows }, { rows: items }] = await Promise.all([
      pool.query("SELECT * FROM addresses WHERE id::text = $1::text LIMIT 1;", [String(order.address_id)]),
      pool.query("SELECT name, email FROM users WHERE id::text = $1::text LIMIT 1;", [String(order.user_id)]),
      pool.query(
        `SELECT oi.product_id, oi.name, oi.price, oi.quantity,
                oi.gst_percent AS oi_gst, oi.hsn_code AS oi_hsn,
                ${SELLER_COLUMNS_SQL}
           FROM order_items oi
           LEFT JOIN products p ON p.id::text = oi.product_id::text
           LEFT JOIN sellers  s ON s.id::text = p.seller_id::text
          WHERE oi.order_id::text = $1::text
          ORDER BY oi.id;`,
        [orderId]
      ),
    ]);
    if (items.length === 0) return res.status(404).json({ message: "Order has no items." });

    const fileName = `Invoice-${orderId.slice(-10)}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `${req.query.download ? "attachment" : "inline"}; filename="${fileName}"`);

    const doc = new PDFDocument({ size: "A4", margin: 30, info: { Title: `Tax Invoice ${orderId}`, Author: "AVG Mart" } });
    doc.pipe(res);
    renderInvoice(doc, { order, addr: addrRows[0], buyer: userRows[0], items });
    doc.end();
  } catch (err) {
    console.error("Invoice error:", err);
    if (!res.headersSent) res.status(500).json({ message: "Could not generate invoice." });
  }
};
