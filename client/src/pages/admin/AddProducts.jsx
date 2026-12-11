import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { Plus, Edit2, Trash2, Eye, CheckCircle2, Clock, Store, ShieldCheck, Search, Star, Phone, MapPin, Layers, Package, LayoutGrid, List, AlertTriangle, X, Scale, Download } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { ConfirmDialog } from '../../components/Modal'
import ProductFormModal from './ProductFormModal'
import ProductViewModal from './ProductViewModal'
import { authHeaders } from '../../utils/variants'
import Pagination, { usePagination } from '../../components/Pagination'

const API_BASE_URL = `${import.meta.env.VITE_APP_BASE_URL}/api/products`
const API_CAT_URL = `${import.meta.env.VITE_APP_BASE_URL}/api/categories`

const getSellerMeta = (product) => {
  const sellerObj = product.seller || product.sellerInfo || null
  const sellerId = product.sellerId ?? product.seller_id ?? sellerObj?.id ?? null

  const ownerName =
    product.ownerName ||
    product.owner_name ||
    sellerObj?.owner_name ||
    sellerObj?.ownerName ||
    null

  const storeName =
    product.storeName ||
    product.store_name ||
    sellerObj?.store_name ||
    sellerObj?.storeName ||
    null

  const sellerEmail =
    product.sellerEmail ||
    product.seller_email ||
    product.email ||
    sellerObj?.email ||
    null

  const sellerPhone =
    product.sellerPhone ||
    product.seller_phone ||
    product.phone ||
    sellerObj?.phone ||
    null

  const pickupLine =
    product.pickupAddress ||
    product.pickup_address ||
    product.address ||
    sellerObj?.pickup_address ||
    sellerObj?.address ||
    null

  const city = product.city || sellerObj?.city || null
  const state = product.state || sellerObj?.state || null
  const pincode = product.pincode || sellerObj?.pincode || null

  const sellerAddress =
    product.sellerAddress ||
    [pickupLine, city, state, pincode].filter(Boolean).join(', ') ||
    null

  const isSellerProduct = Boolean(
    sellerId || ownerName || storeName || sellerEmail || sellerPhone || sellerAddress
  )

  return {
    isSellerProduct,
    sellerId,
    sellerName: isSellerProduct
      ? ownerName || storeName || `Seller #${sellerId}`
      : 'AVG MART Admin',
    ownerName,
    storeName,
    sellerEmail,
    sellerPhone,
    sellerAddress
  }
}

const FALLBACK_IMG = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500'

const Seg = ({ value, onChange, options }) => (
  <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-primary-soft p-1">
    {options.map((o) => (
      <button
        key={o.value}
        onClick={() => onChange(o.value)}
        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${value === o.value ? 'bg-white text-primary shadow-sm ring-1 ring-primary-light' : 'text-primary/60 hover:text-primary'}`}
      >
        {o.label}{o.count !== undefined && <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] ${value === o.value ? 'bg-accent/30 text-primary' : 'bg-primary-light text-primary/70'}`}>{o.count}</span>}
      </button>
    ))}
  </div>
)

const weightText = (p) => {
  const g = Number(p.weight_grams ?? p.weightGrams)
  return Number.isFinite(g) && g >= 1 ? (g >= 1000 ? `${+(g / 1000).toFixed(2)} kg` : `${g} g`) : null
}

const sizeText = (p) => {
  const l = Number(p.length_cm ?? p.lengthCm)
  const w = Number(p.width_cm ?? p.widthCm)
  const h = Number(p.height_cm ?? p.heightCm)
  return l > 0 && w > 0 && h > 0 ? `${l} × ${w} × ${h} cm` : null
}

const AddProducts = () => {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)

  const [source, setSource] = useState('all') // all | admin | seller
  const [status, setStatus] = useState('all') // all | live | pending
  const [catFilter, setCatFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [view, setView] = useState(() => { try { return localStorage.getItem('avg_product_view') || 'grid' } catch { return 'grid' } })
  const changeView = (v) => { setView(v); try { localStorage.setItem('avg_product_view', v) } catch { /* ignore */ } }

  const [formOpen, setFormOpen] = useState(false)
  const [editProduct, setEditProduct] = useState(null)
  const [viewProduct, setViewProduct] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [exporting, setExporting] = useState(false)

  const loadProducts = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(API_BASE_URL, { headers: authHeaders() })
      if (!res.ok) throw new Error('Failed to load products.')
      const data = await res.json()
      setProducts(Array.isArray(data) ? data : data.products || [])
    } catch (err) {
      console.error(err)
      toast.error(err.message || 'Network error while fetching products.')
    } finally {
      setLoading(false)
    }
  }, [])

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
    // the list row may be trimmed; load the full record so nothing is lost on save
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

  const approve = async (id) => {
    const t = toast.loading('Approving...')
    try {
      const res = await fetch(`${API_BASE_URL}/${id}/approve`, { method: 'PUT', headers: authHeaders() })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || 'Failed to approve product.')
      toast.success('Product approved and live.', { id: t })
      setViewProduct((v) => (v && v.id === id ? { ...v, is_approved: true, isApproved: true } : v))
      loadProducts()
    } catch (err) {
      toast.error(err.message, { id: t })
    }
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
    const c = { admin: 0, seller: 0, pending: 0, live: 0 }
    products.forEach((p) => {
      getSellerMeta(p).isSellerProduct ? (c.seller += 1) : (c.admin += 1)
      Boolean(p.is_approved ?? p.isApproved) ? (c.live += 1) : (c.pending += 1)
    })
    const q = query.trim().toLowerCase()
    const list = products.filter((p) => {
      const m = getSellerMeta(p)
      const live = Boolean(p.is_approved ?? p.isApproved)
      if (source === 'seller' && !m.isSellerProduct) return false
      if (source === 'admin' && m.isSellerProduct) return false
      if (status === 'live' && !live) return false
      if (status === 'pending' && live) return false
      if (catFilter !== 'all' && String(p.category || '').toLowerCase() !== catFilter) return false
      if (!q) return true
      return [p.name, p.category, m.sellerName, m.storeName, m.sellerEmail, m.sellerPhone, m.sellerAddress, String(p.id)]
        .some((v) => String(v || '').toLowerCase().includes(q))
    })
    return { counts: c, filtered: list }
  }, [products, source, status, catFilter, query])

  const pg = usePagination(filtered, { size: 12, resetOn: [source, status, catFilter, query, view] })

  const info = (p) => {
    const m = getSellerMeta(p)
    const live = Boolean(p.is_approved ?? p.isApproved)
    const offer = Number(p.offer_price ?? p.offerPrice ?? 0)
    const orig = Number(p.original_price ?? p.originalPrice ?? 0)
    return {
      m, live,
      featured: Boolean(p.is_featured ?? p.isFeatured),
      offer, orig,
      stock: Number(p.count ?? 0),
      off: orig > offer && orig > 0 ? Math.round(((orig - offer) / orig) * 100) : 0,
      weight: weightText(p),
      size: sizeText(p),
      gst: Number(p.gst_percent ?? p.gstPercent ?? 0),
      hsn: p.hsn_code ?? p.hsnCode ?? ''
    }
  }

  const StockPill = ({ stock }) => (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${stock <= 0 ? 'bg-red-100 text-red-700' : stock <= 5 ? 'bg-amber-100 text-amber-800' : 'bg-primary-soft text-primary/80'}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${stock <= 0 ? 'bg-red-500' : stock <= 5 ? 'bg-amber-500' : 'bg-emerald-500'}`} />
      {stock <= 0 ? 'Out of stock' : stock <= 5 ? `Only ${stock} left` : `${stock} in stock`}
    </span>
  )

  const Actions = ({ p, live }) => (
    <div className="flex items-center gap-1.5">
      <button onClick={() => setViewProduct(p)} title="View" className="rounded-lg border border-primary-light bg-white p-2 text-primary/70 hover:border-primary/20 hover:bg-cream cursor-pointer"><Eye className="h-4 w-4" /></button>
      {!live && <button onClick={() => approve(p.id)} className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-2 text-xs font-bold text-primary hover:bg-amber-300 cursor-pointer"><CheckCircle2 className="h-3.5 w-3.5" /> Approve</button>}
      <button onClick={() => openEdit(p)} title="Edit" className="rounded-lg border border-sky-200 bg-sky-50 p-2 text-sky-700 hover:bg-sky-100 cursor-pointer"><Edit2 className="h-4 w-4" /></button>
      <button onClick={() => setToDelete(p)} title="Delete" className="rounded-lg border border-red-200 bg-red-50 p-2 text-red-600 hover:bg-red-100 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
    </div>
  )

  const GridCard = (p) => {
    const { m, live, featured, offer, orig, stock, off, weight, size, gst, hsn } = info(p)
    return (
      <article key={p.id} className="group flex flex-col overflow-hidden rounded-3xl border border-primary-light bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/10">
        <div className="relative aspect-[4/3] overflow-hidden bg-primary-soft">
          <img src={p.images?.[0] || FALLBACK_IMG} alt={p.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
          <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3">
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold shadow-sm ${m.isSellerProduct ? 'bg-sky-500 text-white' : 'bg-primary text-white'}`}>
              {m.isSellerProduct ? <Store className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}{m.isSellerProduct ? 'Seller' : 'Admin'}
            </span>
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold shadow-sm ${live ? 'bg-emerald-500 text-white' : 'bg-amber-400 text-primary'}`}>
              {live ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}{live ? 'Live' : 'Pending'}
            </span>
          </div>
          {off > 0 && <span className="absolute bottom-3 left-3 rounded-lg bg-rose-500 px-2 py-1 text-[11px] font-extrabold text-white shadow">{off}% OFF</span>}
          {featured && <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-lg bg-white/95 px-2 py-1 text-[10px] font-bold text-primary shadow"><Star className="h-3 w-3 fill-accent text-primary" /> Featured</span>}
        </div>

        <div className="flex flex-1 flex-col gap-3 p-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">{p.category || 'Uncategorised'}</p>
            <h3 className="mt-0.5 line-clamp-1 text-base font-extrabold text-primary">{p.name}</h3>
            <p className="mt-1 line-clamp-2 min-h-[2rem] text-xs leading-relaxed text-primary/60">{p.description || 'No description provided.'}</p>
          </div>

          <div className="flex items-end justify-between gap-2">
            <div>
              <span className="text-xl font-extrabold text-primary">₹{offer.toLocaleString('en-IN')}</span>
              {orig > offer && <span className="ml-2 text-xs text-primary/45 line-through">₹{orig.toLocaleString('en-IN')}</span>}
            </div>
            <StockPill stock={stock} />
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-primary/60">
            <span className="inline-flex items-center gap-1.5"><Scale className="h-3.5 w-3.5" />{weight ? `${weight} packed` : <span className="font-semibold text-amber-600">Weight not set</span>}</span>
            <span className="inline-flex items-center gap-1.5"><Package className="h-3.5 w-3.5" />{size || <span className="font-semibold text-amber-600">Size not set</span>}</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-primary/60">
            <span className="font-semibold text-primary/80">GST {gst}%</span>
            {hsn ? <span>HSN {hsn}</span> : <span className="font-semibold text-amber-600">HSN not set</span>}
          </div>

          {m.isSellerProduct && (
            <div className="rounded-xl bg-cream px-3 py-2 text-[11px] text-primary/70">
              <p className="flex items-center justify-between gap-2"><b className="truncate text-primary">{m.storeName || m.sellerName}</b><span className="font-mono text-primary/45">#{m.sellerId}</span></p>
              {m.sellerPhone && <p className="mt-0.5 flex items-center gap-1.5"><Phone className="h-3 w-3 text-emerald-600" />{m.sellerPhone}</p>}
              <p className="mt-0.5 flex items-start gap-1.5"><MapPin className="mt-0.5 h-3 w-3 shrink-0 text-sky-600" /><span className="line-clamp-1">{m.sellerAddress || 'Address not provided'}</span></p>
            </div>
          )}

          <div className="mt-auto flex justify-end border-t border-primary-soft pt-3"><Actions p={p} live={live} /></div>
        </div>
      </article>
    )
  }

  const ListTable = () => (
    <div className="overflow-hidden rounded-2xl border border-primary-light bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse text-left text-sm">
          <thead>
            <tr className="bg-cream text-[11px] font-bold uppercase tracking-wider text-primary/60">
              <th className="px-4 py-3">Product</th><th className="px-4 py-3">Added by</th><th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Stock</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-primary-soft">
            {pg.items.map((p) => {
              const { m, live, offer, orig, stock, off } = info(p)
              return (
                <tr key={p.id} className="transition hover:bg-cream/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img src={p.images?.[0] || FALLBACK_IMG} alt="" className="h-12 w-12 shrink-0 rounded-xl border border-primary-light object-cover" />
                      <div className="min-w-0"><p className="line-clamp-1 font-bold text-primary">{p.name}</p><p className="text-[11px] font-semibold capitalize text-primary">{p.category}</p></div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-primary/70">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${m.isSellerProduct ? 'bg-sky-100 text-sky-700' : 'bg-primary text-white'}`}>{m.isSellerProduct ? 'Seller' : 'Admin'}</span>
                    {m.isSellerProduct && <p className="mt-1 line-clamp-1 font-semibold text-primary">{m.storeName || m.sellerName}</p>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3"><b className="text-primary">₹{offer.toLocaleString('en-IN')}</b>{orig > offer && <span className="ml-1.5 text-xs text-primary/45 line-through">₹{orig.toLocaleString('en-IN')}</span>}{off > 0 && <span className="ml-1.5 text-[11px] font-bold text-rose-600">{off}%</span>}</td>
                  <td className="px-4 py-3"><StockPill stock={stock} /></td>
                  <td className="px-4 py-3"><span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${live ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{live ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}{live ? 'Live' : 'Pending'}</span></td>
                  <td className="px-4 py-3"><div className="flex justify-end"><Actions p={p} live={live} /></div></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )

  const pendingList = products.filter((p) => !Boolean(p.is_approved ?? p.isApproved)).slice(0, 4)
  const hasFilters = source !== 'all' || status !== 'all' || catFilter !== 'all' || query
  const outOfStock = products.filter((p) => Number(p.count ?? 0) <= 0).length

  const exportExcel = async () => {
    const list = hasFilters ? filtered : products
    if (!list.length) return toast.error('No products to export.')

    setExporting(true)
    try {
      const XLSX = await import('xlsx') // loads only when you click export

      const rows = list.map((p) => {
        const m = getSellerMeta(p)
        const offer = Number(p.offer_price ?? p.offerPrice ?? 0)
        const orig = Number(p.original_price ?? p.originalPrice ?? 0)
        const grams = Number(p.weight_grams ?? p.weightGrams)
        const gst = Number(p.gst_percent ?? p.gstPercent ?? 0)
        return {
          'Product ID': p.id,
          'Product Name': p.name || '',
          'Category': p.category || '',
          'Description': p.description || '',
          'MRP (₹)': orig,
          'Offer Price (₹)': offer,
          'GST %': gst,
          'GST Included (₹)': Math.round((offer - offer / (1 + gst / 100)) * 100) / 100,
          'HSN Code': p.hsn_code ?? p.hsnCode ?? '',
          'Discount %': orig > offer && orig > 0 ? Math.round(((orig - offer) / orig) * 100) : 0,
          'Stock': Number(p.count ?? 0),
          'Weight (g)': Number.isFinite(grams) ? grams : '',
          'Length (cm)': p.length_cm ?? p.lengthCm ?? '',
          'Width (cm)': p.width_cm ?? p.widthCm ?? '',
          'Height (cm)': p.height_cm ?? p.heightCm ?? '',
          'Unit': p.unit || '',
          'Status': (p.is_approved ?? p.isApproved) ? 'Live' : 'Pending',
          'Featured': (p.is_featured ?? p.isFeatured) ? 'Yes' : 'No',
          'Added By': m.isSellerProduct ? 'Seller' : 'Admin',
          'Store Name': m.storeName || '',
          'Seller Name': m.isSellerProduct ? m.sellerName : '',
          'Seller ID': m.sellerId ?? '',
          'Seller Phone': m.sellerPhone || '',
          'Seller Email': m.sellerEmail || '',
          'Seller Address': m.sellerAddress || '',
          'Image URL': p.images?.[0] || ''
        }
      })

      const ws = XLSX.utils.json_to_sheet(rows)
      ws['!cols'] = [
        { wch: 11 }, { wch: 32 }, { wch: 16 }, { wch: 45 }, { wch: 10 }, { wch: 14 },
        { wch: 8 }, { wch: 16 }, { wch: 12 },
        { wch: 11 }, { wch: 8 }, { wch: 11 }, { wch: 11 }, { wch: 10 }, { wch: 11 }, { wch: 10 }, { wch: 10 }, { wch: 9 },
        { wch: 10 }, { wch: 22 }, { wch: 20 }, { wch: 9 }, { wch: 15 }, { wch: 26 },
        { wch: 40 }, { wch: 50 }
      ]
      ws['!autofilter'] = { ref: ws['!ref'] } // filter arrows on the header row

      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Products')
      const date = new Date().toISOString().slice(0, 10)
      XLSX.writeFile(wb, `AVG-MART-products-${date}.xlsx`)
      toast.success(`Exported ${rows.length} products.`)
    } catch (err) {
      console.error(err)
      toast.error('Could not create the Excel file.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="min-h-screen space-y-6 text-primary">
      {/* hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-[#123A7A] to-primary p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-accent/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-emerald-400/10 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Catalog</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Products</h1>
            <p className="mt-2 text-sm leading-relaxed text-white/75">Add new products, approve what sellers submit, and keep price, stock and weight up to date.</p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button onClick={openAdd} className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-extrabold text-primary shadow-lg shadow-accent/20 hover:bg-accent/90 cursor-pointer">
                <Plus className="h-4 w-4 stroke-[3]" /> Add product
              </button>
              <button
                onClick={exportExcel}
                disabled={exporting || loading || products.length === 0}
                className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-5 py-3 text-sm font-bold text-white ring-1 ring-white/20 backdrop-blur hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                <Download className={`h-4 w-4 ${exporting ? 'animate-bounce' : ''}`} />
                {exporting ? 'Preparing...' : hasFilters ? `Export filtered (${filtered.length})` : 'Export Excel'}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:w-[460px] lg:grid-cols-2">
            {[
              ['Total', products.length, 'text-white'],
              ['Live', counts.live, 'text-emerald-300'],
              ['Pending', counts.pending, 'text-amber-300'],
              ['Out of stock', outOfStock, 'text-rose-300']
            ].map(([label, value, tone]) => (
              <div key={label} className="rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/10 backdrop-blur">
                <p className={`text-3xl font-extrabold leading-none ${tone}`}>{value}</p>
                <p className="mt-1.5 text-xs font-medium text-white/75">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* approval queue */}
      {pendingList.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-extrabold text-amber-900"><AlertTriangle className="h-4 w-4" /> {counts.pending} product{counts.pending === 1 ? '' : 's'} waiting for your approval</p>
            <button onClick={() => { setStatus('pending'); setSource('all') }} className="text-xs font-bold text-amber-800 underline-offset-2 hover:underline cursor-pointer">See all</button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {pendingList.map((p) => (
              <div key={p.id} className="flex items-center gap-3 rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-amber-100">
                <img src={p.images?.[0] || FALLBACK_IMG} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
                <div className="min-w-0 flex-1"><p className="line-clamp-1 text-xs font-bold text-primary">{p.name}</p><p className="line-clamp-1 text-[11px] text-primary/60">{getSellerMeta(p).storeName || getSellerMeta(p).sellerName}</p></div>
                <button onClick={() => approve(p.id)} className="shrink-0 rounded-lg bg-amber-400 px-2.5 py-1.5 text-[11px] font-extrabold text-primary hover:bg-amber-300 cursor-pointer">Approve</button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* toolbar */}
      <section className="space-y-3 rounded-2xl border border-primary-light bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-primary/45" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by product, category, seller or phone..." className="w-full rounded-xl border border-primary-light bg-cream py-2.5 pl-10 pr-9 text-sm text-primary placeholder:text-primary/45 focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent/30" />
            {query && <button onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-primary/45 hover:text-primary/80 cursor-pointer" aria-label="Clear search"><X className="h-4 w-4" /></button>}
          </div>
          <div className="inline-flex rounded-xl bg-primary-soft p-1">
            <button onClick={() => changeView('grid')} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${view === 'grid' ? 'bg-white text-primary shadow-sm ring-1 ring-primary-light' : 'text-primary/60'}`}><LayoutGrid className="h-3.5 w-3.5" /> Cards</button>
            <button onClick={() => changeView('list')} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${view === 'list' ? 'bg-white text-primary shadow-sm ring-1 ring-primary-light' : 'text-primary/60'}`}><List className="h-3.5 w-3.5" /> List</button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Seg value={source} onChange={setSource} options={[{ value: 'all', label: 'All', count: products.length }, { value: 'admin', label: 'Admin', count: counts.admin }, { value: 'seller', label: 'Seller', count: counts.seller }]} />
          <Seg value={status} onChange={setStatus} options={[{ value: 'all', label: 'Any status' }, { value: 'live', label: 'Live', count: counts.live }, { value: 'pending', label: 'Pending', count: counts.pending }]} />
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="rounded-xl border border-primary-light bg-white px-3 py-2 text-xs font-semibold capitalize text-primary/80 focus:border-accent focus:outline-none cursor-pointer">
            <option value="all">All categories</option>
            {categories.map((c) => <option key={c.id || c.name} value={c.name.toLowerCase()}>{c.name}</option>)}
          </select>
          {hasFilters && <button onClick={() => { setSource('all'); setStatus('all'); setCatFilter('all'); setQuery('') }} className="ml-auto text-xs font-bold text-primary hover:underline cursor-pointer">Clear filters</button>}
        </div>
      </section>

      {/* results */}
      {loading ? (
        <div className="animate-pulse rounded-2xl border border-primary-light bg-white py-24 text-center text-sm font-semibold text-primary">Loading products...</div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border-2 border-dashed border-primary/20 bg-white p-14 text-center">
          <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/10 text-primary"><Layers className="h-8 w-8" /></span>
          <p className="text-lg font-extrabold text-primary">{products.length === 0 ? 'No products yet' : 'Nothing matches these filters'}</p>
          <p className="mt-1 max-w-sm text-sm text-primary/60">{products.length === 0 ? 'Add your first product to start selling.' : 'Try a different search or clear the filters.'}</p>
          {products.length === 0
            ? <button onClick={openAdd} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-extrabold text-primary hover:bg-accent/90 cursor-pointer"><Plus className="h-4 w-4" /> Add product</button>
            : <button onClick={() => { setSource('all'); setStatus('all'); setCatFilter('all'); setQuery('') }} className="mt-5 rounded-xl border border-primary/20 px-5 py-2.5 text-sm font-bold text-primary/80 hover:bg-cream cursor-pointer">Clear filters</button>}
        </div>
      ) : (
        <>
          <p className="text-xs font-semibold text-primary/60">Showing {filtered.length} of {products.length} products</p>
          {view === 'grid'
            ? <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{pg.items.map(GridCard)}</div>
            : <ListTable />}
          <Pagination pg={pg} sizes={[12, 24, 48]} label="products" />
        </>
      )}

      <ProductFormModal open={formOpen} onClose={() => setFormOpen(false)} product={editProduct} categories={categories} onSaved={() => { loadProducts(); loadCategories() }} />

      {viewProduct && (
        <ProductViewModal product={viewProduct} meta={getSellerMeta(viewProduct)} onClose={() => setViewProduct(null)} onApprove={approve} onEdit={openEdit} onDelete={(p) => setToDelete(p)} />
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

export default AddProducts
