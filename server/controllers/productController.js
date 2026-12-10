import { PutObjectCommand } from '@aws-sdk/client-s3';
import { s3Client, BUCKET_NAME } from '../config/s3.js';
import { ProductModel } from '../models/productModel.js';
import { pool } from '../config/db.js';
import { isAdminUser } from '../middleware/roles.js';
import crypto from 'crypto';
import { loadCategoryIndex, decorateProduct, resolveCategoryKey } from '../services/categoryIndex.js';

const PLACEHOLDER_IMG = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500';

/* ---------------- helpers ---------------- */
const fail = (res, status, message) => res.status(status).json({ success: false, message });

const sellerIdOf = (user) => (user?.role === 'seller' ? String(user.sellerId || user.id) : null);

const toNum = (v) => {
  if (v === undefined || v === null || String(v).trim() === '') return null;
  const n = Number(String(v).replace(/[^\d.\-]/g, ''));
  return Number.isFinite(n) ? n : null;
};

const parseJsonArray = (v, fallback) => {
  if (v === undefined || v === null || v === '') return fallback;
  if (Array.isArray(v)) return v;
  try {
    const j = JSON.parse(v);
    return Array.isArray(j) ? j : fallback;
  } catch {
    return null; // invalid
  }
};

const uploadProductImages = async (files) => {
  const urls = [];
  for (const file of files) {
    const token = crypto.randomBytes(16).toString('hex');
    const key = `products/${token}-${file.originalname.replace(/\s+/g, '-')}`;
    await s3Client.send(
      new PutObjectCommand({ Bucket: BUCKET_NAME, Key: key, Body: file.buffer, ContentType: file.mimetype })
    );
    urls.push(`https://${BUCKET_NAME}.s3.amazonaws.com/${key}`);
  }
  return urls;
};

const filesOf = (req) =>
  req.files ? (Array.isArray(req.files) ? req.files : req.files['productImages'] || []) : [];

// Validates the editable fields. Returns { error } or { value }.
const validateFields = async (body, { requireAll, current = null } = {}) => {
  const v = {};
  const has = (k) => body[k] !== undefined;

  if (requireAll || has('name')) {
    v.name = String(body.name ?? '').trim();
    if (v.name.length < 2 || v.name.length > 150) return { error: 'Product name must be 2-150 characters.' };
  }
  if (requireAll || has('category')) {
    const wanted = String(body.category ?? '').trim().toLowerCase();
    if (!wanted) return { error: 'Please select a category.' };
    // products can only be added to a MAIN category (a sub category is picked separately)
    const { rows } = await pool.query('SELECT name FROM categories WHERE lower(name) = $1 AND parent_id IS NULL LIMIT 1', [wanted]);
    if (!rows.length) return { error: `Category "${body.category}" does not exist. Add it in Categories first.` };
    v.category = rows[0].name;
  }

  // Sub category is OPTIONAL. Empty = the product sits directly in the main category.
  const effectiveCategory = v.category ?? current?.category ?? null;
  if (has('subCategory')) {
    const wantedSub = String(body.subCategory ?? '').trim().toLowerCase();
    if (!wantedSub || wantedSub === 'null' || wantedSub === 'undefined') {
      v.subCategory = null;
    } else {
      if (!effectiveCategory) return { error: 'Pick a category before picking a sub category.' };
      const { rows } = await pool.query(
        `SELECT c.name FROM categories c JOIN categories m ON m.id = c.parent_id
          WHERE lower(m.name) = $1 AND m.parent_id IS NULL AND lower(c.name) = $2 LIMIT 1`,
        [String(effectiveCategory).toLowerCase(), wantedSub]
      );
      if (!rows.length) return { error: `Sub category "${body.subCategory}" does not exist under "${effectiveCategory}".` };
      v.subCategory = rows[0].name;
    }
  } else if (v.category !== undefined && current && String(current.category ?? '').toLowerCase() !== v.category.toLowerCase()) {
    // moved to another main category without choosing a sub category: the old sub belongs to the old main
    v.subCategory = null;
  }
  if (requireAll || has('description')) v.description = String(body.description ?? '').trim().slice(0, 5000);

  if (requireAll || has('originalPrice')) {
    v.originalPrice = toNum(body.originalPrice);
    if (v.originalPrice === null || v.originalPrice <= 0) return { error: 'Original price must be greater than 0.' };
  }
  if (requireAll || has('offerPrice')) {
    v.offerPrice = toNum(body.offerPrice);
    if (v.offerPrice === null || v.offerPrice <= 0) return { error: 'Offer price must be greater than 0.' };
  }
  if (v.originalPrice !== undefined && v.offerPrice !== undefined && v.offerPrice > v.originalPrice) {
    return { error: 'Offer price cannot be higher than the original price.' };
  }
  if (has('branchAdminPrice')) {
    const b = toNum(body.branchAdminPrice);
    if (b !== null && b < 0) return { error: 'Branch price cannot be negative.' };
    v.branchAdminPrice = b ?? 0;
  }
  if (requireAll || has('count')) {
    const c = toNum(body.count ?? 0);
    if (c === null || c < 0 || !Number.isInteger(c)) return { error: 'Stock must be a whole number, 0 or more.' };
    v.count = c;
  }
  if (has('isFeatured')) v.isFeatured = body.isFeatured === 'true' || body.isFeatured === true;

  // weight of ONE unit including packing, in grams (used for courier weight + shipping charges)
  if (has('weightGrams')) {
    if (body.weightGrams === '' || body.weightGrams === null) {
      v.weightGrams = null;
    } else {
      const w = toNum(body.weightGrams);
      if (w === null || !Number.isInteger(w) || w < 1 || w > 100000) {
        return { error: 'Weight (with packing) must be a whole number of grams between 1 and 100000.' };
      }
      v.weightGrams = w;
    }
  } else if (requireAll && process.env.PRODUCT_WEIGHT_REQUIRED === 'true') {
    return { error: 'Enter the product weight including packing.' };
  }

  // Packed size of ONE unit in cm (used for the courier package size + shipping charges)
  for (const [key, label] of [['lengthCm', 'Length'], ['widthCm', 'Width'], ['heightCm', 'Height']]) {
    if (has(key)) {
      if (body[key] === '' || body[key] === null) {
        v[key] = null;
      } else {
        const d = toNum(body[key]);
        if (d === null || d <= 0 || d > 500) return { error: `${label} must be between 0.1 and 500 cm.` };
        v[key] = Math.round(d * 10) / 10;
      }
    } else if (requireAll && process.env.PRODUCT_DIMENSIONS_REQUIRED === 'true') {
      return { error: 'Enter the product length, width and height (cm).' };
    }
  }

  // GST % that is already included in the selling price (0 to 100, up to 2 decimals)
  if (has('gstPercent')) {
    if (body.gstPercent === '' || body.gstPercent === null) {
      v.gstPercent = 0;
    } else {
      const g = toNum(body.gstPercent);
      if (g === null || g < 0 || g > 100) return { error: 'GST must be a percentage between 0 and 100.' };
      v.gstPercent = Math.round(g * 100) / 100;
    }
  }

  // HSN code: 4, 6 or 8 digits. Optional unless PRODUCT_HSN_REQUIRED=true
  if (has('hsnCode')) {
    const h = String(body.hsnCode ?? '').replace(/\s+/g, '');
    if (!h) {
      if (requireAll && process.env.PRODUCT_HSN_REQUIRED === 'true') return { error: 'Enter the HSN code.' };
      v.hsnCode = null;
    } else if (!/^\d{4}(\d{2}(\d{2})?)?$/.test(h)) {
      return { error: 'HSN code must be 4, 6 or 8 digits.' };
    } else {
      v.hsnCode = h;
    }
  } else if (requireAll && process.env.PRODUCT_HSN_REQUIRED === 'true') {
    return { error: 'Enter the HSN code.' };
  }

  if (has('sizes')) {
    const s = parseJsonArray(body.sizes, []);
    if (s === null) return { error: 'Variants could not be read.' };
    v.sizes = s.map((x) => String(x).trim()).filter(Boolean).slice(0, 200);
  }
  return { value: v };
};

// one place that shapes a product row for the API (+ the category keys used for navigation)
const shapeProduct = (index, item, extra = {}) => ({
  id: item.id,
  name: item.name,
  category: item.category,
  ...decorateProduct(index, item),
  sizes: item.sizes,
  description: item.description,
  originalPrice: item.original_price ?? item.originalPrice,
  offerPrice: item.offer_price ?? item.offerPrice,
  branchAdminPrice: item.branch_admin_price ?? item.branchAdminPrice,
  count: item.count,
  images: item.images,
  isFeatured: item.is_featured ?? item.isFeatured,
  sellerId: item.seller_id ?? item.sellerId,
  isApproved: item.is_approved ?? item.isApproved,
  weightGrams: item.weight_grams ?? item.weightGrams ?? null,
  lengthCm: item.length_cm ?? item.lengthCm ?? null,
  widthCm: item.width_cm ?? item.widthCm ?? null,
  heightCm: item.height_cm ?? item.heightCm ?? null,
  gstPercent: Number(item.gst_percent ?? item.gstPercent ?? 0),
  hsnCode: item.hsn_code ?? item.hsnCode ?? null,
  ...extra,
});

const sellerExtras = (item) => {
  const fullAddress = [item.pickup_address, item.city, item.state, item.pincode].filter(Boolean).join(', ');
  return {
    ownerName: item.owner_name || null,
    owner_name: item.owner_name || null,
    storeName: item.store_name || null,
    store_name: item.store_name || null,
    sellerEmail: item.seller_email || null,
    seller_email: item.seller_email || null,
    sellerPhone: item.seller_phone || null,
    seller_phone: item.seller_phone || null,
    pickupAddress: item.pickup_address || null,
    city: item.city || null,
    state: item.state || null,
    pincode: item.pincode || null,
    sellerAddress: fullAddress || null,
  };
};

/* ---------------- create ---------------- */
export const createProduct = async (req, res) => {
  try {
    const { error, value } = await validateFields(req.body || {}, { requireAll: true });
    if (error) return fail(res, 400, error);

    const files = filesOf(req);
    const uploaded = files.length ? await uploadProductImages(files) : [];
    const images = uploaded.length ? uploaded : [PLACEHOLDER_IMG];

    // admin -> store product (auto approved); seller -> waits for approval
    const assignedSellerId = sellerIdOf(req.user);

    const newProduct = await ProductModel.create({
      name: value.name,
      category: value.category,
      subCategory: value.subCategory ?? null,
      sizes: value.sizes || [],
      description: value.description,
      originalPrice: value.originalPrice,
      offerPrice: value.offerPrice,
      branchAdminPrice: value.branchAdminPrice ?? 0,
      count: value.count ?? 0,
      images,
      isFeatured: value.isFeatured || false,
      sellerId: assignedSellerId,
      weightGrams: value.weightGrams ?? null,
      lengthCm: value.lengthCm ?? null,
      widthCm: value.widthCm ?? null,
      heightCm: value.heightCm ?? null,
      gstPercent: value.gstPercent ?? 0,
      hsnCode: value.hsnCode ?? null,
    });

    return res.status(201).json({ success: true, message: 'Product added successfully', product: newProduct });
  } catch (error) {
    console.error('Error in createProduct Controller:', error);
    return fail(res, 500, 'Internal Server Error');
  }
};

// GET /api/products
//   ?sellerId=7                        only that seller's products
//   ?public=true                       only approved products
//   ?category=mens-fashion             a main category (name or URL key) - includes everything inside its sub categories
//   ?category=mens-fashion&subCategory=shirts      only that sub category
//   ?category=mens-fashion&directOnly=true         only products that sit directly in the main category (no sub category)
//   ?category=mens-fashion/shirts      same as the line above with the sub category (path form)
export const getAllProducts = async (req, res) => {
  try {
    const index = await loadCategoryIndex();
    const where = [];
    const params = [];

    if (req.query.sellerId) {
      params.push(String(req.query.sellerId));
      where.push(`p.seller_id::text = $${params.length}`);
    } else if (req.query.public === 'true') {
      where.push('p.is_approved = true');
    }

    if (req.query.category) {
      const { main, sub, subMissing } = resolveCategoryKey(index, req.query.category, req.query.subCategory);
      if (!main || subMissing) return res.json([]); // unknown category key -> nothing to show
      params.push(main.name.toLowerCase());
      where.push(`lower(p.category) = $${params.length}`);
      if (sub) {
        params.push(sub.name.toLowerCase());
        where.push(`lower(p.sub_category) = $${params.length}`);
      } else if (req.query.directOnly === 'true') {
        where.push(`COALESCE(p.sub_category, '') = ''`);
      }
    }

    const sql = `
      SELECT
        p.*,
        s.owner_name,
        s.store_name,
        s.email AS seller_email,
        s.phone AS seller_phone,
        s.pickup_address,
        s.city,
        s.state,
        s.pincode
      FROM products p
      LEFT JOIN sellers s ON p.seller_id::text = s.id::text
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY p.id DESC`;

    const { rows: products } = await pool.query(sql, params);
    res.json(products.map((item) => shapeProduct(index, item, sellerExtras(item))));
  } catch (err) {
    console.log(err);
    res.status(500).json({ message: 'Server Error' });
  }
};

export const getProductById = async (req, res) => {
  try {
    const { id } = req.params;

    const { rows } = await pool.query(
      `SELECT
         p.*,
         s.owner_name,
         s.store_name,
         s.email AS seller_email,
         s.phone AS seller_phone,
         s.pickup_address,
         s.city,
         s.state,
         s.pincode
       FROM products p
       LEFT JOIN sellers s ON p.seller_id::text = s.id::text
       WHERE p.id::text = $1::text`,
      [String(id)]
    );

    const item = rows[0];

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Product not found"
      });
    }

    const index = await loadCategoryIndex();
    const data = shapeProduct(index, item, sellerExtras(item));

    return res.status(200).json({
      success: true,
      product: data
    });
  } catch (err) {
    console.error("Error in getProductById Controller:", err);
    return res.status(500).json({
      success: false,
      message: "Server Error"
    });
  }
};

export const getFilteredProducts = async (req, res) => {
  try {
    let { 
      page = 1, 
      limit = 25, 
      category, 
      search, 
      maxPrice, 
      sortBy = 'featured', 
      sellerId,
      subCategory,
      directOnly
    } = req.query;

    page = parseInt(page, 10) || 1;
    limit = parseInt(limit, 10) || 25;
    const validLimits = [25, 50, 75, 100];
    if (!validLimits.includes(limit)) {
      limit = 25;
    }

    const index = await loadCategoryIndex();
    let rawProducts = [];

    try {
      if (sellerId) {
        rawProducts = await ProductModel.findAll(sellerId);
      } else {
        // CRITICAL FIX: Only fetch approved products for public user store catalogs
        rawProducts = await ProductModel.findApproved();
      }
    } catch (dbErr) {
      console.error("Database fetch error in getFilteredProducts:", dbErr);
      rawProducts = [];
    }

    if (!Array.isArray(rawProducts)) {
      rawProducts = [];
    }

    // category may be a name ("men's fashion"), a URL key ("mens-fashion") or a path ("mens-fashion/shirts")
    let categoryFilter = { all: true };
    if (category && category !== 'All') {
      const r = resolveCategoryKey(index, category, subCategory);
      categoryFilter = !r.main || r.subMissing ? { none: true } : { main: r.main, sub: r.sub };
    }

    let filtered = rawProducts.filter(item => {
      const targetPrice = Number(item.offer_price || item.offerPrice || item.original_price || item.originalPrice || 0);
      const itemCategory = item.category || '';
      const itemName = item.name || '';
      const itemDesc = item.description || '';

      const matchesSearch = search && search.trim() !== ''
        ? (itemName.toLowerCase().includes(search.toLowerCase().trim()) || 
           itemDesc.toLowerCase().includes(search.toLowerCase().trim()) || 
           itemCategory.toLowerCase().includes(search.toLowerCase().trim()))
        : true;

      const matchesCategory = categoryFilter.all
        ? true
        : categoryFilter.none
          ? false
          : itemCategory.trim().toLowerCase() === categoryFilter.main.name.toLowerCase() &&
            (categoryFilter.sub
              ? String(item.sub_category || '').trim().toLowerCase() === categoryFilter.sub.name.toLowerCase()
              : directOnly === 'true'
                ? !String(item.sub_category || '').trim()
                : true);

      const matchesPrice = maxPrice ? targetPrice <= Number(maxPrice) : true;

      return matchesSearch && matchesCategory && matchesPrice;
    });

    filtered.sort((a, b) => {
      const priceA = Number(a.offer_price || a.offerPrice || a.original_price || a.originalPrice || 0);
      const priceB = Number(b.offer_price || b.offerPrice || b.original_price || b.originalPrice || 0);

      if (sortBy === 'low-to-high') return priceA - priceB;
      if (sortBy === 'high-to-low') return priceB - priceA;
      return (b.id || 0) - (a.id || 0);
    });

    const totalCount = filtered.length;
    const totalPages = Math.ceil(totalCount / limit) || 1;
    const startIndex = (page - 1) * limit;
    const paginatedItems = filtered.slice(startIndex, startIndex + limit);

    const data = paginatedItems.map(item => shapeProduct(index, item));

    return res.status(200).json({
      success: true,
      totalProducts: totalCount,
      totalPages: totalPages,
      currentPage: page,
      pageSize: limit,
      products: data
    });

  } catch (error) {
    console.error('Fatal Error in getFilteredProducts Controller:', error);
    return res.status(500).json({ success: false, message: 'Internal Server Error', error: error.message });
  }
};


/* ---------------- update ---------------- */
// Body (multipart): any of name, category, description, originalPrice, offerPrice, branchAdminPrice,
// count, sizes (JSON), isFeatured, existingImages (JSON array of image URLs to KEEP) + productImages files (new).
// Final gallery = existingImages (kept, in order) followed by the new uploads.
// Without existingImages and without files the gallery is left untouched.
export const updateProduct = async (req, res) => {
  const { id } = req.params;
  try {
    const current = await ProductModel.findById(id);
    if (!current) return fail(res, 404, 'Product record not found inside database.');

    if (!isAdminUser(req.user) && String(current.seller_id ?? '') !== String(sellerIdOf(req.user) ?? '-')) {
      return fail(res, 403, 'You can only edit your own products.');
    }

    const { error, value } = await validateFields(req.body || {}, { requireAll: false, current });
    if (error) return fail(res, 400, error);

    // offer <= original must also hold against values that were not re-sent
    const finalOriginal = value.originalPrice ?? Number(current.original_price);
    const finalOffer = value.offerPrice ?? Number(current.offer_price);
    if (finalOffer > finalOriginal) return fail(res, 400, 'Offer price cannot be higher than the original price.');

    const files = filesOf(req);
    const keep = parseJsonArray(req.body?.existingImages, undefined);
    if (keep === null) return fail(res, 400, 'Image list could not be read.');

    let images; // undefined = leave as is
    if (keep !== undefined || files.length) {
      const owned = new Set(current.images || []);
      const kept = (keep || (current.images || [])).filter((u) => owned.has(u)); // only URLs this product already has
      images = [...kept, ...(files.length ? await uploadProductImages(files) : [])];
      if (!images.length) return fail(res, 400, 'A product needs at least one image.');
    }

    const updated = await ProductModel.update(id, {
      name: value.name ?? current.name,
      category: value.category ?? current.category,
      subCategory: value.subCategory, // undefined keeps, null clears
      sizes: value.sizes ?? current.sizes ?? [],
      description: value.description ?? current.description,
      originalPrice: finalOriginal,
      offerPrice: finalOffer,
      branchAdminPrice: value.branchAdminPrice,
      count: value.count ?? current.count,
      images,
      isFeatured: value.isFeatured,
      weightGrams: value.weightGrams, // undefined keeps, null clears
      lengthCm: value.lengthCm,       // undefined keeps, null clears
      widthCm: value.widthCm,
      heightCm: value.heightCm,
      gstPercent: value.gstPercent,   // undefined keeps
      hsnCode: value.hsnCode,         // undefined keeps, null clears
    });

    return res.status(200).json({ success: true, message: 'Product updated successfully', product: updated });
  } catch (error) {
    console.error('Error in updateProduct Controller:', error);
    return fail(res, 500, 'Server update execution failure.');
  }
};

/* ---------------- delete ---------------- */
export const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const current = await ProductModel.findById(id);
    if (!current) return fail(res, 404, 'Target inventory item record row missing');

    if (!isAdminUser(req.user) && String(current.seller_id ?? '') !== String(sellerIdOf(req.user) ?? '-')) {
      return fail(res, 403, 'You can only delete your own products.');
    }
    await ProductModel.delete(id);
    return res.status(200).json({ success: true, message: 'Product deleted completely' });
  } catch (error) {
    console.error('Error in deleteProduct Controller:', error);
    return fail(res, 500, 'Failed to drop item row');
  }
};

/* ---------------- approve (admin only) ---------------- */
export const approveProduct = async (req, res) => {
  try {
    if (!isAdminUser(req.user)) return fail(res, 403, 'Only an admin can approve products.');
    const updatedProduct = await ProductModel.updateApprovalStatus(req.params.id, true);
    if (!updatedProduct) return fail(res, 404, 'Product not found');
    return res.status(200).json({
      success: true,
      message: 'Product approved successfully and is now live for users!',
      product: updatedProduct,
    });
  } catch (error) {
    console.error('Error approving product:', error);
    return fail(res, 500, 'Internal Server Error');
  }
};

export const getApprovedProducts = async (req, res) => {
  try {
    const products = await ProductModel.findApproved();
    const index = await loadCategoryIndex();
    const data = products.map(item => shapeProduct(index, item));

    return res.status(200).json(data);
  } catch (err) {
    console.error("Error fetching approved products:", err);
    return res.status(500).json({ message: "Server Error" });
  }
};