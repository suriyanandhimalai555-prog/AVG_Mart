// src/utils/sortCategories.js
// Best sellers first (the server sends sales_count = units bought), then categories with more products,
// then A-Z. Does not change the array it is given.
export const sortByPopularity = (list) =>
  [...(Array.isArray(list) ? list : [])].sort(
    (a, b) =>
      Number(b.sales_count || 0) - Number(a.sales_count || 0) ||
      Number(b.product_count || 0) - Number(a.product_count || 0) ||
      String(a.name).localeCompare(String(b.name))
  )
