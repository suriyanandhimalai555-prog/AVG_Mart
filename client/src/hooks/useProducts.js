import { useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import { BASE } from '../utils/product'

// All approved products from the public endpoint.
export default function useProducts() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    fetch(`${BASE}/api/products/public/approved`)
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.json() })
      .then((data) => { if (alive) setProducts(Array.isArray(data) ? data : []) })
      .catch((err) => { console.error('Failed fetching inventory:', err); toast.error('Failed to load products.') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  return { products, loading }
}
