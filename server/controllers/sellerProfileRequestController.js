import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';
import { s3Client, BUCKET_NAME } from '../config/s3.js';
import { PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';

/* ------------------------------------------------------------------ *
 *  Seller profile edits go through admin approval:
 *    seller  -> submitProfileChange   (PUT    /api/seller/profile)
 *    seller  -> getMyProfileRequest   (GET    /api/seller/profile/request)
 *    seller  -> cancelMyProfileRequest(DELETE /api/seller/profile/request)
 *    admin   -> listProfileRequests / getPendingCount
 *    admin   -> approveProfileRequest / rejectProfileRequest
 *  The sellers table is only touched when an admin approves.
 * ------------------------------------------------------------------ */

const BANK_FIELDS = ['account_holder', 'bank_name', 'ifsc_code', 'account_number'];
const EDITABLE = [
  'owner_name', 'phone', 'store_name', 'store_description', 'pickup_address',
  'city', 'state', 'pincode', 'gst_number', 'gst_document', 'pan_number',
  'account_holder', 'bank_name', 'ifsc_code', 'account_number'
];
const PICKUP_FIELDS = ['pickup_address', 'city', 'state', 'pincode'];

const bad = (message, status = 400) => Object.assign(new Error(message), { status });
const fail = (res, error, label) => {
  const status = error.status || 500;
  if (status === 500) console.error(`${label}:`, error);
  return res.status(status).json({ success: false, message: status === 500 ? 'Something went wrong. Please try again.' : error.message });
};

/* ---------------- GST certificate (S3) ---------------- */
const GST_DOC_PREFIX = 'sellers/gst-docs/';
const DOC_TYPES = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };

const uploadGstDoc = async (file, sellerId) => {
  if (!DOC_TYPES[file.mimetype]) throw bad('The GST certificate must be a PDF, JPG or PNG file.');
  if (!BUCKET_NAME) throw bad('File storage is not configured.', 500);
  const key = `${GST_DOC_PREFIX}${sellerId}-${Date.now()}.${DOC_TYPES[file.mimetype]}`;
  await s3Client.send(new PutObjectCommand({ Bucket: BUCKET_NAME, Key: key, Body: file.buffer, ContentType: file.mimetype }));
  return `https://${BUCKET_NAME}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com/${key}`;
};

// best effort, never throws. Only ever removes files from our own GST folder.
const deleteGstDoc = async (url) => {
  try {
    if (!url || !BUCKET_NAME) return;
    const u = new URL(url);
    const key = decodeURIComponent(u.pathname.replace(/^\/+/, ''));
    if (!key.startsWith(GST_DOC_PREFIX) || !u.hostname.startsWith(`${BUCKET_NAME}.`)) return;
    await s3Client.send(new DeleteObjectCommand({ Bucket: BUCKET_NAME, Key: key }));
  } catch (err) {
    console.warn('GST document cleanup warning:', err.message);
  }
};

// the full account number is never sent to a browser - only the last 4 digits
const maskValues = (obj) => {
  const out = { ...(obj || {}) };
  if (out.account_number) out.account_number = `•••• ${String(out.account_number).slice(-4)}`;
  return out;
};

const present = (row) => ({
  id: row.id,
  seller_id: row.seller_id,
  status: row.status,
  changes: maskValues(row.changes),
  previous: maskValues(row.previous),
  admin_note: row.admin_note,
  created_at: row.created_at,
  reviewed_at: row.reviewed_at,
  ...(row.store_name !== undefined && {
    seller: { store_name: row.store_name, owner_name: row.owner_name, email: row.email, phone: row.seller_phone }
  })
});

// after a decision, keep only the last 4 digits of any pending account number
const SCRUB_SQL = `CASE WHEN changes ? 'account_number'
  THEN jsonb_set(changes, '{account_number}', to_jsonb('****' || RIGHT(changes->>'account_number', 4)))
  ELSE changes END`;

/* ---------------- validation (same rules as before) ---------------- */
const validateChanges = async (cur, body, sellerId) => {
  const has = (k) => Object.prototype.hasOwnProperty.call(body, k);
  const str = (k) => String(body[k] ?? '').trim();
  const updates = {};

  const text = (key, label, min, max) => {
    if (!has(key)) return;
    const v = str(key);
    if (v.length < min) throw bad(`${label} must be at least ${min} characters.`);
    if (v.length > max) throw bad(`${label} is too long (max ${max}).`);
    updates[key] = v;
  };

  text('owner_name', 'Owner name', 2, 255);
  text('store_name', 'Store name', 2, 255);
  text('pickup_address', 'Pickup address', 5, 500);
  text('city', 'City', 2, 100);
  text('state', 'State', 2, 100);
  text('account_holder', 'Account holder name', 2, 255);
  text('bank_name', 'Bank name', 2, 255);

  if (has('store_description')) {
    const v = str('store_description');
    if (v.length > 1000) throw bad('Store description is too long (max 1000).');
    updates.store_description = v || null;
  }
  if (has('phone')) {
    const v = str('phone').replace(/\D/g, '').slice(-10);
    if (v.length !== 10) throw bad('Enter a valid 10-digit phone number.');
    updates.phone = v;
  }
  if (has('pincode')) {
    const v = str('pincode').replace(/\D/g, '');
    if (v.length !== 6) throw bad('Enter a valid 6-digit pickup pincode.');
    updates.pincode = v;
  }
  if (has('gst_number')) {
    const v = str('gst_number').toUpperCase();
    if (v && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(v)) throw bad('Enter a valid 15-character GSTIN.');
    updates.gst_number = v || null;
  }
  if (has('pan_number')) {
    const v = str('pan_number').toUpperCase();
    if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(v)) throw bad('Enter a valid 10-character PAN (e.g. ABCDE1234F).');
    const dup = await pool.query('SELECT id FROM sellers WHERE UPPER(pan_number) = $1 AND id <> $2', [v, sellerId]);
    if (dup.rows.length > 0) throw bad('Another account already uses this PAN number.');
    updates.pan_number = v;
  }
  if (has('ifsc_code')) {
    const v = str('ifsc_code').toUpperCase();
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(v)) throw bad('Enter a valid 11-character IFSC code.');
    updates.ifsc_code = v;
  }
  if (has('account_number') && str('account_number') !== '') {
    const v = str('account_number');
    if (!/^\d{9,18}$/.test(v)) throw bad('Account number must be 9 to 18 digits.');
    updates.account_number = v;
  }
  return updates;
};

const sameValue = (key, before, after) => {
  const a = String(before ?? '');
  const b = String(after ?? '');
  return ['ifsc_code', 'pan_number', 'gst_number'].includes(key) ? a.toUpperCase() === b.toUpperCase() : a === b;
};

/* =========================== SELLER SIDE =========================== */

// PUT /api/seller/profile  -> creates (or replaces) the seller's pending request
export const submitProfileChange = async (req, res) => {
  try {
    const sellerId = req.user.id;
    const body = req.body || {};

    const found = await pool.query('SELECT * FROM sellers WHERE id = $1', [sellerId]);
    const cur = found.rows[0];
    if (!cur) throw bad('Seller profile not found.', 404);

    const updates = await validateChanges(cur, body, sellerId);

    // keep only what really differs from the live profile
    const changes = {};
    const previous = {};
    for (const key of Object.keys(updates)) {
      if (key === 'account_number') {
        changes.account_number = updates.account_number;
        previous.account_number = cur.account_number ? `****${String(cur.account_number).slice(-4)}` : '';
      } else if (!sameValue(key, cur[key], updates[key])) {
        changes[key] = updates[key];
        previous[key] = cur[key] ?? null;
      }
    }
    // a new GST certificate counts as a change; an already-pending one is kept if this edit does not replace it
    const pendingRow = await pool.query(
      `SELECT changes FROM seller_profile_requests WHERE seller_id = $1 AND status = 'pending'`,
      [sellerId]
    );
    const pendingDoc = pendingRow.rows[0]?.changes?.gst_document || null;
    if (req.file && !DOC_TYPES[req.file.mimetype]) throw bad('The GST certificate must be a PDF, JPG or PNG file.');
    if (Object.keys(changes).length === 0 && !req.file) throw bad('No changes to send.');
    if (!req.file && pendingDoc) { changes.gst_document = pendingDoc; previous.gst_document = cur.gst_document || null; }

    // bank details decide where money goes -> confirm the seller's password
    if (BANK_FIELDS.some((k) => k in changes)) {
      const pwd = String(body.current_password ?? '');
      if (!pwd) throw bad('Enter your current password to change bank details.');
      const ok = await bcrypt.compare(pwd, cur.password);
      if (!ok) throw bad('Current password is incorrect.', 403);
    }

    let uploadedUrl = null;
    if (req.file) {
      uploadedUrl = await uploadGstDoc(req.file, sellerId);
      changes.gst_document = uploadedUrl;
      previous.gst_document = cur.gst_document || null;
    }

    let saved;
    try {
      saved = await pool.query(
        `INSERT INTO seller_profile_requests (seller_id, changes, previous)
         VALUES ($1, $2::jsonb, $3::jsonb)
         ON CONFLICT (seller_id) WHERE status = 'pending'
         DO UPDATE SET changes = EXCLUDED.changes, previous = EXCLUDED.previous, created_at = NOW()
         RETURNING *`,
        [sellerId, JSON.stringify(changes), JSON.stringify(previous)]
      );
    } catch (dbErr) {
      if (uploadedUrl) await deleteGstDoc(uploadedUrl); // do not leave an orphan file behind
      throw dbErr;
    }
    // the replaced pending certificate is no longer needed
    if (uploadedUrl && pendingDoc && pendingDoc !== uploadedUrl) await deleteGstDoc(pendingDoc);

    return res.status(201).json({
      success: true,
      message: 'Sent to admin for approval. Your profile will update once it is approved.',
      request: present(saved.rows[0])
    });
  } catch (error) {
    return fail(res, error, 'Submit Profile Change Error');
  }
};

// GET /api/seller/profile/request -> the seller's latest request (any status)
export const getMyProfileRequest = async (req, res) => {
  try {
    const r = await pool.query(
      'SELECT * FROM seller_profile_requests WHERE seller_id = $1 ORDER BY created_at DESC, id DESC LIMIT 1',
      [req.user.id]
    );
    return res.json({ success: true, request: r.rows[0] ? present(r.rows[0]) : null });
  } catch (error) {
    return fail(res, error, 'Get My Profile Request Error');
  }
};

// DELETE /api/seller/profile/request -> withdraw the pending request
export const cancelMyProfileRequest = async (req, res) => {
  try {
    const r = await pool.query(
      `DELETE FROM seller_profile_requests WHERE seller_id = $1 AND status = 'pending' RETURNING id, changes`,
      [req.user.id]
    );
    if (r.rowCount === 0) throw bad('There is no pending request to cancel.', 404);
    await deleteGstDoc(r.rows[0].changes?.gst_document);
    return res.json({ success: true, message: 'Request cancelled.' });
  } catch (error) {
    return fail(res, error, 'Cancel Profile Request Error');
  }
};

/* ============================ ADMIN SIDE ============================ */

// GET /api/seller/profile-requests?status=pending|approved|rejected|all
export const listProfileRequests = async (req, res) => {
  try {
    const status = String(req.query.status || 'pending').toLowerCase();
    if (!['pending', 'approved', 'rejected', 'all'].includes(status)) throw bad('Invalid status filter.');
    const r = await pool.query(
      `SELECT q.*, s.store_name, s.owner_name, s.email, s.phone AS seller_phone
         FROM seller_profile_requests q
         JOIN sellers s ON s.id = q.seller_id
        WHERE ($1 = 'all' OR q.status = $1)
        ORDER BY q.created_at DESC, q.id DESC
        LIMIT 200`,
      [status]
    );
    return res.json({ success: true, requests: r.rows.map(present) });
  } catch (error) {
    return fail(res, error, 'List Profile Requests Error');
  }
};

// GET /api/seller/profile-requests/pending-count (sidebar badge)
export const getPendingProfileRequestCount = async (_req, res) => {
  try {
    const r = await pool.query(`SELECT COUNT(*)::int AS count FROM seller_profile_requests WHERE status = 'pending'`);
    return res.json({ success: true, count: r.rows[0].count });
  } catch (error) {
    return fail(res, error, 'Pending Profile Request Count Error');
  }
};

// POST /api/seller/profile-requests/:id/approve -> applies the changes to the seller
export const approveProfileRequest = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ success: false, message: 'Invalid request id.' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const q = await client.query('SELECT * FROM seller_profile_requests WHERE id = $1 FOR UPDATE', [id]);
    const row = q.rows[0];
    if (!row) throw bad('Request not found.', 404);
    if (row.status !== 'pending') throw bad(`This request was already ${row.status}.`, 409);

    const changes = row.changes || {};
    const keys = Object.keys(changes).filter((k) => EDITABLE.includes(k));
    if (keys.length === 0) throw bad('This request has nothing to apply.');

    // the PAN could have been taken by someone else since the request was sent
    if (changes.pan_number) {
      const dup = await client.query(
        'SELECT id FROM sellers WHERE UPPER(pan_number) = $1 AND id <> $2',
        [String(changes.pan_number).toUpperCase(), row.seller_id]
      );
      if (dup.rows.length > 0) throw bad('Another account now uses this PAN number. Reject this request.', 409);
    }

    const old = await client.query('SELECT gst_document FROM sellers WHERE id = $1', [row.seller_id]);
    const oldDoc = old.rows[0]?.gst_document || null;

    const sets = keys.map((k, i) => `${k} = $${i + 1}`).join(', ');
    const upd = await client.query(
      `UPDATE sellers SET ${sets} WHERE id = $${keys.length + 1} RETURNING id`,
      [...keys.map((k) => changes[k]), row.seller_id]
    );
    if (upd.rowCount === 0) throw bad('The seller account no longer exists.', 404);

    await client.query(
      `UPDATE seller_profile_requests
          SET status = 'approved', reviewed_by = $2, reviewed_at = NOW(), changes = ${SCRUB_SQL}
        WHERE id = $1`,
      [id, req.user?.id ?? null]
    );

    await client.query('COMMIT');

    if (changes.gst_document && oldDoc && oldDoc !== changes.gst_document) await deleteGstDoc(oldDoc);

    const pickupChanged = PICKUP_FIELDS.some((k) => k in changes);
    return res.json({
      success: true,
      message: pickupChanged
        ? 'Approved and applied. The pickup location changed - update this seller\'s Shypfy pickup alias.'
        : 'Approved and applied to the seller profile.',
      pickupChanged
    });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    return fail(res, error, 'Approve Profile Request Error');
  } finally {
    client.release();
  }
};

// POST /api/seller/profile-requests/:id/reject  { note }
export const rejectProfileRequest = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw bad('Invalid request id.');
    const note = String(req.body?.note ?? '').trim();
    if (note.length < 3) throw bad('Please give the seller a short reason (at least 3 characters).');
    if (note.length > 500) throw bad('The reason is too long (max 500 characters).');

    const r = await pool.query(
      `UPDATE seller_profile_requests
          SET status = 'rejected', admin_note = $2, reviewed_by = $3, reviewed_at = NOW(), changes = ${SCRUB_SQL}
        WHERE id = $1 AND status = 'pending'
        RETURNING id, changes`,
      [id, note, req.user?.id ?? null]
    );
    if (r.rowCount === 0) {
      const exists = await pool.query('SELECT status FROM seller_profile_requests WHERE id = $1', [id]);
      if (!exists.rows[0]) throw bad('Request not found.', 404);
      throw bad(`This request was already ${exists.rows[0].status}.`, 409);
    }
    await deleteGstDoc(r.rows[0].changes?.gst_document); // the rejected upload is not kept
    return res.json({ success: true, message: 'Request rejected. The seller can see your reason.' });
  } catch (error) {
    return fail(res, error, 'Reject Profile Request Error');
  }
};
