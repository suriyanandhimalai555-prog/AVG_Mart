import Razorpay from "razorpay";
import crypto from "crypto";
import dotenv from "dotenv";
import nodemailer from "nodemailer";
import axios from "axios";
import { pool } from "../config/db.js";

dotenv.config();

const razorpayKeyId = process.env.RAZORPAY_KEY_ID?.replace(/['"]/g, "").trim();
const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET?.replace(/['"]/g, "").trim();

const razorpayInstance = new Razorpay({
  key_id: razorpayKeyId,
  key_secret: razorpayKeySecret,
});

const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 465,
  secure: true,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// ==========================================
// SHYPFY INTEGRATION HELPER FUNCTION (UPDATED ENDPOINT ROUTING)
// ==========================================

const createShypfyShipment = async ({ orderId, addressObj, userDetails, cartItems, totalAmount, isCod }) => {
  try {
    // Clean and sanitize env variables to eliminate quotes or hidden spaces
    const clientId = process.env.SHYPFY_CLIENT_ID?.replace(/['"]/g, '').trim();
    const username = (process.env.SHYPFY_EMAIL || process.env.SHYPFY_USERNAME)?.replace(/['"]/g, '').trim();
    const password = process.env.SHYPFY_PASSWORD?.replace(/['"]/g, '').trim();

    if (!clientId || !username || !password) {
      console.error("Shypfy Error: SHYPFY_CLIENT_ID, SHYPFY_EMAIL (or SHYPFY_USERNAME), and SHYPFY_PASSWORD must be defined in .env");
      return null;
    }

    // Step 1: Authenticate and retrieve Bearer token
    let token = null;
    try {
      const authUrl = `https://app.shypfy.com/integrations/v2/auth/token/${clientId}`;
      
      const authResponse = await axios.post(
        authUrl,
        {
          username: username,
          password: password
        },
        {
          headers: {
            "Content-Type": "application/json"
          }
        }
      );

      token = authResponse.data?.access_token;

      if (!token) {
        console.error("Shypfy Auth Error: Response missing access_token", authResponse.data);
        return null;
      }
    } catch (authErr) {
      console.error("Shypfy Auth Error:", authErr.response?.data || authErr.message);
      return null;
    }

    // Step 2: Build Shipment Payload
    const totalQty = cartItems.reduce((sum, item) => sum + Number(item.quantity || 1), 0);
    const productNames = cartItems.map(item => `${item.name} (${item.quantity || 1})`).join(", ");

    const totalVal = Number(totalAmount);
    const taxVal = Math.round(totalVal * 0.18 * 100) / 100;
    const taxableVal = Math.round((totalVal - taxVal) * 100) / 100;

    const payload = {
      seller_name: process.env.SHYPFY_SELLER_NAME || "AVG Mart",
      seller_address: process.env.SHYPFY_SELLER_ADDRESS || "",
      seller_gst_tin: process.env.SHYPFY_SELLER_GST || "",
      seller_gst_amount: taxVal,
      consignee_gst_amount: 0,
      integrated_gst_amount: 0,
      order_number: String(orderId),
      invoice_number: `INV-${orderId}`,
      invoice_date: new Date().toISOString().split('T')[0],
      consignee_name: userDetails.name || addressObj.name || "Customer",
      products_desc: productNames,
      payment_mode: isCod ? "COD" : "Prepaid",
      category_of_goods: "General",
      total_amount: totalVal,
      tax_value: taxVal,
      taxable_amount: taxableVal,
      commodity_value: String(taxableVal),
      cod_amount: isCod ? totalVal : 0,
      quantity: totalQty,
      weight: Number(process.env.SHYPFY_DEFAULT_WEIGHT_GRAMS || 500),
      length: Number(process.env.SHYPFY_DEFAULT_LENGTH_CM || 10),
      width: Number(process.env.SHYPFY_DEFAULT_WIDTH_CM || 10),
      height: Number(process.env.SHYPFY_DEFAULT_HEIGHT_CM || 10),
      return_reason: "",
      drop_location: {
        name: userDetails.name || "Customer",
        phone: Number(String(addressObj.phone).replace(/\D/g, '')),
        address: `${addressObj.street_name || addressObj.streetName || ''}${addressObj.landmark ? `, ${addressObj.landmark}` : ''}`,
        city: addressObj.city || "",
        state: addressObj.state || "",
        country: "India",
        pin: Number(addressObj.pincode),
        location_type: addressObj.tag === "Home" ? "Home" : "Office"
      },
      pickup_location: {
        name: process.env.SHYPFY_PICKUP_ALIAS || "Primary_Warehouse"
      },
      return_location: {
        name: process.env.SHYPFY_RETURN_ALIAS || process.env.SHYPFY_PICKUP_ALIAS || "Primary_Warehouse"
      },
      items: cartItems.map(item => ({
        product_name: item.name,
        sku: String(item.product_id),
        quantity: Number(item.quantity || 1),
        taxable_value: Number(item.price)
      }))
    };

    // Step 3: Create Package Request
    const response = await axios.put("https://app.shypfy.com/api/v1/package/create", payload, {
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      }
    });

    console.log("Shypfy Order Created Successfully:", response.data);
    return response.data;
  } catch (error) {
    console.error("Shypfy Package Creation Error:", error.response?.data || error.message);
    return null;
  }
};

export const createRazorpayOrder = async (req, res) => {
  try {
    if (!razorpayKeyId || !razorpayKeySecret) {
      console.error("Razorpay Config Error: RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET is missing in .env");
      return res.status(500).json({
        message: "Payment gateway credentials are not configured on the server.",
      });
    }

    let rawAmount = req.body?.amount;
    if (typeof rawAmount === "string") {
      rawAmount = rawAmount.replace(/[^\d.]/g, "");
    }
    const numericAmount = Number(rawAmount);

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({
        message: "Invalid order amount. Please return to cart and try again.",
      });
    }

    const amountInPaise = Math.round(numericAmount * 100);
    if (amountInPaise < 100) {
      return res.status(400).json({
        message: "Minimum order amount must be at least ₹1.00.",
      });
    }

    const options = {
      amount: amountInPaise,
      currency: "INR",
      receipt: `receipt_${Date.now()}`,
    };

    const order = await razorpayInstance.orders.create(options);
    return res.status(200).json(order);
  } catch (error) {
    console.error("Razorpay Order Generation Error:", error);
    return res.status(500).json({
      message:
        error?.error?.description ||
        error?.message ||
        "Failed generating gateway asset tracking routes.",
    });
  }
};

export const verifyRazorpayPayment = async (req, res) => {
  const client = await pool.connect();
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, address_id, amount } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !address_id) {
      return res.status(400).json({ message: "Missing required verification token parameters." });
    }

    const textData = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSign = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(textData)
      .digest("hex");

    const isSignatureValid = crypto.timingSafeEqual(
      Buffer.from(razorpay_signature, "utf-8"),
      Buffer.from(expectedSign, "utf-8")
    );

    if (!isSignatureValid) {
      return res.status(400).json({ message: "Invalid verification handshake payload data signature." });
    }

    await client.query("BEGIN");

    const userQuery = "SELECT name, email FROM users WHERE id = $1 LIMIT 1;";
    const { rows: userRows } = await client.query(userQuery, [req.user.id]);
    const userDetails = userRows[0] || { name: 'Valued Customer', email: '' };

    const cartQuery = "SELECT * FROM cart WHERE user_id = $1;";
    const { rows: cartItems } = await client.query(cartQuery, [req.user.id]);

    if (cartItems.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "Cannot checkout an empty cart." });
    }

    for (const item of cartItems) {
      const productRes = await client.query("SELECT count FROM products WHERE id = $1 FOR UPDATE;", [item.product_id]);

      if (productRes.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({ message: `Product ID ${item.product_id} no longer exists.` });
      }

      const currentCount = Number(productRes.rows[0].count || 0);
      const requestedQty = Number(item.quantity || 1);

      if (currentCount < requestedQty) {
        await client.query("ROLLBACK");
        return res.status(400).json({ message: `Product "${item.name}" is out of stock or insufficient quantity available.` });
      }

      await client.query(
        "UPDATE products SET count = GREATEST(count - $1, 0) WHERE id = $2;",
        [requestedQty, item.product_id]
      );
    }

    const addressQuery = "SELECT * FROM addresses WHERE id = $1 LIMIT 1;";
    const { rows: addressRows } = await client.query(addressQuery, [address_id]);

    if (addressRows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "Delivery address node not found." });
    }
    const addressObj = addressRows[0];
    const orderPincode = String(addressObj.pincode).trim();

    const findBranchQuery = `
      SELECT id, node_id FROM branch_admins
      WHERE pincodes LIKE $1 OR pincodes LIKE $2 OR pincodes LIKE $3 OR pincodes = $4 LIMIT 1;
    `;
    const searchPatterns = [
      `%, ${orderPincode},%`,
      `${orderPincode},%`,
      `%, ${orderPincode}`,
      orderPincode
    ];

    const { rows: branchRows } = await client.query(findBranchQuery, searchPatterns);
    const assignedBranchNodeId = branchRows.length > 0 ? branchRows[0].node_id : null;

    const insertOrderQuery = `
      INSERT INTO orders (id, user_id, address_id, total_price, payment_id, branch_node_id, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *;
    `;
    await client.query(insertOrderQuery, [
      razorpay_order_id,
      req.user.id,
      address_id,
      amount,
      razorpay_payment_id,
      assignedBranchNodeId,
      'Preparing'
    ]);

    const insertItemQuery = `
      INSERT INTO order_items (order_id, product_id, name, price, quantity, image, selected_size)
      VALUES ($1, $2, $3, $4, $5, $6, $7);
    `;
    for (const item of cartItems) {
      const productSize = item.selected_size || item.size || null;

      await client.query(insertItemQuery, [
        razorpay_order_id,
        item.product_id,
        item.name,
        item.price,
        item.quantity,
        item.image,
        productSize
      ]);
    }

    await client.query("DELETE FROM cart WHERE user_id = $1;", [req.user.id]);

    await client.query("COMMIT");

    const shypfyResult = await createShypfyShipment({
      orderId: razorpay_order_id,
      addressObj,
      userDetails,
      cartItems,
      totalAmount: amount,
      isCod: false
    });

    if (shypfyResult?.tracking_id || shypfyResult?.awb_number || shypfyResult?.data?.tracking_id) {
      const trackingId = shypfyResult.tracking_id || shypfyResult.awb_number || shypfyResult.data?.tracking_id;
      await pool.query("UPDATE orders SET tracking_id = $1 WHERE id = $2;", [trackingId, razorpay_order_id]);
    }

    if (userDetails.email) {
      sendOrderEmail(userDetails, razorpay_order_id, razorpay_payment_id, addressObj, cartItems, amount, "Online Payment");
    }

    return res.status(200).json({ message: "Order processed, stock updated, Shypfy shipment created, and email sent." });

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Signature processing error:", error);
    return res.status(500).json({ message: "Failed to persist operational ledger sequences." });
  } finally {
    client.release();
  }
};

export const createCodOrder = async (req, res) => {
  const client = await pool.connect();
  try {
    const { address_id, amount } = req.body;

    if (!address_id || !amount) {
      return res.status(400).json({ message: "Address ID and order amount are required." });
    }

    await client.query("BEGIN");

    const userQuery = "SELECT name, email FROM users WHERE id = $1 LIMIT 1;";
    const { rows: userRows } = await client.query(userQuery, [req.user.id]);
    const userDetails = userRows[0] || { name: 'Valued Customer', email: '' };

    const cartQuery = "SELECT * FROM cart WHERE user_id = $1;";
    const { rows: cartItems } = await client.query(cartQuery, [req.user.id]);

    if (cartItems.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "Cannot checkout an empty cart." });
    }

    for (const item of cartItems) {
      const productRes = await client.query("SELECT count FROM products WHERE id = $1 FOR UPDATE;", [item.product_id]);

      if (productRes.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({ message: `Product ID ${item.product_id} no longer exists.` });
      }

      const currentCount = Number(productRes.rows[0].count || 0);
      const requestedQty = Number(item.quantity || 1);

      if (currentCount < requestedQty) {
        await client.query("ROLLBACK");
        return res.status(400).json({ message: `Product "${item.name}" is out of stock.` });
      }

      await client.query(
        "UPDATE products SET count = GREATEST(count - $1, 0) WHERE id = $2;",
        [requestedQty, item.product_id]
      );
    }

    const addressQuery = "SELECT * FROM addresses WHERE id = $1 LIMIT 1;";
    const { rows: addressRows } = await client.query(addressQuery, [address_id]);

    if (addressRows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "Delivery address not found." });
    }
    const addressObj = addressRows[0];
    const orderPincode = String(addressObj.pincode).trim();

    const findBranchQuery = `
      SELECT id, node_id FROM branch_admins
      WHERE pincodes LIKE $1 OR pincodes LIKE $2 OR pincodes LIKE $3 OR pincodes = $4 LIMIT 1;
    `;
    const searchPatterns = [
      `%, ${orderPincode},%`,
      `${orderPincode},%`,
      `%, ${orderPincode}`,
      orderPincode
    ];

    const { rows: branchRows } = await client.query(findBranchQuery, searchPatterns);
    const assignedBranchNodeId = branchRows.length > 0 ? branchRows[0].node_id : null;

    const codOrderId = `COD_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;

    const insertOrderQuery = `
      INSERT INTO orders (id, user_id, address_id, total_price, payment_id, branch_node_id, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *;
    `;
    await client.query(insertOrderQuery, [
      codOrderId,
      req.user.id,
      address_id,
      amount,
      "CASH_ON_DELIVERY",
      assignedBranchNodeId,
      "Preparing"
    ]);

    const insertItemQuery = `
      INSERT INTO order_items (order_id, product_id, name, price, quantity, image, selected_size)
      VALUES ($1, $2, $3, $4, $5, $6, $7);
    `;
    for (const item of cartItems) {
      const productSize = item.selected_size || item.size || null;

      await client.query(insertItemQuery, [
        codOrderId,
        item.product_id,
        item.name,
        item.price,
        item.quantity,
        item.image,
        productSize
      ]);
    }

    await client.query("DELETE FROM cart WHERE user_id = $1;", [req.user.id]);

    await client.query("COMMIT");

    const shypfyResult = await createShypfyShipment({
      orderId: codOrderId,
      addressObj,
      userDetails,
      cartItems,
      totalAmount: amount,
      isCod: true
    });

    if (shypfyResult?.tracking_id || shypfyResult?.awb_number || shypfyResult?.data?.tracking_id) {
      const trackingId = shypfyResult.tracking_id || shypfyResult.awb_number || shypfyResult.data?.tracking_id;
      await pool.query("UPDATE orders SET tracking_id = $1 WHERE id = $2;", [trackingId, codOrderId]);
    }

    if (userDetails.email) {
      sendOrderEmail(userDetails, codOrderId, "CASH_ON_DELIVERY", addressObj, cartItems, amount, "Cash on Delivery");
    }

    return res.status(200).json({ message: "COD Order placed and sent to Shypfy successfully!", orderId: codOrderId });

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("COD Order Placement Error:", error);
    return res.status(500).json({ message: "Failed to place COD order." });
  } finally {
    client.release();
  }
};

const sendOrderEmail = async (userDetails, orderId, paymentId, addressObj, cartItems, amount, paymentMethod) => {
  try {
    const itemsListHtml = cartItems.map((item, idx) => `
      <tr style="border-bottom: 1px solid #EBEBEB; background-color: ${idx % 2 === 0 ? '#FFFFFF' : '#F9FAFB'};">
        <td style="padding: 14px 16px; width: 60px; text-align: center;">
          ${item.image ? `<img src="${item.image}" alt="${item.name}" style="width: 48px; height: 48px; object-fit: cover; border-radius: 8px; border: 1px solid #E5E7EB;" />` : '<div style="width: 48px; height: 48px; background: #E5E7EB; border-radius: 8px;"></div>'}
        </td>
        <td style="padding: 14px 16px; font-size: 14px; color: #0A224E; font-weight: 600;">
          ${item.name}
          ${item.selected_size ? `<span style="display: block; font-size: 11px; color: #6B7280; font-weight: 400; margin-top: 2px;">Size: ${item.selected_size}</span>` : ''}
        </td>
        <td style="padding: 14px 16px; font-size: 14px; color: #0A224E; font-weight: 700; text-align: center;">
          x${item.quantity}
        </td>
        <td style="padding: 14px 16px; font-size: 14px; color: #0A224E; font-weight: 700; text-align: right;">
          ₹${Number(item.price).toFixed(2)}
        </td>
      </tr>
    `).join('');

    const formattedAddress = `${addressObj.street_name || addressObj.streetName}${addressObj.landmark ? `, ${addressObj.landmark}` : ''}, ${addressObj.city}, ${addressObj.district ? `${addressObj.district}, ` : ''}${addressObj.state} - ${addressObj.pincode}`;

    const emailOptions = {
      from: `"AVG Mart" <${process.env.EMAIL_USER}>`,
      to: userDetails.email,
      subject: `Order Confirmed #${orderId.slice(-8).toUpperCase()} - AVG Mart`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="margin: 0; padding: 0; background-color: #EBEBEB; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #EBEBEB; padding: 30px 10px;">
            <tr>
              <td align="center">
                <table role="presentation" width="100%" style="max-width: 600px; background-color: #FFFFFF; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.08); border: 1px solid #E5E7EB;">
                  <tr>
                    <td style="background-color: #0A224E; padding: 32px 24px; text-align: center;">
                      <h1 style="color: #A5CE00; margin: 0; font-size: 26px; font-weight: 900; letter-spacing: 2px; text-transform: uppercase;">AVG MART</h1>
                      <p style="color: #FFFFFF; margin: 8px 0 0 0; font-size: 13px; font-weight: 500; opacity: 0.9;">Order Confirmation</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 32px 28px 20px 28px;">
                      <div style="background-color: #F4F8E8; border-left: 4px solid #A5CE00; padding: 16px 20px; border-radius: 0 8px 8px 0;">
                        <h2 style="color: #0A224E; margin: 0 0 4px 0; font-size: 18px; font-weight: 800;">Order Confirmed!</h2>
                        <p style="color: #4B5563; margin: 0; font-size: 13px; line-height: 1.5;">Hello <strong>${userDetails.name}</strong>, thank you for your order! We are preparing your shipment.</p>
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 0 28px 24px 28px;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 12px; padding: 16px;">
                        <tr>
                          <td style="padding: 6px 8px; font-size: 12px; color: #6B7280; font-weight: 600; text-transform: uppercase; width: 35%;">Order Reference</td>
                          <td style="padding: 6px 8px; font-size: 13px; color: #0A224E; font-weight: 700; font-family: monospace;">${orderId}</td>
                        </tr>
                        <tr>
                          <td style="padding: 6px 8px; font-size: 12px; color: #6B7280; font-weight: 600; text-transform: uppercase;">Payment Mode</td>
                          <td style="padding: 6px 8px; font-size: 13px; color: #0A224E; font-weight: 700;">${paymentMethod}</td>
                        </tr>
                        <tr>
                          <td style="padding: 6px 8px; font-size: 12px; color: #6B7280; font-weight: 600; text-transform: uppercase;">Shipping To</td>
                          <td style="padding: 6px 8px; font-size: 12px; color: #0A224E; font-weight: 600; line-height: 1.4;">${formattedAddress}</td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 0 28px 20px 28px;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border: 1px solid #E5E7EB; border-radius: 12px; overflow: hidden;">
                        <thead>
                          <tr style="background-color: #10367D; color: #FFFFFF;">
                            <th style="padding: 10px; font-size: 11px; text-transform: uppercase;">Item</th>
                            <th style="padding: 10px; font-size: 11px; text-transform: uppercase; text-align: left;">Product Details</th>
                            <th style="padding: 10px; font-size: 11px; text-transform: uppercase; text-align: center;">Qty</th>
                            <th style="padding: 10px; font-size: 11px; text-transform: uppercase; text-align: right;">Price</th>
                          </tr>
                        </thead>
                        <tbody>${itemsListHtml}</tbody>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 0 28px 32px 28px;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0A224E; border-radius: 12px; padding: 20px;">
                        <tr>
                          <td style="color: #FFFFFF; font-size: 14px; font-weight: 700; text-transform: uppercase;">Total Payable</td>
                          <td style="color: #A5CE00; font-size: 24px; font-weight: 900; text-align: right; font-family: monospace;">₹${Number(amount).toFixed(2)}</td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
      `
    };

    await transporter.sendMail(emailOptions);
  } catch (err) {
    console.error("Non-blocking order email delivery error:", err);
  }
};

export const getUserOrders = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "Access denied." });
    }

    const rawUserId = req.user.id;
    const parsedUserId = parseInt(rawUserId, 10);
    const finalUserId = isNaN(parsedUserId) ? rawUserId : parsedUserId;

    const query = `
      SELECT
        o.id,
        o.total_price AS "totalPrice",
        o.status,
        o.tracking_id,
        o.created_at AS "date",
        o.created_at,
        o.expected_delivery,
        o.dispatched_at,
        o.delivered_at,
        COALESCE(
          json_agg(
            json_build_object(
              'product_id', oi.product_id,
              'name', oi.name,
              'price', oi.price,
              'quantity', oi.quantity,
              'image', oi.image,
              'selected_size', oi.selected_size
            )
          ) FILTER (WHERE oi.id IS NOT NULL), '[]'
        ) AS items
      FROM orders o
      LEFT JOIN order_items oi ON o.id = oi.order_id
      WHERE o.user_id::text = $1::text
      GROUP BY o.id
      ORDER BY o.created_at DESC;
    `;

    const { rows } = await pool.query(query, [String(finalUserId)]);
    return res.status(200).json(rows);

  } catch (error) {
    console.error("Fetch Live Orders Error:", error);
    return res.status(500).json({ message: "Failed retrieving order telemetry vectors." });
  }
};

export const getAllCustomerOrders = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    let isBranchAdmin = false;
    let branchNodeId = null;
    let branchPincodes = null;

    if (req.user.role === "branch_admin") {
      isBranchAdmin = true;

      const { rows } = await pool.query(
        `SELECT node_id, pincodes FROM branch_admins WHERE id = $1 LIMIT 1;`,
        [req.user.id]
      );

      if (rows.length === 0) {
        return res.status(404).json({ message: "Branch admin not found." });
      }

      branchNodeId = rows[0].node_id;
      branchPincodes = rows[0].pincodes;
    }

    let query = `
      SELECT
        o.id,
        o.total_price,
        o.status,
        o.tracking_id,
        o.created_at,
        o.branch_node_id,

        COALESCE(u.name, 'Customer') AS customer,
        COALESCE(u.email, 'N/A') AS email,
        COALESCE(a.phone, 'N/A') AS phone,

        CONCAT_WS(', ',
          NULLIF(a.street_name, ''),
          NULLIF(a.landmark, ''),
          NULLIF(a.city, ''),
          NULLIF(a.district, ''),
          NULLIF(a.state, ''),
          NULLIF(a.pincode, '')
        ) AS address,

        COALESCE(
          json_agg(
            json_build_object(
              'name', oi.name,
              'qty', oi.quantity,
              'image', oi.image,
              'size', oi.selected_size
            )
          ) FILTER (WHERE oi.id IS NOT NULL), '[]'
        ) AS items

      FROM orders o
      LEFT JOIN users u ON u.id = o.user_id
      LEFT JOIN addresses a ON a.id = o.address_id
      LEFT JOIN order_items oi ON oi.order_id = o.id
    `;

    const params = [];

    if (isBranchAdmin) {
      query += `
        WHERE o.branch_node_id = $1
        OR $2 LIKE '%' || a.pincode || '%'
      `;
      params.push(branchNodeId, branchPincodes);
    }

    query += `
      GROUP BY
        o.id,
        u.name,
        u.email,
        a.phone,
        a.street_name,
        a.landmark,
        a.city,
        a.district,
        a.state,
        a.pincode

      ORDER BY o.created_at DESC;
    `;

    const { rows } = await pool.query(query, params);

    const formatted = rows.map(order => ({
      id: order.id,
      customer: order.customer || 'Customer',
      email: order.email || 'N/A',
      phone: order.phone || 'N/A',
      address: order.address || 'No Address Mapped',
      status: order.status || 'Preparing for Dispatch',
      tracking_id: order.tracking_id || 'N/A',
      total: `₹${Number(order.total_price || 0).toFixed(2)}`,
      items: order.items || [],
      timeline: {
        preparingDate: order.created_at ? new Date(order.created_at).toLocaleString('en-GB') : 'Not Tracked'
      }
    }));

    return res.json(formatted);

  } catch (err) {
    console.error("getAllCustomerOrders error:", err);
    return res.status(500).json({ message: err.message });
  }
};

export const updateOrderStatusByAdmin = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { status, expectedDelivery, dispatchedDate, deliveredDate } = req.body;

    let updateQuery = `UPDATE orders SET status = $1`;
    const queryParams = [status];

    if (expectedDelivery !== undefined) {
      updateQuery += `, expected_delivery = $${queryParams.length + 1}`;
      queryParams.push(expectedDelivery);
    }
    if (dispatchedDate !== undefined) {
      updateQuery += `, dispatched_at = $${queryParams.length + 1}`;
      queryParams.push(dispatchedDate);
    }
    if (deliveredDate !== undefined) {
      updateQuery += `, delivered_at = $${queryParams.length + 1}`;
      queryParams.push(deliveredDate);
    }

    updateQuery += ` WHERE id = $${queryParams.length + 1} RETURNING *;`;
    queryParams.push(orderId);

    const { rows } = await pool.query(updateQuery, queryParams);

    if (rows.length === 0) {
      return res.status(404).json({ message: "Target order tracking node not found." });
    }

    const updatedOrder = rows[0];

    return res.status(200).json({
      message: "Order logistics tracking state updated successfully.",
      order: updatedOrder
    });
  } catch (error) {
    console.error("Admin order pipeline patch breakdown:", error);
    return res.status(500).json({ message: "Failed updating logistics lifecycle." });
  }
};

export const getLiveShypfyTracking = async (req, res) => {
  try {
    const { trackingId } = req.params;

    if (!trackingId || trackingId === 'N/A') {
      return res.status(400).json({ message: "No valid tracking ID provided." });
    }

    // Correct Endpoint according to Shypfy API Docs: /api/v1/track/{id}
    const trackingUrl = `https://app.shypfy.com/api/v1/track/${trackingId}`;
    
    // Open API request (no bearer token required)
    const trackingResponse = await axios.get(trackingUrl);

    return res.status(200).json(trackingResponse.data);
  } catch (error) {
    console.error("Shypfy Live Tracking Error:", error.response?.data || error.message);
    return res.status(500).json({ 
      message: "Unable to retrieve live shipment metrics from courier network.",
      error: error.response?.data || error.message 
    });
  }
};

// ==========================================
// CANCEL ORDER CONTROLLER (WITH SHYPFY & RAZORPAY)
// ==========================================

export const cancelOrder = async (req, res) => {
  const client = await pool.connect();
  try {
    const { orderId } = req.params;
    const userId = req.user.id;

    await client.query("BEGIN");

    // 1. Fetch Order with FOR UPDATE OF o (locks only the orders table row)
    const orderQuery = `
      SELECT o.*, u.email, u.name 
      FROM orders o
      LEFT JOIN users u ON u.id = o.user_id
      WHERE o.id::text = $1::text AND o.user_id::text = $2::text
      FOR UPDATE OF o;
    `;
    const { rows: orderRows } = await client.query(orderQuery, [String(orderId), String(userId)]);

    if (orderRows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Order not found or unauthorized." });
    }

    const order = orderRows[0];
    const currentStatus = (order.status || '').toLowerCase();

    // Check if order is already cancelled or delivered/in-transit
    if (currentStatus.includes("cancel")) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "Order is already cancelled." });
    }

    if (
      currentStatus.includes("dispatch") ||
      currentStatus.includes("deliver") ||
      currentStatus.includes("transit") ||
      currentStatus.includes("shipped")
    ) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "Order cannot be cancelled as it is already dispatched or in transit." });
    }

    // 2. Cancel Order on Shypfy Dashboard
    try {
      const clientId = process.env.SHYPFY_CLIENT_ID?.replace(/['"]/g, '').trim();
      const username = (process.env.SHYPFY_EMAIL || process.env.SHYPFY_USERNAME)?.replace(/['"]/g, '').trim();
      const password = process.env.SHYPFY_PASSWORD?.replace(/['"]/g, '').trim();

      if (clientId && username && password) {
        // Authenticate Shypfy
        const authUrl = `https://app.shypfy.com/integrations/v2/auth/token/${clientId}`;
        const authResponse = await axios.post(
          authUrl,
          { username, password },
          { headers: { "Content-Type": "application/json" } }
        );

        const token = authResponse.data?.access_token;
        const trackingId = order.tracking_id || order.id;

        if (token && trackingId) {
          // Send Cancel Request via DELETE with tracking_id as Query Parameter
          const cancelUrl = `https://app.shypfy.com/api/v1/package/cancel`;
          const shypfyCancelRes = await axios.delete(cancelUrl, {
            params: { tracking_id: String(trackingId) },
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${token}`
            }
          });
          console.log("Shypfy Cancel Response:", shypfyCancelRes.data);
        }
      }
    } catch (shypfyErr) {
      console.error("Shypfy Cancellation Error (Non-fatal):", shypfyErr.response?.data || shypfyErr.message);
    }

    // 3. Trigger Razorpay Refund for Prepaid Orders
    let refundInfo = null;
    if (order.payment_id && order.payment_id !== "CASH_ON_DELIVERY" && typeof razorpayInstance !== 'undefined') {
      try {
        const refundAmount = Math.round(Number(order.total_price || 0) * 100);
        if (refundAmount > 0) {
          refundInfo = await razorpayInstance.payments.refund(order.payment_id, {
            amount: refundAmount, // amount in paise
            speed: "optimum",
            notes: {
              reason: "User requested order cancellation",
              order_id: String(order.id)
            }
          });
          console.log("Razorpay Refund Initiated:", refundInfo.id);
        }
      } catch (refundErr) {
        console.error("Razorpay Refund Error (Non-fatal):", refundErr.message || refundErr);
      }
    }

    // 4. Restore Product Quantities in Database Inventory
    const itemsQuery = "SELECT product_id, quantity FROM order_items WHERE order_id::text = $1::text;";
    const { rows: orderItems } = await client.query(itemsQuery, [String(orderId)]);

    for (const item of orderItems) {
      if (item.product_id) {
        await client.query(
          "UPDATE products SET count = COALESCE(count, 0) + $1 WHERE id::text = $2::text;",
          [Number(item.quantity || 1), String(item.product_id)]
        );
      }
    }

    // 5. Update Order Status in Database
    await client.query("UPDATE orders SET status = 'Cancelled' WHERE id::text = $1::text;", [String(orderId)]);

    await client.query("COMMIT");

    return res.status(200).json({
      message: "Order cancelled successfully.",
      refundDetails: refundInfo ? "Refund initiated via payment gateway." : "Order status updated to cancelled."
    });

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Cancel Order Error Breakdown:", error);
    return res.status(500).json({ message: error.message || "Failed to process order cancellation." });
  } finally {
    client.release();
  }
};