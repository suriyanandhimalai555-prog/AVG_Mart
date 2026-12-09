import { toast } from 'react-hot-toast'
import { FALLBACK_IMG } from './catRoutes'

export const BASE = import.meta.env.VITE_APP_BASE_URL

export const getPrices = (p) => {
  const mrp = Number(p.originalPrice || p.original_price || 0)
  const price = Number(p.offerPrice || p.offer_price || mrp)
  const off = mrp > price ? mrp - price : 0
  return { mrp, price, off, percent: off ? Math.round((off / mrp) * 100) : 0 }
}

export const inStock = (p) => Number(p.count || 0) > 0
export const mainImage = (p) => p.images?.[0] || FALLBACK_IMG
export const rupee = (n) => `₹${Number(n).toLocaleString('en-IN')}`

// Navbar listens for this and refreshes the bag count immediately.
export const notifyCart = () => window.dispatchEvent(new Event('cart:updated'))

export async function quickAdd(product, navigate) {
  if (!inStock(product)) { toast.error('Out of stock!'); return false }
  const token = localStorage.getItem('token')
  if (!token) {
    toast.error('Please login to add items to cart!')
    setTimeout(() => navigate('/login'), 1000)
    return false
  }
  const { mrp, price } = getPrices(product)
  try {
    const res = await fetch(`${BASE}/api/auth/cart`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        product_id: product.id,
        name: product.name,
        category: product.category,
        originalPrice: mrp,
        offerPrice: price,
        price,
        image: mainImage(product),
      }),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      toast.error(err.message || 'Failed adding product to cart')
      return false
    }
    toast.success(`${product.name} added to cart!`)
    notifyCart()
    return true
  } catch (err) {
    console.error('Cart error:', err)
    toast.error('Network error. Could not add item.')
    return false
  }
}
