// server/services/categoryPresets.js
// Standard Amazon / Flipkart style departments. "Import standard categories" inserts the
// ones that do not exist yet (matched by name), so it is safe to click more than once.
//
// attributes follow the format your product form already understands:
//   "Color: Black"            -> colour option (admin can upload a photo per colour)
//   "S","M","UK 8","10" ...   -> size option
//   "1kg","250ml" ...         -> pack-size option (tick on the product)
//   "Brand Name" ...          -> free-text spec the admin types on the product
const COLORS = ["Black", "White", "Blue", "Red", "Green", "Grey"].map((c) => `Color: ${c}`);
const NEUTRAL = ["Black", "Silver", "Grey", "White"].map((c) => `Color: ${c}`);
const CLOTH = ["S", "M", "L", "XL", "XXL"];
const SHOE = ["UK 6", "UK 7", "UK 8", "UK 9", "UK 10", "UK 11"];
const KG = ["100gram", "200gram", "250gram", "1/2 kg", "1kg"];
const ML = ["100ml", "200ml", "250ml", "1/2 litre", "1 litre"];

export const STANDARD_CATEGORIES = [
  { name: "mobiles & tablets", emoji: "📱", from: "#1e3a8a", to: "#3b82f6", attributes: ["Brand Name", "RAM and ROM", "Battery", "Water Resistant", ...COLORS] },
  { name: "laptops & computers", emoji: "💻", from: "#0f172a", to: "#475569", attributes: ["Brand Name", "RAM and ROM", "Battery", ...NEUTRAL] },
  { name: "electronics & accessories", emoji: "🎧", from: "#4c1d95", to: "#8b5cf6", attributes: ["Brand Name", "Battery", "Water Resistant", ...COLORS] },
  { name: "tv & home appliances", emoji: "📺", from: "#134e4a", to: "#14b8a6", attributes: ["Brand Name", "Warranty", ...NEUTRAL] },
  { name: "men's fashion", emoji: "👔", from: "#1e293b", to: "#64748b", attributes: [...CLOTH, ...COLORS, "Brand Name"] },
  { name: "women's fashion", emoji: "👗", from: "#9d174d", to: "#ec4899", attributes: [...CLOTH, ...COLORS, "Brand Name"] },
  { name: "kids' fashion", emoji: "🧒", from: "#b45309", to: "#f59e0b", attributes: ["2", "4", "6", "8", "10", "12", ...COLORS] },
  { name: "footwear", emoji: "👟", from: "#7c2d12", to: "#f97316", attributes: [...SHOE, ...COLORS, "Brand Name"] },
  { name: "watches & accessories", emoji: "⌚", from: "#312e81", to: "#6366f1", attributes: ["Brand Name", "Water Resistant", ...COLORS] },
  { name: "bags & luggage", emoji: "🎒", from: "#14532d", to: "#22c55e", attributes: ["Brand Name", "Material", ...COLORS] },
  { name: "home & kitchen", emoji: "🍳", from: "#9a3412", to: "#fb923c", attributes: ["Brand Name", "Material", ...COLORS] },
  { name: "furniture", emoji: "🛋️", from: "#44403c", to: "#a8a29e", attributes: ["Brand Name", "Material", ...COLORS] },
  { name: "grocery & staples", emoji: "🛒", from: "#166534", to: "#84cc16", attributes: [...KG, "Brand Name"] },
  { name: "fruits & vegetables", emoji: "🥦", from: "#15803d", to: "#4ade80", attributes: ["250gram", "1/2 kg", "1kg"] },
  { name: "beverages", emoji: "🥤", from: "#0e7490", to: "#22d3ee", attributes: [...ML, "Brand Name"] },
  { name: "snacks & packaged food", emoji: "🍪", from: "#a16207", to: "#facc15", attributes: ["100gram", "200gram", "250gram", "1/2 kg", "Brand Name"] },
  { name: "beauty & personal care", emoji: "💄", from: "#be185d", to: "#f472b6", attributes: ["100ml", "200ml", "250ml", "Brand Name"] },
  { name: "health & wellness", emoji: "💊", from: "#0f766e", to: "#2dd4bf", attributes: ["100gram", "200gram", "250gram", "Brand Name"] },
  { name: "baby products", emoji: "🍼", from: "#0369a1", to: "#7dd3fc", attributes: ["Brand Name", "100gram", "250gram", "1kg"] },
  { name: "toys & games", emoji: "🧸", from: "#a21caf", to: "#e879f9", attributes: ["Brand Name", ...COLORS] },
  { name: "sports & fitness", emoji: "🏏", from: "#065f46", to: "#34d399", attributes: [...CLOTH, "Brand Name", ...COLORS] },
  { name: "books & stationery", emoji: "📚", from: "#92400e", to: "#fbbf24", attributes: ["Author", "Language", "Brand Name"] },
  { name: "automotive", emoji: "🚗", from: "#1f2937", to: "#6b7280", attributes: ["Brand Name", "Warranty", ...COLORS] },
  { name: "pet supplies", emoji: "🐾", from: "#7e22ce", to: "#c084fc", attributes: ["Brand Name", "250gram", "1kg"] },
  { name: "jewellery", emoji: "💍", from: "#854d0e", to: "#eab308", attributes: ["Material", "Color: Gold", "Color: Silver", "Color: Rose Gold"] },
  { name: "tools & hardware", emoji: "🛠️", from: "#374151", to: "#9ca3af", attributes: ["Brand Name", "Warranty"] },
  { name: "garden & outdoors", emoji: "🌿", from: "#166534", to: "#86efac", attributes: ["Brand Name", ...COLORS] },
];

/** Neat placeholder picture (SVG data URI) so a category never has a broken image.
 *  The admin can replace it with a real photo any time. */
export const placeholderImage = ({ emoji = "🛍️", from = "#1e3a8a", to = "#3b82f6" } = {}) => {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>` +
    `<rect width="400" height="400" fill="url(#g)"/>` +
    `<text x="200" y="245" font-size="170" text-anchor="middle">${emoji}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};
