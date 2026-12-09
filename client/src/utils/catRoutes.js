// Helpers that turn categories into URLs and match them back to products.
export const slugify = (s = '') =>
  String(s).toLowerCase().replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

// normalise any name / slug / url piece so "Men's Fashion", "mens-fashion" and "mens fashion" all match
export const norm = (s = '') => {
  let v = String(s)
  try { v = decodeURIComponent(v) } catch { /* names like "50% off" are not URL encoded */ }
  return v.toLowerCase().replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()
}

export const catUrl = (main, sub) => {
  const m = main?.slug || slugify(main?.name || main || '')
  if (!sub) return `/products/${m}`
  return `/products/${m}/${sub?.slug || slugify(sub?.name || sub || '')}`
}

export const findMain = (tree, key) => tree.find((c) => norm(c.slug) === norm(key) || norm(c.name) === norm(key))
export const findSub = (main, key) => (main?.subCategories || []).find((c) => norm(c.slug) === norm(key) || norm(c.name) === norm(key))

export const productSub = (p) => p.subCategory ?? p.sub_category ?? ''
export const inMain = (p, main) => norm(p.category) === norm(main.name)
export const inSub = (p, sub) => norm(productSub(p)) === norm(sub.name)

export const FALLBACK_IMG = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500'
