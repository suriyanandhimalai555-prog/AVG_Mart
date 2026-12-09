import { useEffect, useState } from 'react'

const URL = `${import.meta.env.VITE_APP_BASE_URL}/api/categories/tree`
let cache = null
let inflight = null

// Main categories with their optional sub categories. Fetched once and shared by Navbar, Home and listing pages.
export default function useCategoryTree() {
  const [tree, setTree] = useState(cache || [])
  const [loading, setLoading] = useState(!cache)

  useEffect(() => {
    if (cache) return
    let alive = true
    inflight ||= fetch(URL).then((r) => (r.ok ? r.json() : [])).catch(() => [])
    inflight.then((data) => {
      cache = Array.isArray(data) ? data : []
      inflight = null
      if (alive) { setTree(cache); setLoading(false) }
    })
    return () => { alive = false }
  }, [])

  return { tree, loading }
}
