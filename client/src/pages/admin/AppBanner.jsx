import React, { useState, useEffect, useMemo } from 'react'
import { Plus, Trash2, Image as ImageIcon, Layers, Upload, X, ShoppingBag, Search } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { ConfirmDialog } from '../../components/Modal'
import Pagination, { usePagination } from '../../components/Pagination'

const API_BANNER_URL = `${import.meta.env.VITE_APP_BASE_URL}/api/banners`
const API_PRODUCTS_URL = `${import.meta.env.VITE_APP_BASE_URL}/api/products`
const field = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-lime-500 focus:outline-none focus:ring-2 focus:ring-lime-200'

const AppBanner = () => {
  const [banners, setBanners] = useState([])
  const [products, setProducts] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [title, setTitle] = useState('')
  const [selectedProductId, setSelectedProductId] = useState('')
  const [productSearch, setProductSearch] = useState('')
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [delId, setDelId] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => { fetchBanners(); fetchProducts() }, [])

  const fetchBanners = async () => {
    setIsLoading(true)
    try {
      const response = await fetch(API_BANNER_URL)
      const data = await response.json()
      if (response.ok && data.success) setBanners(data.banners)
      else toast.error(data.message || 'Failed to fetch active banners.')
    } catch (err) {
      console.error('Network error:', err)
      toast.error('Network error. Could not connect to banner server.')
    } finally {
      setIsLoading(false)
    }
  }
  const fetchProducts = async () => {
    try {
      const response = await fetch(API_PRODUCTS_URL)
      if (response.ok) setProducts(await response.json())
    } catch (err) { console.error('Failed to fetch product list:', err) }
  }

  const handleImageFileChange = (e) => {
    const file = e.target.files[0]
    if (!file) return
    setImageFile(file)
    const reader = new FileReader()
    reader.onloadend = () => setImagePreview(reader.result)
    reader.readAsDataURL(file)
  }
  const clearSelectedImage = () => { setImageFile(null); setImagePreview(null) }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!imageFile) return toast.error('Please select an image file to upload.')
    setIsSubmitting(true)
    const loadId = toast.loading('Uploading banner...')
    const formData = new FormData()
    formData.append('title', title)
    formData.append('productId', selectedProductId || '')
    formData.append('image', imageFile)
    try {
      const response = await fetch(API_BANNER_URL, { method: 'POST', body: formData })
      const data = await response.json()
      if (response.ok && data.success) {
        toast.success('Banner published!', { id: loadId })
        setTitle(''); setSelectedProductId(''); setProductSearch(''); clearSelectedImage(); fetchBanners()
      } else toast.error(data.message || 'Failed to publish banner.', { id: loadId })
    } catch (err) {
      console.error('Submission error:', err)
      toast.error('Network error while uploading banner.', { id: loadId })
    } finally {
      setIsSubmitting(false)
    }
  }

  const confirmDelete = async () => {
    setDeleting(true)
    const loadId = toast.loading('Deleting banner...')
    try {
      const response = await fetch(`${API_BANNER_URL}/${delId}`, { method: 'DELETE' })
      const data = await response.json()
      if (response.ok && data.success) { toast.success('Banner removed.', { id: loadId }); setDelId(null); fetchBanners() }
      else toast.error(data.message || 'Delete failed.', { id: loadId })
    } catch (err) {
      console.error('Delete error:', err)
      toast.error('Network error while deleting.', { id: loadId })
    } finally {
      setDeleting(false)
    }
  }

  const filteredProducts = products.filter((p) =>
    p.name.toLowerCase().includes(productSearch.toLowerCase()) || p.category?.toLowerCase().includes(productSearch.toLowerCase()))
  const pg = usePagination(banners, { size: 6 })
  const linked = useMemo(() => banners.filter((b) => b.product_name).length, [banners])

  return (
    <div className="min-h-screen space-y-6 text-slate-800">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-lime-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-300">Store</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">App banners</h1>
            <p className="mt-2 text-sm text-slate-300">Upload promotional banners and link them to a product.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:w-80">
            {[['Live banners', banners.length, 'text-white'], ['Linked to product', linked, 'text-lime-300']].map(([l, v, c]) => (
              <div key={l} className="rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/10"><p className={`text-2xl font-extrabold leading-none ${c}`}>{v}</p><p className="mt-1.5 text-xs font-medium text-slate-300">{l}</p></div>
            ))}
          </div>
        </div>
      </section>

      <form onSubmit={handleSubmit} className="space-y-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900"><Upload className="h-4 w-4 text-lime-600" /> Add a new banner</h2>
        <div className="grid gap-5 md:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700">Title / tagline (optional)</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Diwali mega sale - 50% off" className={field} />
          </label>
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-700">Link to product (optional)</span>
            <div className="relative"><Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={productSearch} onChange={(e) => setProductSearch(e.target.value)} placeholder="Search products..." className={`${field} pl-10`} /></div>
            <select value={selectedProductId} onChange={(e) => setSelectedProductId(e.target.value)} className={`${field} cursor-pointer`}>
              <option value="">No product linked</option>
              {filteredProducts.map((p) => <option key={p.id} value={p.id}>{p.name} (₹{p.offerPrice || p.offer_price}) - {p.category}</option>)}
            </select>
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <span className="text-xs font-semibold text-slate-700">Banner image *</span>
            <div className="group relative flex min-h-[72px] cursor-pointer items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 hover:border-lime-400 hover:bg-lime-50/50">
              <input type="file" accept="image/*" onChange={handleImageFileChange} className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0" />
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-600 group-hover:text-lime-700"><Upload className="h-4 w-4 text-lime-600" />{imageFile ? imageFile.name : 'Click or drag an image to upload'}</span>
            </div>
          </div>
        </div>
        {imagePreview && (
          <div className="relative h-44 max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
            <img src={imagePreview} alt="Banner preview" className="h-full w-full object-cover" />
            <button type="button" onClick={clearSelectedImage} className="absolute right-2 top-2 rounded-full bg-slate-900/80 p-1.5 text-white hover:bg-red-500 cursor-pointer"><X className="h-4 w-4" /></button>
          </div>
        )}
        <button type="submit" disabled={isSubmitting} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-lime-400 px-5 py-3 text-sm font-extrabold text-slate-900 hover:bg-lime-300 disabled:opacity-50 cursor-pointer sm:w-auto"><Plus className="h-4 w-4 stroke-[3]" />{isSubmitting ? 'Publishing...' : 'Publish banner'}</button>
      </form>

      <div className="space-y-4">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900"><Layers className="h-4 w-4 text-lime-600" /> Active banners ({banners.length})</h3>
        {isLoading ? (
          <div className="animate-pulse rounded-2xl border border-slate-200 bg-white py-20 text-center text-sm font-semibold text-lime-700">Loading banners...</div>
        ) : banners.length === 0 ? (
          <div className="flex flex-col items-center rounded-3xl border-2 border-dashed border-slate-300 bg-white p-14 text-center"><ImageIcon className="mb-3 h-10 w-10 text-slate-300" /><p className="text-lg font-extrabold text-slate-900">No active banners</p></div>
        ) : (
          <>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {pg.items.map((b) => (
                <div key={b.id} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">
                  <div className="relative h-44 overflow-hidden bg-slate-100">
                    <img src={b.image_url} alt={b.title || 'App banner'} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                    {b.product_name && <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-lime-400 px-2.5 py-1 text-[11px] font-bold text-slate-900 shadow"><ShoppingBag className="h-3 w-3" />{b.product_name}</span>}
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-slate-100 p-4">
                    <div className="min-w-0"><h4 className="truncate text-sm font-bold text-slate-900">{b.title || 'Untitled banner'}</h4><p className="text-xs text-slate-500">Uploaded {new Date(b.created_at).toLocaleDateString('en-IN')}</p></div>
                    <button onClick={() => setDelId(b.id)} className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-100 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /> Delete</button>
                  </div>
                </div>
              ))}
            </div>
            <Pagination pg={pg} sizes={[6, 12, 24]} label="banners" />
          </>
        )}
      </div>

      <ConfirmDialog open={delId !== null} onClose={() => !deleting && setDelId(null)} title="Delete this banner?" message="This permanently removes the banner from the app." confirmText="Delete banner" danger busy={deleting} onConfirm={confirmDelete} />
    </div>
  )
}
export default AppBanner
