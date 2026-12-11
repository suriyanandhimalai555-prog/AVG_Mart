import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import nodemailer from 'nodemailer';
import Seller from '../models/sellerModel.js';
import { s3Client, BUCKET_NAME } from '../config/s3.js';
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { pool } from '../config/db.js';
import { DeleteObjectCommand } from "@aws-sdk/client-s3";

// Configure Nodemailer with Elastic Email SMTP
const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 465,
  secure: true, // SSL required for port 465
  auth: {
    user: process.env.EMAIL_USER, 
    pass: process.env.EMAIL_PASS  
  }
});

// Helper function to generate unique AVGMART + 6-digit referral code
const generateReferralCode = async () => {
  let isUnique = false;
  let referralCode = '';

  while (!isUnique) {
    const randomSixDigits = Math.floor(100000 + Math.random() * 900000);
    referralCode = `AVGMART${randomSixDigits}`;

    const existing = await pool.query('SELECT id FROM sellers WHERE referral_code = $1', [referralCode]);
    if (existing.rows.length === 0) {
      isUnique = true;
    }
  }
  return referralCode;
};

export const registerSeller = async (req, res) => {
  try {
    const {
      owner_name,
      email,
      password,
      phone,
      gst_number,
      pan_number,
      store_name,
      store_description,
      pickup_address,
      city,
      state,
      pincode,
      shipping_type,
      account_holder,
      bank_name,
      ifsc_code,
      account_number,
      referral_code,
    } = req.body;

    const cleanPhone = String(phone || "").replace(/\D/g, "").slice(-10);
    const cleanPincode = String(pincode || "").replace(/\D/g, "");
    if (cleanPhone.length !== 10) {
      return res.status(400).json({ message: "Enter a valid 10-digit phone number." });
    }
    if (cleanPincode.length !== 6) {
      return res.status(400).json({ message: "Enter a valid 6-digit pickup pincode." });
    }

    const existingSeller = await Seller.findByEmail(email);
    if (existingSeller) {
      return res
        .status(400)
        .json({ message: "Seller account already exists with this email." });
    }

    if (pan_number) {
      const existingPan = await pool.query(
        "SELECT id FROM sellers WHERE UPPER(pan_number) = UPPER($1)",
        [pan_number.trim()]
      );
      if (existingPan.rows.length > 0) {
        return res
          .status(400)
          .json({ message: "An account with this PAN number is already registered." });
      }
    }

    let gstDocumentUrl = null;

    if (req.file) {
      const fileKey = `sellers/gst-docs/${Date.now()}-${req.file.originalname.replace(
        /\s+/g,
        "_"
      )}`;

      const uploadParams = {
        Bucket: BUCKET_NAME,
        Key: fileKey,
        Body: req.file.buffer,
        ContentType: req.file.mimetype,
      };

      await s3Client.send(new PutObjectCommand(uploadParams));

      const region = process.env.AWS_REGION || "us-east-1";
      gstDocumentUrl = `https://${BUCKET_NAME}.s3.${region}.amazonaws.com/${fileKey}`;
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const generatedReferralCode = await generateReferralCode();

    const newSeller = await Seller.create({
      owner_name,
      email,
      password: hashedPassword,
      phone: cleanPhone,
      gst_number: gst_number ? gst_number.trim() : null,
      gst_document: gstDocumentUrl,
      pan_number: pan_number.trim(),
      store_name,
      store_description,
      pickup_address,
      city,
      state,
      pincode: cleanPincode,
      shipping_type,
      account_holder,
      bank_name,
      ifsc_code,
      account_number,
      referral_code: generatedReferralCode,
    });

    if (referral_code && referral_code.trim() !== "") {
      const referrerResult = await pool.query(
        "SELECT id FROM sellers WHERE UPPER(referral_code) = UPPER($1)",
        [referral_code.trim()]
      );

      if (referrerResult.rows.length > 0) {
        const referrerId = referrerResult.rows[0].id;
        if (referrerId !== newSeller.id) {
          await pool.query(
            "INSERT INTO seller_referrals (referrer_id, referred_id) VALUES ($1, $2)",
            [referrerId, newSeller.id]
          );
        }
      }
    }

    const token = jwt.sign(
      { id: newSeller.id, role: "seller" },
      process.env.JWT_SECRET || "secret",
      { expiresIn: "7d" }
    );

    res.status(201).json({
      message: "Merchant Account Created & Saved Successfully!",
      token,
      user: { ...newSeller, role: "seller" },
    });
  } catch (error) {
    console.error("Seller Registration Error:", error);
    res
      .status(500)
      .json({ message: error.message || "Server error during registration." });
  }
};

export const getSellerReferralTree = async (req, res) => {
  try {
    const sellerId = req.user.id;

    const meResult = await pool.query(
      `SELECT id, store_name, owner_name, email, phone, referral_code, created_at
       FROM sellers
       WHERE id = $1`,
      [sellerId]
    );

    const treeQuery = await pool.query(
      `WITH RECURSIVE referral_tree AS (
         SELECT
           s.id,
           s.store_name,
           s.owner_name,
           s.email,
           s.phone,
           s.referral_code,
           r.created_at,
           1 AS level,
           r.referrer_id,
           ARRAY[r.referrer_id, s.id] AS path
         FROM seller_referrals r
         JOIN sellers s ON r.referred_id = s.id
         WHERE r.referrer_id = $1

         UNION ALL

         SELECT
           s.id,
           s.store_name,
           s.owner_name,
           s.email,
           s.phone,
           s.referral_code,
           r.created_at,
           rt.level + 1 AS level,
           r.referrer_id,
           rt.path || s.id
         FROM seller_referrals r
         JOIN sellers s ON r.referred_id = s.id
         JOIN referral_tree rt ON r.referrer_id = rt.id
         WHERE NOT (s.id = ANY(rt.path))
       )
       SELECT
         rt.id,
         rt.store_name,
         rt.owner_name,
         rt.email,
         rt.phone,
         rt.referral_code,
         rt.created_at,
         rt.level,
         rt.referrer_id,
         parent.store_name AS referred_by_store,
         parent.referral_code AS referred_by_code
       FROM referral_tree rt
       LEFT JOIN sellers parent ON rt.referrer_id = parent.id
       ORDER BY rt.level ASC, rt.created_at DESC`,
      [sellerId]
    );

    const referrals = treeQuery.rows;
    const totalDirect = referrals.filter((item) => Number(item.level) === 1).length;

    res.status(200).json({
      success: true,
      rootSeller: meResult.rows[0] || null,
      totalDirect,
      totalDownline: referrals.length,
      referrals,
    });
  } catch (error) {
    console.error("Referral Tree Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const loginSeller = async (req, res) => {
  try {
    const { email, password } = req.body;

    const seller = await Seller.findByEmail(email);
    if (!seller) {
      return res.status(400).json({ message: "Invalid email or password." });
    }

    const isMatch = await bcrypt.compare(password, seller.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid email or password." });
    }

    const token = jwt.sign(
      { id: seller.id, role: 'seller' },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '7d' }
    );

    res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id: seller.id,
        sellerId: seller.id,
        name: seller.store_name,
        email: seller.email,
        role: 'seller'
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const seller = await Seller.findByEmail(email);
    
    if (!seller) {
      return res.status(404).json({ message: "No seller account found with this email address." });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000);

    await pool.query(
      `UPDATE sellers SET reset_otp = $1, otp_expiry = $2 WHERE id = $3`,
      [otp, otpExpiry, seller.id]
    );

    await transporter.sendMail({
      from: `"AVG MART Support" <${process.env.EMAIL_USER}>`,
      to: seller.email,
      subject: "Password Reset OTP - AVG MART Seller Portal",
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #333; max-width: 500px; margin: auto; border: 1px solid #eee; border-radius: 12px;">
          <h2 style="color: #0A224E; text-align: center;">Password Reset Request</h2>
          <p>Hello,</p>
          <p>You requested to reset your password for your AVG MART Seller account. Use the 6-digit OTP below to proceed:</p>
          <div style="background: #f4f4f4; padding: 15px; font-size: 26px; font-weight: bold; letter-spacing: 6px; text-align: center; color: #A5CE00; border-radius: 8px; margin: 20px 0;">
            ${otp}
          </div>
          <p style="font-size: 12px; color: #777; text-align: center;">This OTP is valid for 10 minutes.</p>
        </div>
      `,
    });

    res.status(200).json({ success: true, message: "6-digit OTP sent successfully to your email." });
  } catch (error) {
    console.error("Forgot Password Error:", error);
    res.status(500).json({ message: error.message || "Failed to send OTP email." });
  }
};

export const resetPasswordWithOtp = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    const seller = await Seller.findByEmail(email);
    if (!seller) {
      return res.status(404).json({ message: "Seller not found." });
    }

    if (seller.reset_otp !== otp || new Date() > new Date(seller.otp_expiry)) {
      return res.status(400).json({ message: "Invalid or expired OTP." });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await pool.query(
      `UPDATE sellers SET password = $1, reset_otp = NULL, otp_expiry = NULL WHERE id = $2`,
      [hashedPassword, seller.id]
    );

    res.status(200).json({ success: true, message: "Password reset successfully! You can now log in." });
  } catch (error) {
    console.error("Reset Password Error:", error);
    res.status(500).json({ message: error.message || "Failed to reset password." });
  }
};

export const verifySellerOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    const seller = await Seller.findByEmail(email);
    if (!seller) {
      return res.status(404).json({ message: "Seller not found." });
    }

    if (!seller.reset_otp || seller.reset_otp !== otp) {
      return res.status(400).json({ message: "Invalid OTP. Please check your email." });
    }

    if (new Date() > new Date(seller.otp_expiry)) {
      return res.status(400).json({ message: "OTP has expired. Please request a new one." });
    }

    res.status(200).json({ success: true, message: "OTP verified successfully!" });
  } catch (error) {
    console.error("Verify OTP Error:", error);
    res.status(500).json({ message: error.message || "Failed to verify OTP." });
  }
};

export const getSellerDashboardData = async (req, res) => {
  try {
    const sellerId = req.user.id;

    const productsResult = await pool.query(
      `SELECT 
         p.id, 
         p.name, 
         p.category, 
         p.original_price, 
         p.offer_price, 
         p.count, 
         p.images, 
         p.is_featured, 
         p.is_approved,
         COALESCE(SUM(oi.quantity), 0) AS ordered_count
       FROM products p
       LEFT JOIN order_items oi ON p.id::text = oi.product_id::text
       WHERE p.seller_id::text = $1::text
       GROUP BY p.id, p.name, p.category, p.original_price, p.offer_price, p.count, p.images, p.is_featured, p.is_approved
       ORDER BY p.id DESC`,
      [String(sellerId)]
    );

    const products = productsResult.rows;
    const activeProducts = products.length;

    let totalReferrals = 0;
    try {
      const referralResult = await pool.query(
        `SELECT COUNT(*) AS count FROM seller_referrals WHERE referrer_id = $1`,
        [sellerId]
      );
      if (referralResult.rows.length > 0) {
        totalReferrals = Number(referralResult.rows[0].count);
      }
    } catch (refErr) {
      console.log("Referral count query notice:", refErr.message);
    }

    let totalSales = 0;
    let totalOrders = 0;
    let pendingShipments = 0;
    let recentOrders = [];

    try {
      const statsResult = await pool.query(
        `SELECT 
           COALESCE(SUM(COALESCE(o.total_price, 0)), 0) AS total_sales,
           COUNT(DISTINCT o.id) AS total_orders,
           COUNT(DISTINCT o.id) FILTER (WHERE LOWER(o.status) IN ('pending', 'processing', 'preparing')) AS pending_shipments
         FROM orders o
         JOIN order_items oi ON o.id::text = oi.order_id::text
         JOIN products p ON oi.product_id::text = p.id::text
         WHERE p.seller_id::text = $1::text`,
        [String(sellerId)]
      );

      if (statsResult.rows.length > 0) {
        totalSales = statsResult.rows[0].total_sales;
        totalOrders = statsResult.rows[0].total_orders;
        pendingShipments = statsResult.rows[0].pending_shipments;
      }

      const recentOrdersResult = await pool.query(
        `SELECT DISTINCT o.id, 
                COALESCE(u.name, 'Customer') AS customer_name, 
                COALESCE(o.total_price, 0) AS amount, 
                o.status, 
                p.name AS product_name
         FROM orders o
         LEFT JOIN users u ON o.user_id::text = u.id::text
         JOIN order_items oi ON o.id::text = oi.order_id::text
         JOIN products p ON oi.product_id::text = p.id::text
         WHERE p.seller_id::text = $1::text
         ORDER BY o.id DESC 
         LIMIT 5`,
        [String(sellerId)]
      );

      recentOrders = recentOrdersResult.rows.map(order => ({
        id: String(order.id).startsWith('ORD-') ? order.id : `ORD-${order.id}`,
        customer: order.customer_name,
        product: order.product_name,
        amount: `₹${Number(order.amount).toLocaleString('en-IN')}`,
        status: order.status || 'Processing'
      }));
    } catch (orderErr) {
      console.log("Orders query notice:", orderErr.message);
    }

    res.status(200).json({
      success: true,
      stats: {
        totalSales: `₹${Number(totalSales).toLocaleString('en-IN')}`,
        totalOrders: Number(totalOrders),
        activeProducts: activeProducts,
        pendingShipments: Number(pendingShipments),
        totalReferrals: totalReferrals
      },
      recentOrders: recentOrders,
      products: products.map(item => ({
        id: item.id,
        name: item.name,
        category: item.category,
        originalPrice: item.original_price,
        offerPrice: item.offer_price,
        count: item.count,
        images: item.images,
        isFeatured: item.is_featured,
        isApproved: item.is_approved,
        orderedCount: Number(item.ordered_count || 0)
      }))
    });
  } catch (error) {
    console.error("Error fetching seller dashboard data:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getSellerProfile = async (req, res) => {
  try {
    const sellerId = req.user.id;
    const seller = await Seller.findById(sellerId);

    if (!seller) {
      return res.status(404).json({ message: "Seller profile not found." });
    }

    res.status(200).json({
      success: true,
      seller
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Seller: edit own profile.
// Not editable here: email (login id), referral code, Shypfy aliases (admin sets those).
// Changing bank details needs the seller's current password.
export const updateSellerProfile = async (req, res) => {
  const bad = (message, status = 400) => Object.assign(new Error(message), { status });
  try {
    const sellerId = req.user.id;
    const body = req.body || {};
    const has = (k) => Object.prototype.hasOwnProperty.call(body, k);
    const str = (k) => String(body[k] ?? "").trim();

    const found = await pool.query("SELECT * FROM sellers WHERE id = $1", [sellerId]);
    const cur = found.rows[0];
    if (!cur) throw bad("Seller profile not found.", 404);

    const updates = {};
    const text = (key, label, min, max) => {
      if (!has(key)) return;
      const v = str(key);
      if (v.length < min) throw bad(`${label} must be at least ${min} characters.`);
      if (v.length > max) throw bad(`${label} is too long (max ${max}).`);
      updates[key] = v;
    };

    text("owner_name", "Owner name", 2, 255);
    text("store_name", "Store name", 2, 255);
    text("pickup_address", "Pickup address", 5, 500);
    text("city", "City", 2, 100);
    text("state", "State", 2, 100);
    text("account_holder", "Account holder name", 2, 255);
    text("bank_name", "Bank name", 2, 255);

    if (has("store_description")) {
      const v = str("store_description");
      if (v.length > 1000) throw bad("Store description is too long (max 1000).");
      updates.store_description = v || null;
    }

    if (has("phone")) {
      const v = str("phone").replace(/\D/g, "").slice(-10);
      if (v.length !== 10) throw bad("Enter a valid 10-digit phone number.");
      updates.phone = v;
    }

    if (has("pincode")) {
      const v = str("pincode").replace(/\D/g, "");
      if (v.length !== 6) throw bad("Enter a valid 6-digit pickup pincode.");
      updates.pincode = v;
    }

    if (has("gst_number")) {
      const v = str("gst_number").toUpperCase();
      if (v && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(v)) throw bad("Enter a valid 15-character GSTIN.");
      updates.gst_number = v || null;
    }

    if (has("pan_number")) {
      const v = str("pan_number").toUpperCase();
      if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(v)) throw bad("Enter a valid 10-character PAN (e.g. ABCDE1234F).");
      const dup = await pool.query(
        "SELECT id FROM sellers WHERE UPPER(pan_number) = $1 AND id <> $2",
        [v, sellerId]
      );
      if (dup.rows.length > 0) throw bad("Another account already uses this PAN number.");
      updates.pan_number = v;
    }

    if (has("ifsc_code")) {
      const v = str("ifsc_code").toUpperCase();
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(v)) throw bad("Enter a valid 11-character IFSC code.");
      updates.ifsc_code = v;
    }

    if (has("account_number") && str("account_number") !== "") {
      const v = str("account_number");
      if (!/^\d{9,18}$/.test(v)) throw bad("Account number must be 9 to 18 digits.");
      updates.account_number = v;
    }

    // bank details decide where payouts go -> ask for the password when they really change
    const bankChanged = ["account_holder", "bank_name", "ifsc_code", "account_number"].some((k) => {
      if (updates[k] === undefined) return false;
      const before = String(cur[k] ?? "");
      return k === "ifsc_code" ? before.toUpperCase() !== updates[k] : before !== updates[k];
    });
    if (bankChanged) {
      const pwd = String(body.current_password ?? "");
      if (!pwd) throw bad("Enter your current password to change bank details.");
      const ok = await bcrypt.compare(pwd, cur.password);
      if (!ok) throw bad("Current password is incorrect.", 403);
    }

    if (Object.keys(updates).length === 0) throw bad("No changes to save.");

    const seller = await Seller.updateProfile(sellerId, updates);
    return res.status(200).json({ success: true, message: "Profile updated successfully.", seller });
  } catch (error) {
    const status = error.status || 500;
    if (status === 500) console.error("Update Seller Profile Error:", error);
    return res.status(status).json({ success: false, message: error.message || "Failed to update profile." });
  }
};

export const getAllSellers = async (req, res) => {
  try {
    const { date, startDate, endDate } = req.query;

    const sellersResult = await pool.query(
      `SELECT
         s.*,
         ref_seller.id AS referred_by_id,
         ref_seller.owner_name AS referred_by_name,
         ref_seller.store_name AS referred_by_store,
         ref_seller.referral_code AS referred_by_code
       FROM sellers s
       LEFT JOIN LATERAL (
         SELECT sr.referrer_id
         FROM seller_referrals sr
         WHERE sr.referred_id = s.id
         ORDER BY sr.created_at DESC
         LIMIT 1
       ) latest_ref ON true
       LEFT JOIN sellers ref_seller ON ref_seller.id = latest_ref.referrer_id
       ORDER BY s.id DESC`
    );

    const sellers = sellersResult.rows;
    const targetDate = date || new Date().toISOString().split('T')[0];

    const enrichedSellers = await Promise.all(
      sellers.map(async (seller) => {
        let periodEarnings = 0;
        let dailySales = [];
        let currentPayoutStatus = 'pending';

        try {
          let dateFilterQuery = '';
          let queryParams = [String(seller.id)];

          if (date) {
            dateFilterQuery = ` AND o.created_at >= $2::timestamp AND o.created_at <= $3::timestamp`;
            queryParams.push(`${date} 00:00:00`, `${date} 23:59:59`);
          } else if (startDate && endDate) {
            dateFilterQuery = ` AND o.created_at >= $2::timestamp AND o.created_at <= $3::timestamp`;
            queryParams.push(`${startDate} 00:00:00`, `${endDate} 23:59:59`);
          } else {
            dateFilterQuery = ` AND o.created_at >= $2::timestamp AND o.created_at <= $3::timestamp`;
            queryParams.push(`${targetDate} 00:00:00`, `${targetDate} 23:59:59`);
          }

          const earningsQuery = await pool.query(
            `SELECT COALESCE(SUM(COALESCE(oi.price, p.offer_price, p.original_price, 0) * oi.quantity), 0) AS period_earned
             FROM order_items oi
             JOIN orders o ON oi.order_id::text = o.id::text
             JOIN products p ON oi.product_id::text = p.id::text
             WHERE p.seller_id::text = $1::text ${dateFilterQuery}`,
            queryParams
          );

          if (earningsQuery.rows.length > 0) {
            periodEarnings = Number(earningsQuery.rows[0].period_earned);
          }

          const statusQuery = await pool.query(
            `SELECT status FROM daily_payout_logs WHERE seller_id = $1 AND payout_date = $2`,
            [seller.id, targetDate]
          );

          if (statusQuery.rows.length > 0) {
            currentPayoutStatus = statusQuery.rows[0].status;
          }

          const dailyQuery = await pool.query(
            `SELECT DATE(o.created_at) AS sale_date,
                    COALESCE(SUM(COALESCE(oi.price, p.offer_price, p.original_price, 0) * oi.quantity), 0) AS daily_amount,
                    COUNT(DISTINCT o.id) AS order_count
             FROM orders o
             JOIN order_items oi ON o.id::text = oi.order_id::text
             JOIN products p ON oi.product_id::text = p.id::text
             WHERE p.seller_id::text = $1::text
             GROUP BY DATE(o.created_at)
             ORDER BY sale_date DESC
             LIMIT 30`,
            [String(seller.id)]
          );

          dailySales = dailyQuery.rows.map((row) => ({
            date: row.sale_date,
            amount: Number(row.daily_amount),
            orders: Number(row.order_count),
          }));
        } catch (err) {
          console.log(`Earnings calculation notice for seller ${seller.id}:`, err.message);
        }

        return {
          ...seller,
          referred_by_name: seller.referred_by_name || null,
          referred_by_store: seller.referred_by_store || null,
          referred_by_code: seller.referred_by_code || null,
          total_earnings: periodEarnings,
          payout_status: currentPayoutStatus,
          daily_sales: dailySales,
        };
      })
    );

    return res.status(200).json({
      success: true,
      count: enrichedSellers.length,
      sellers: enrichedSellers,
    });
  } catch (error) {
    console.error('Error in getAllSellers:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to retrieve sellers from database.',
    });
  }
};

// Update payout status for a seller on a specific date
export const updateSellerPayoutStatus = async (req, res) => {
  try {
    const { sellerId, date, status } = req.body; // status: 'pending' or 'paid'

    // You can store this in a dedicated daily_payouts table or update a JSON/status log
    // Example using a daily_payout_logs table:
    await pool.query(
      `INSERT INTO daily_payout_logs (seller_id, payout_date, status)
       VALUES ($1, $2, $3)
       ON CONFLICT (seller_id, payout_date)
       DO UPDATE SET status = $3, updated_at = NOW()`,
      [sellerId, date, status]
    );

    res.status(200).json({ success: true, message: "Payout status updated successfully!" });
  } catch (error) {
    console.error("Error updating payout status:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Fetch payout history specifically for logged-in seller view
export const getSellerMyPayouts = async (req, res) => {
  try {
    const sellerId = req.user.id;

    // Fetch daily earnings breakdown along with payout status from logs
    const payoutsQuery = await pool.query(
      `SELECT DATE(o.created_at) AS payout_date,
              COALESCE(SUM(COALESCE(oi.price, p.offer_price, p.original_price, 0) * oi.quantity), 0) AS earned_amount,
              COUNT(DISTINCT o.id) AS total_orders,
              COALESCE(l.status, 'pending') AS payout_status
       FROM orders o
       JOIN order_items oi ON o.id::text = oi.order_id::text
       JOIN products p ON oi.product_id::text = p.id::text
       LEFT JOIN daily_payout_logs l ON l.seller_id = p.seller_id AND l.payout_date = DATE(o.created_at)
       WHERE p.seller_id::text = $1::text
       GROUP BY DATE(o.created_at), l.status
       ORDER BY payout_date DESC`,
      [String(sellerId)]
    );

    res.status(200).json({
      success: true,
      payouts: payoutsQuery.rows
    });
  } catch (error) {
    console.error("Error fetching seller payouts:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteSellerAccount = async (req, res) => {
  const client = await pool.connect();

  try {
    const sellerId = req.user.id;

    const sellerRes = await client.query(
      `SELECT id, gst_document FROM sellers WHERE id = $1`,
      [sellerId]
    );

    if (sellerRes.rows.length === 0) {
      client.release();
      return res.status(404).json({ success: false, message: "Seller account not found." });
    }

    const sellerRecord = sellerRes.rows[0];

    await client.query("BEGIN");

    // Helper for optional/related tables so a missing table won't abort the whole transaction
    const safeExec = async (sql, params) => {
      await client.query("SAVEPOINT sp_delete");
      try {
        await client.query(sql, params);
        await client.query("RELEASE SAVEPOINT sp_delete");
      } catch (err) {
        await client.query("ROLLBACK TO SAVEPOINT sp_delete");
        if (err.code !== "42P01") {
          throw err;
        }
      }
    };

    // 1. Remove order_items linked to this seller's products
    await safeExec(
      `DELETE FROM order_items
       WHERE product_id::text IN (
         SELECT id::text FROM products WHERE seller_id::text = $1::text
       )`,
      [String(sellerId)]
    );

    // 2. Delete seller's products
    await safeExec(
      `DELETE FROM products WHERE seller_id::text = $1::text`,
      [String(sellerId)]
    );

    // 3. Delete daily payout logs for this seller
    await safeExec(
      `DELETE FROM daily_payout_logs WHERE seller_id = $1`,
      [sellerId]
    );

    // 4. Delete referral links where this seller is referrer or referred
    await safeExec(
      `DELETE FROM seller_referrals WHERE referrer_id = $1 OR referred_id = $1`,
      [sellerId]
    );

    // 5. Delete the seller account itself
    const deletedSeller = await client.query(
      `DELETE FROM sellers WHERE id = $1 RETURNING id`,
      [sellerId]
    );

    if (deletedSeller.rows.length === 0) {
      throw new Error("Failed to delete seller record.");
    }

    await client.query("COMMIT");

    // Optional: Best-effort cleanup of GST document in S3 after DB commit
    if (sellerRecord.gst_document && BUCKET_NAME) {
      try {
        const url = new URL(sellerRecord.gst_document);
        const key = decodeURIComponent(url.pathname.replace(/^\/+/, ""));
        if (key) {
          await s3Client.send(
            new DeleteObjectCommand({
              Bucket: BUCKET_NAME,
              Key: key,
            })
          );
        }
      } catch (s3Err) {
        console.warn("S3 GST document cleanup warning:", s3Err.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: "Seller account and all associated data have been permanently deleted.",
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Delete Seller Account Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to delete seller account.",
    });
  } finally {
    client.release();
  }
};
// Admin: link a seller to the location name registered in Shypfy -> Settings -> Addresses.
// PUT body: { "pickup_alias": "<exact Shypfy location name>", "return_alias": "<optional>" }
export const updateSellerShypfyAlias = async (req, res) => {
  try {
    const sellerId = req.params.id;
    const pickupAlias = String(req.body?.pickup_alias ?? "").trim();
    const returnAlias = String(req.body?.return_alias ?? "").trim();

    if (!pickupAlias) {
      return res.status(400).json({ success: false, message: "pickup_alias is required." });
    }

    const { rows } = await pool.query(
      `UPDATE sellers
          SET shypfy_pickup_alias = $1,
              shypfy_return_alias = $2
        WHERE id::text = $3::text
        RETURNING id, store_name, shypfy_pickup_alias, shypfy_return_alias`,
      [pickupAlias, returnAlias || null, String(sellerId)]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Seller not found." });
    }
    return res.status(200).json({ success: true, seller: rows[0] });
  } catch (error) {
    console.error("Update Shypfy alias error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};