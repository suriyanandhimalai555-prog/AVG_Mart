// src/utils/variants.js
// One place that decides how a category attribute behaves on the product form.
//
//   "Color: Black"        -> colour  (tick it, upload photos for that colour)
//   "S", "UK 8", "10"     -> size    (tick it)
//   "1kg", "250ml"        -> pack    (tick it)
//   "Brand Name", ...     -> spec    (admin types the value, saved as "Brand Name: Nike")
const SIZE_RE = /^(xxs|xs|s|m|l|xl|xxl|xxxl|free\s?size|one\s?size|uk\s?\d+(\.\d+)?|\d+)$/i
const PACK_RE = /^(\d+(\.\d+)?\s?(g|gm|gram|grams|kg|ml|l|ltr|litre|litres)|1\/2\s?(kg|litre|l))$/i

export const attrKind = (attr) => {
  const a = String(attr || '').trim()
  if (/^color:\s*/i.test(a)) return 'color'
  if (SIZE_RE.test(a)) return 'size'
  if (PACK_RE.test(a)) return 'pack'
  return 'spec'
}

export const colorName = (attr) => String(attr).replace(/^color:\s*/i, '').trim()

export const splitAttributes = (attrs = []) => {
  const out = { colors: [], sizes: [], packs: [], specs: [] }
  for (const a of attrs) {
    const k = attrKind(a)
    if (k === 'color') out.colors.push(colorName(a))
    else if (k === 'size') out.sizes.push(a)
    else if (k === 'pack') out.packs.push(a)
    else out.specs.push(a)
  }
  return out
}

// stored on the product:   "Color: Black__imgIdx:2" | "Brand Name: Nike" | "XL"
export const IMG_IDX = '__imgIdx:'
export const stripIdx = (s) => String(s).split(IMG_IDX)[0]

export const parseProductVariants = (sizes = []) => {
  const colors = {} // name -> original image index (or null)
  const options = []
  const specs = {}
  for (const raw of Array.isArray(sizes) ? sizes : []) {
    const [main, idx] = String(raw).split(IMG_IDX)
    if (/^color:\s*/i.test(main)) {
      colors[colorName(main)] = idx !== undefined && idx !== '' ? Number(idx) : null
    } else if (main.includes(': ')) {
      const i = main.indexOf(': ')
      specs[main.slice(0, i)] = main.slice(i + 2)
    } else {
      options.push(main)
    }
  }
  return { colors, options, specs }
}

export const authHeaders = (extra = {}) => {
  const token = localStorage.getItem('token')
  return token ? { Authorization: `Bearer ${token}`, ...extra } : { ...extra }
}
