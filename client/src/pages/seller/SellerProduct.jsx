import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { Plus, Edit2, Trash2, Eye, CheckCircle2, Clock, Search, Star, Layers, Package } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { ConfirmDialog } from '../../components/Modal'
import ProductFormModal from '../admin/ProductFormModal'
import ProductViewModal from '../admin/ProductViewModal'
import { authHeaders } from '../../utils/variants'
import Pagination, { usePagination } from '../../components/Pagination'

const API_BASE_URL = `${import.meta.env.VITE_APP_BASE_URL}/api/products`
const API_CAT_URL = `${import.meta.env.VITE_APP_BASE_URL}/api/categories`
const FALLBACK_IMG = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500'

const readUser = () => {
  try { return JSON.parse(localStorage.getItem('user') || '{}') || {} } catch { return {} }
}

const Tab = ({ active, onClick, children }) => (
  <button
    onClick={onClick}
    className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${active ? 'bg-accent text-primary font-bold' : 'text-primary/60 hover:text-primary'}`}
  >
    {children}
  </button>
)

const SellerProduct = () => {
  const user = readUser()
  const myId = String(user?.sellerId ?? user?.id ?? user?._id ?? '')

  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)

  const [status, setStatus] = useState('all') // all | live | pending
  const [catFilter, setCatFilter] = useState('all')
  const [subFilter, setSubFilter] = useState('all')
  const [query, setQuery] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editProduct, setEditProduct] = useState(null)
  const [viewProduct, setViewProduct] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const loadProducts = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE_URL}?sellerId=${encodeURIComponent(myId)}`, { headers: authHeaders() })
      if (!res.ok) throw new Error('Failed to load your products.')
      const data = await res.json()
      const list = Array.isArray(data) ? data : data.products || []
      // belt and braces: only ever show this seller's own products
      setProducts(list.filter((p) => String(p.sellerId ?? p.seller_id ?? '') === myId))
    } catch (err) {
      console.error(err)
      toast.error(err.message || 'Network error while fetching products.')
    } finally {
      setLoading(false)
    }
  }, [myId])

  const loadCategories = useCallback(async () => {
    try {
      const res = await fetch(API_CAT_URL)
      const data = await res.json()
      setCategories(Array.isArray(data) ? data : data.categories || [])
    } catch (err) {
      console.error('Failed fetching categories:', err)
    }
  }, [])

  useEffect(() => { loadProducts(); loadCategories() }, [loadProducts, loadCategories])

  const openAdd = () => { setEditProduct(null); setFormOpen(true) }
  const openEdit = async (p) => {
    let full = p
    try {
      const res = await fetch(`${API_BASE_URL}/${p.id}`)
      if (res.ok) {
        const j = await res.json()
        const f = j.product || j.data || j
        if (f && typeof f === 'object') full = { ...p, ...f }
      }
    } catch { /* fall back to the list row */ }
    setViewProduct(null)
    setEditProduct(full)
    setFormOpen(true)
  }

  const confirmDelete = async () => {
    setDeleting(true)
    try {
      const res = await fetch(`${API_BASE_URL}/${toDelete.id}`, { method: 'DELETE', headers: authHeaders() })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || 'Could not delete product.')
      toast.success('Product deleted.')
      if (viewProduct?.id === toDelete.id) setViewProduct(null)
      setToDelete(null)
      loadProducts()
    } catch (err) {
      toast.error(err.message)
      setToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  const { counts, filtered } = useMemo(() => {
    const c = { live: 0, pending: 0 }
    products.forEach((p) => (Boolean(p.is_approved ?? p.isApproved) ? (c.live += 1) : (c.pending += 1)))
    const q = query.trim().toLowerCase()
    const list = products.filter((p) => {
      const live = Boolean(p.is_approved ?? p.isApproved)
      if (status === 'live' && !live) return false
      if (status === 'pending' && live) return false
      if (catFilter !== 'all' && String(p.category || '').toLowerCase() !== catFilter) return false
      const sub = String(p.subCategory ?? p.sub_category ?? '').toLowerCase()
      if (subFilter === '__direct' && sub) return false
      if (subFilter !== 'all' && subFilter !== '__direct' && sub !== subFilter) return false
      if (!q) return true
      return [p.name, p.category, String(p.id)].some((v) => String(v || '').toLowerCase().includes(q))
    })
    return { counts: c, filtered: list }
  }, [products, status, catFilter, subFilter, query])

  const pg = usePagination(filtered, { size: 9, resetOn: [status, catFilter, subFilter, query] })

  const mainCats = categories.filter((c) => c.parent_id === null || c.parent_id === undefined)
  const pickedMain = mainCats.find((c) => c.name.toLowerCase() === catFilter)
  const subOptions = pickedMain ? categories.filter((c) => String(c.parent_id) === String(pickedMain.id)) : []
  const catLabel = (p) => {
    const sub = p.subCategory ?? p.sub_category
    return sub ? `${p.category || 'Uncategorised'} › ${sub}` : (p.category || 'Uncategorised')
  }

  const Card = (p) => {
    const live = Boolean(p.is_approved ?? p.isApproved)
    const featured = Boolean(p.is_featured ?? p.isFeatured)
    const offer = Number(p.offer_price ?? p.offerPrice ?? 0)
    const orig = Number(p.original_price ?? p.originalPrice ?? 0)
    const stock = Number(p.count ?? 0)
    const off = orig > offer && orig > 0 ? Math.round(((orig - offer) / orig) * 100) : 0
    const gst = Number(p.gst_percent ?? p.gstPercent ?? 0)
    const hsn = p.hsn_code ?? p.hsnCode ?? ''
    const wg = Number(p.weight_grams ?? p.weightGrams)
    const dl = Number(p.length_cm ?? p.lengthCm), dw = Number(p.width_cm ?? p.widthCm), dh = Number(p.height_cm ?? p.heightCm)
    const sizeLabel = dl > 0 && dw > 0 && dh > 0 ? `${dl} × ${dw} × ${dh} cm` : null
    const weightLabel = Number.isFinite(wg) && wg >= 1 ? (wg >= 1000 ? `${+(wg / 1000).toFixed(3)} kg` : `${wg} g`) : null
    return (
      <div key={p.id} className="flex flex-col justify-between overflow-hidden rounded-2xl border border-primary-light bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-accent hover:shadow-lg hover:shadow-primary/5">
        <div>
          <div className="relative h-44 w-full overflow-hidden bg-cream">
            <img src={p.images?.[0] || FALLBACK_IMG} alt={p.name} className="h-full w-full object-cover" loading="lazy" />
            <span className={`absolute right-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold shadow ${live ? 'bg-emerald-600 text-white' : 'bg-amber-400/95 text-primary'}`}>
              {live ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
              {live ? 'Live' : 'Waiting for approval'}
            </span>
            {featured && <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-md border border-accent/50 bg-white/95 px-2 py-0.5 text-[10px] font-bold text-primary shadow-sm"><Star className="h-3 w-3 fill-accent text-primary" /> Featured</span>}
            {stock <= 0 && <span className="absolute bottom-3 right-3 rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white">Out of stock</span>}
          </div>
          <div className="space-y-2.5 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate rounded-md bg-accent/10 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-primary">{catLabel(p)}</span>
              <span className={`font-mono text-[11px] ${stock > 0 && stock <= 5 ? 'font-bold text-amber-700' : 'text-primary/60'}`}>Stock {stock}</span>
            </div>
            <div>
              <h4 className="line-clamp-1 text-sm font-bold text-primary">{p.name}</h4>
              <p className="mt-1 line-clamp-2 text-xs text-primary/60">{p.description || 'No description provided.'}</p>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-base font-extrabold text-primary">₹{offer.toLocaleString('en-IN')}</span>
              {orig > offer && <span className="font-mono text-xs text-primary/45 line-through">₹{orig.toLocaleString('en-IN')}</span>}
              {off > 0 && <span className="text-[11px] font-semibold text-emerald-700">{off}% off</span>}
              <span className="ml-auto font-mono text-[11px] text-primary/60">{weightLabel || 'No weight'}</span>
            </div>
            <p className="text-[11px] text-primary/60">Size: {sizeLabel || <span className="font-semibold text-amber-600">not set</span>}</p>
            <p className="text-[11px] text-primary/60"><span className="font-semibold text-primary/80">GST {gst}%</span> · {hsn ? `HSN ${hsn}` : <span className="font-semibold text-amber-600">HSN not set</span>}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 border-t border-primary-light bg-cream px-4 py-3">
          <button onClick={() => setViewProduct(p)} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-primary-light bg-primary-soft px-2.5 py-2 text-xs font-semibold text-primary hover:bg-primary-light cursor-pointer">
            <Eye className="h-3.5 w-3.5" /> View
          </button>
          <button onClick={() => openEdit(p)} className="rounded-xl border border-sky-200 bg-sky-50 p-2 text-sky-700 hover:bg-sky-400/20 cursor-pointer" aria-label="Edit"><Edit2 className="h-3.5 w-3.5" /></button>
          <button onClick={() => setToDelete(p)} className="rounded-xl border border-red-200 bg-red-50 p-2 text-red-600 hover:bg-red-50 cursor-pointer" aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 text-primary">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-[#123A7A] to-primary p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Catalog</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">My products</h1>
            <p className="mt-2 text-sm text-white/75">Add products, set price, stock and packed weight. New products go live after admin approval.</p>
          </div>
          <button onClick={openAdd} className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-accent px-5 py-3 text-sm font-extrabold text-primary shadow hover:bg-accent/90 cursor-pointer"><Plus className="h-4 w-4 stroke-[3]" /> Add product</button>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Total products', value: products.length, tone: 'bg-primary text-white', icon: <Package className="h-5 w-5" /> },
          { label: 'Live on store', value: counts.live, tone: 'bg-emerald-100 text-emerald-800', icon: <CheckCircle2 className="h-5 w-5" /> },
          { label: 'Pending approval', value: counts.pending, tone: 'bg-amber-100 text-amber-800', icon: <Clock className="h-5 w-5" /> },
          { label: 'Out of stock', value: products.filter((p) => Number(p.count ?? 0) <= 0).length, tone: 'bg-rose-100 text-rose-700', icon: <Layers className="h-5 w-5" /> },
        ].map((t) => (
          <div key={t.label} className="flex items-center gap-3 rounded-2xl border border-primary-light bg-white p-4 shadow-sm">
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${t.tone}`}>{t.icon}</span>
            <div><p className="text-2xl font-extrabold leading-none text-primary">{t.value}</p><p className="mt-1 text-[11px] font-medium text-primary/60">{t.label}</p></div>
          </div>
        ))}
      </div>

      {counts.pending > 0 && (
        <button onClick={() => setStatus('pending')} className="flex w-full items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-left text-xs font-semibold text-amber-700 hover:bg-amber-50 cursor-pointer">
          <Clock className="h-4 w-4" /> {counts.pending} product{counts.pending === 1 ? ' is' : 's are'} waiting for admin approval
        </button>
      )}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-xl border border-primary-light bg-white p-1">
            <Tab active={status === 'all'} onClick={() => setStatus('all')}>All ({products.length})</Tab>
            <Tab active={status === 'live'} onClick={() => setStatus('live')}>Live ({counts.live})</Tab>
            <Tab active={status === 'pending'} onClick={() => setStatus('pending')}>Pending ({counts.pending})</Tab>
          </div>
          <select value={catFilter} onChange={(e) => { setCatFilter(e.target.value); setSubFilter('all') }} className="rounded-xl border border-primary-light bg-white px-3 py-2.5 text-xs font-semibold capitalize text-primary focus:border-accent focus:outline-none cursor-pointer">
            <option value="all">All categories</option>
            {mainCats.map((c) => <option key={c.id || c.name} value={c.name.toLowerCase()}>{c.name}</option>)}
          </select>
          {pickedMain && subOptions.length > 0 && (
            <select value={subFilter} onChange={(e) => setSubFilter(e.target.value)} className="rounded-xl border border-primary-light bg-white px-3 py-2.5 text-xs font-semibold capitalize text-primary focus:border-accent focus:outline-none cursor-pointer">
              <option value="all">Everything in {pickedMain.name}</option>
              <option value="__direct">Directly in {pickedMain.name}</option>
              {subOptions.map((c) => <option key={c.id} value={c.name.toLowerCase()}>› {c.name}</option>)}
            </select>
          )}
        </div>
        <div className="relative w-full lg:w-80">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-primary/45" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your products..." className="w-full rounded-xl border border-primary-light bg-white py-2 pl-9 pr-3.5 text-xs text-primary placeholder:text-primary/45 focus:border-accent focus:outline-none" />
        </div>
      </div>

      {loading ? (
        <div className="animate-pulse py-20 text-center font-mono text-xs uppercase tracking-wider text-primary">Loading products...</div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-primary-light bg-white p-12 text-center">
          <Layers className="mb-3 h-10 w-10 text-primary/45" />
          <p className="text-sm font-semibold text-primary/60">{products.length === 0 ? 'You have not added any product yet' : 'No product matches these filters'}</p>
          {products.length === 0 && (
            <button onClick={openAdd} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-xs font-bold text-primary hover:bg-accent/90 cursor-pointer"><Plus className="h-4 w-4" /> Add your first product</button>
          )}
        </div>
      ) : (
        <>
          <p className="flex items-center gap-1.5 text-xs text-primary/60"><Package className="h-3.5 w-3.5" /> Showing {filtered.length} of {products.length}</p>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">{pg.items.map(Card)}</div>
          <Pagination pg={pg} sizes={[9, 18, 36]} label="products" />
        </>
      )}

      <ProductFormModal open={formOpen} onClose={() => setFormOpen(false)} product={editProduct} categories={categories} onSaved={() => { loadProducts(); loadCategories() }} />

      {viewProduct && (
        <ProductViewModal
          product={viewProduct}
          onClose={() => setViewProduct(null)}
          onEdit={openEdit}
          onDelete={(p) => setToDelete(p)}
        />
      )}

      <ConfirmDialog
        open={!!toDelete}
        danger
        busy={deleting}
        title="Delete this product?"
        message={toDelete ? `"${toDelete.name}" will be removed from the store. This cannot be undone.` : ''}
        confirmText="Delete"
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
    </div>
  )
}

export default SellerProduct
