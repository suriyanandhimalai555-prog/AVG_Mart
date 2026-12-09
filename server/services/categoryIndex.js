// server/services/categoryIndex.js
// Small helpers shared by the category and product controllers.
//   slugify()           "Men's Fashion" -> "mens-fashion"     (same rule as migration 006)
//   loadCategoryIndex() one query -> lookups from a category / sub category NAME to its URL key
//   decorateProduct()   adds categorySlug, subCategory, subCategorySlug and categoryPath to a product
import { pool } from '../config/db.js';

export const slugify = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'category';

const low = (v) => String(v ?? '').trim().toLowerCase();

export const loadCategoryIndex = async (db = pool) => {
  const { rows } = await db.query('SELECT id, name, slug, parent_id FROM categories');
  const mains = new Map(); // lower(main name)  -> { id, name, slug }
  const byId = new Map();
  rows.forEach((r) => byId.set(String(r.id), r));
  rows.filter((r) => r.parent_id === null || r.parent_id === undefined).forEach((r) => mains.set(low(r.name), r));
  const subs = new Map(); // "main name|sub name" -> { id, name, slug, parent }
  rows.filter((r) => r.parent_id !== null && r.parent_id !== undefined).forEach((r) => {
    const parent = byId.get(String(r.parent_id));
    if (parent) subs.set(`${low(parent.name)}|${low(r.name)}`, { ...r, parent });
  });
  return { rows, mains, subs, byId };
};

// resolves "mens-fashion" | "men's fashion" | "mens-fashion/shirts" (a main, or main/sub path)
export const resolveCategoryKey = (index, key, subKey) => {
  let mainKey = String(key ?? '').trim();
  let sKey = String(subKey ?? '').trim();
  if (mainKey.includes('/')) {
    const [m, s] = mainKey.split('/');
    mainKey = m;
    if (!sKey) sKey = s || '';
  }
  if (!mainKey) return { main: null, sub: null };
  const k = low(mainKey);
  const main = [...index.mains.values()].find((m) => low(m.name) === k || low(m.slug) === k) || null;
  if (!main || !sKey) return { main, sub: null };
  const sk = low(sKey);
  const sub = [...index.subs.values()].find((s) => String(s.parent.id) === String(main.id) && (low(s.name) === sk || low(s.slug) === sk)) || null;
  return { main, sub, subMissing: !sub };
};

export const decorateProduct = (index, p) => {
  const cat = p.category ?? null;
  const subName = p.sub_category ?? p.subCategory ?? null;
  const main = cat ? index.mains.get(low(cat)) : null;
  const sub = main && subName ? index.subs.get(`${low(main.name)}|${low(subName)}`) : null;
  return {
    subCategory: subName || null,
    categorySlug: main?.slug ?? null,
    subCategorySlug: sub?.slug ?? null,
    // the key to navigate with:  /category/mens-fashion   or   /category/mens-fashion/shirts
    categoryPath: main ? (sub ? `${main.slug}/${sub.slug}` : main.slug) : null,
  };
};