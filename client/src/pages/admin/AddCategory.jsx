import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { Plus, Layers, Search, Edit3, Trash2, ImagePlus, Download, X, Package, CornerDownRight, Link2, Copy, Sparkles } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Modal, { ConfirmDialog } from '../../components/Modal'
import { splitAttributes, attrKind, authHeaders } from '../../utils/variants'
import Pagination, { usePagination } from '../../components/Pagination'
import { getSuggestedSpecs } from '../../utils/categorySpecs'

const API_CAT_URL = `${import.meta.env.VITE_APP_BASE_URL}/api/categories`

const COLOR_SUGGESTIONS = [
  // Basic & Neutral Colors
  'Black', 'White', 'Off-White', 'Ivory', 'Cream', 'Beige',
  'Grey', 'Light Grey', 'Dark Grey', 'Charcoal', 'Silver',
  // Blues
  'Blue', 'Navy Blue', 'Sky Blue', 'Royal Blue', 'Light Blue',
  'Turquoise', 'Teal', 'Aqua', 'Cyan', 'Indigo', 'Denim Blue',
  // Reds, Pinks & Purples
  'Red', 'Maroon', 'Burgundy', 'Wine', 'Crimson', 'Coral',
  'Pink', 'Baby Pink', 'Hot Pink', 'Rose Pink', 'Blush', 'Peach',
  'Magenta', 'Purple', 'Violet', 'Lavender', 'Lilac', 'Plum', 'Mauve',
  // Greens
  'Green', 'Dark Green', 'Light Green', 'Olive Green', 'Mint Green',
  'Emerald Green', 'Forest Green', 'Bottle Green', 'Lime Green',
  'Sea Green', 'Sage Green', 'Pista Green',
  // Yellows & Oranges
  'Yellow', 'Mustard Yellow', 'Lemon Yellow', 'Orange',
  'Rust', 'Terracotta', 'Amber',
  // Browns & Earth Tones
  'Brown', 'Dark Brown', 'Light Brown', 'Tan', 'Camel',
  'Coffee', 'Chocolate', 'Khaki', 'Sand',
  // Metallics & Special Variants
  'Gold', 'Rose Gold', 'Bronze', 'Copper', 'Champagne',
  'Multicolor', 'Transparent'
]

const SIZE_PRESETS = {
  'Clothing (S-XXL)': ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
  'Footwear (UK 6-11)': ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11', 'UK 12'],
  'Kids (2-12)': ['2', '4', '6', '8', '10', '12']
}

const PACK_PRESETS = {
  'Weights': ['20gram', '50gram', '100gram', '200gram', '250gram', '1/2 kg', '1kg'],
  'Liquids': ['20ml', '50ml', '100ml', '200ml', '250ml', '1/2 litre', '1 litre']
}

const EMPTY = { name: '', file: null, preview: '', attrs: [], parentId: '' }
const isMainCat = (c) => c.parent_id === null || c.parent_id === undefined

const Chip = ({ children, onRemove, tone = 'gray' }) => {
  const tones = {
    gray: 'bg-primary-soft border-primary-light text-primary',
    lime: 'bg-accent/10 border-accent/50 text-primary',
    blue: 'bg-sky-50 border-sky-200 text-sky-700',
    amber: 'bg-amber-50 border-amber-200 text-amber-700'
  }
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${tones[tone]}`}>
      {children}
      {onRemove && (
        <button type="button" onClick={onRemove} className="text-primary/60 hover:text-red-600 cursor-pointer" aria-label="Remove">
          <X className="h-3 w-3" />
        </button>
      )}
    </span>
  )
}

const AddInput = ({ placeholder, onAdd }) => {
  const [v, setV] = useState('')
  const submit = () => {
    const t = v.trim()
    if (!t) return
    onAdd(t)
    setV('')
  }
  return (
    <div className="flex items-center gap-1.5">
      <input
        value={v}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), submit())}
        placeholder={placeholder}
        className="w-44 rounded-lg border border-primary-light bg-white px-2.5 py-1.5 text-xs text-primary placeholder:text-primary/45 focus:border-accent focus:outline-none"
      />
      <button type="button" onClick={submit} className="rounded-lg bg-accent p-1.5 text-primary hover:bg-accent/90 cursor-pointer" aria-label="Add">
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

const Section = ({ title, hint, action, children }) => (
  <div className="space-y-2.5 rounded-xl border border-primary-light bg-cream p-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-primary">{title}</h4>
        {hint && <p className="mt-0.5 text-[11px] text-primary/45">{hint}</p>}
      </div>
      {action}
    </div>
    {children}
  </div>
)

const AddCategory = () => {
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [importing, setImporting] = useState(false)
  const [show, setShow] = useState('all') // all | used | empty

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null) // category being edited or null
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)

  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(API_CAT_URL)
      const data = await res.json()
      setCategories(Array.isArray(data) ? data : [])
    } catch (e) {
      console.error(e)
      toast.error('Could not load categories.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  // main categories, and their sub categories grouped by parent id
  const mains = useMemo(() => categories.filter(isMainCat), [categories])
  const subsOf = useMemo(() => {
    const m = {}
    categories.filter((c) => !isMainCat(c)).forEach((c) => { (m[String(c.parent_id)] ||= []).push(c) })
    return m
  }, [categories])

  /* ---- form helpers ---- */
  const groups = useMemo(() => splitAttributes(form.attrs), [form.attrs])
  const hasAttr = (a) => form.attrs.some((x) => x.toLowerCase() === a.toLowerCase())
  const addAttr = (a) => setForm((f) => (f.attrs.some((x) => x.toLowerCase() === a.toLowerCase()) ? f : { ...f, attrs: [...f.attrs, a] }))
  const removeAttr = (a) => setForm((f) => ({ ...f, attrs: f.attrs.filter((x) => x !== a) }))
  const toggleAttr = (a) => (hasAttr(a) ? removeAttr(form.attrs.find((x) => x.toLowerCase() === a.toLowerCase())) : addAttr(a))
  const addMany = (list) => setForm((f) => {
    const have = new Set(f.attrs.map((x) => x.toLowerCase()))
    return { ...f, attrs: [...f.attrs, ...list.filter((x) => !have.has(x.toLowerCase()))] }
  })

  const parentName = useMemo(() => {
    if (!form.parentId) return ''
    return mains.find((m) => String(m.id) === String(form.parentId))?.name || ''
  }, [mains, form.parentId])

  const specSuggestions = useMemo(
    () => getSuggestedSpecs(form.name, parentName),
    [form.name, parentName]
  )

  const openCreate = (parent = null) => {
    setEditing(null)
    const suggested = getSuggestedSpecs('', parent?.name || '')
    setForm({ ...EMPTY, parentId: parent ? String(parent.id) : '', attrs: parent ? suggested.slice(0, 4) : [] })
    setModalOpen(true)
  }

  const openEdit = (cat) => {
    setEditing(cat)
    const pName = isMainCat(cat) ? '' : (mains.find((m) => String(m.id) === String(cat.parent_id))?.name || '')
    const baseAttrs = Array.isArray(cat.attributes) ? cat.attributes : []
    const suggested = getSuggestedSpecs(cat.name, pName)
    // Merge suggested specs into the chip list if not already present (without auto-selecting them unless already in cat.attributes)
    setForm({
      name: cat.name,
      file: null,
      preview: cat.image_url || '',
      attrs: baseAttrs,
      parentId: isMainCat(cat) ? '' : String(cat.parent_id),
      _extraSuggestions: suggested
    })
    setModalOpen(true)
  }

  const pickImage = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onloadend = () => setForm((f) => ({ ...f, file, preview: reader.result }))
    reader.readAsDataURL(file)
  }

  const save = async () => {
    const name = form.name.trim()
    if (name.length < 2) return toast.error('Enter a category name (at least 2 letters).')
    setSaving(true)
    const t = toast.loading(editing ? 'Saving category...' : 'Creating category...')
    try {
      const fd = new FormData()
      fd.append('name', name)
      fd.append('attributes', JSON.stringify(form.attrs))
      if (!editing && form.parentId) fd.append('parentId', form.parentId) // empty = a main category
      if (form.file) fd.append('categoryImage', form.file)
      else if (editing?.image_url) fd.append('imageUrl', editing.image_url)

      const res = await fetch(editing ? `${API_CAT_URL}/${editing.id}` : API_CAT_URL, {
        method: editing ? 'PUT' : 'POST',
        headers: authHeaders(),
        body: fd
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || 'Could not save category.')
      toast.success(data.message || 'Saved.', { id: t })
      setModalOpen(false)
      load()
    } catch (err) {
      toast.error(err.message, { id: t })
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    setDeleting(true)
    try {
      const res = await fetch(`${API_CAT_URL}/${toDelete.id}`, { method: 'DELETE', headers: authHeaders() })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || 'Could not delete category.')
      toast.success('Category deleted.')
      setToDelete(null)
      load()
    } catch (err) {
      toast.error(err.message)
      setToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  const copyKey = (key) => {
    try { navigator.clipboard.writeText(key); toast.success(`Copied "${key}"`) } catch { toast(key) }
  }

  const importStandard = async () => {
    setImporting(true)
    const t = toast.loading('Adding standard categories...')
    try {
      const res = await fetch(`${API_CAT_URL}/seed-standard`, { method: 'POST', headers: authHeaders() })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || 'Import failed.')
      toast.success(data.message, { id: t })
      load()
    } catch (err) {
      toast.error(err.message, { id: t })
    } finally {
      setImporting(false)
    }
  }

  const subCount = categories.length - mains.length
  const withProducts = mains.filter((c) => Number(c.product_count) > 0).length
  const empty = mains.length - withProducts
  const totalProducts = mains.reduce((n, c) => n + Number(c.product_count || 0), 0)
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    return mains.filter((c) => {
      if (show === 'used' && !(Number(c.product_count) > 0)) return false
      if (show === 'empty' && Number(c.product_count) > 0) return false
      if (!q) return true
      return c.name.toLowerCase().includes(q) || (subsOf[String(c.id)] || []).some((x) => x.name.toLowerCase().includes(q))
    })
  }, [mains, subsOf, search, show])

  const isSub = !!form.parentId
  const pg = usePagination(shown, { size: 6, resetOn: [search, show] })

  return (
    <div className="min-h-screen space-y-6 text-primary">
      {/* hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-accent/60 via-accent/25 to-primary-light p-6 shadow-sm ring-1 ring-accent/60 sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 rounded-full bg-white/40 blur-2xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary/70">Catalog</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-primary sm:text-4xl">Categories</h1>
            <p className="mt-2 text-sm leading-relaxed text-primary/80">Main categories are the departments shoppers browse by. Add optional sub categories inside them - products can go into a sub category, or straight into the main one.</p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <button onClick={() => openCreate()} className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-primary/20 hover:bg-primary/90 cursor-pointer">
                <Plus className="h-4 w-4 stroke-[3]" /> Add main category
              </button>
              {/* <button onClick={importStandard} disabled={importing} className="inline-flex items-center gap-2 rounded-xl border border-primary/15 bg-white/70 px-5 py-3 text-sm font-bold text-primary hover:bg-white disabled:opacity-50 cursor-pointer">
                <Download className="h-4 w-4" /> {importing ? 'Adding...' : 'Import standard set'}
              </button> */}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 lg:w-[420px]">
            {[['Main categories', mains.length], ['Sub categories', subCount], ['Products', totalProducts]].map(([l, v]) => (
              <div key={l} className="rounded-2xl bg-white/70 px-4 py-4 text-center ring-1 ring-white backdrop-blur">
                <p className="text-3xl font-extrabold leading-none text-primary">{v}</p>
                <p className="mt-1.5 text-[11px] font-semibold text-primary/70">{l}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* toolbar */}
      <section className="flex flex-col gap-3 rounded-2xl border border-primary-light bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-primary/45" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search main or sub categories..." className="w-full rounded-xl border border-primary-light bg-cream py-2.5 pl-10 pr-3.5 text-sm text-primary placeholder:text-primary/45 focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent/30" />
        </div>
        <div className="inline-flex rounded-xl bg-primary-soft p-1">
          {[['all', 'All', mains.length], ['used', 'With products', withProducts], ['empty', 'Empty', empty]].map(([v, l, n]) => (
            <button key={v} onClick={() => setShow(v)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${show === v ? 'bg-white text-primary shadow-sm ring-1 ring-primary-light' : 'text-primary/60 hover:text-primary'}`}>
              {l} <span className={`ml-1 rounded-full px-1.5 py-0.5 text-[10px] ${show === v ? 'bg-accent/30 text-primary' : 'bg-primary-light text-primary/70'}`}>{n}</span>
            </button>
          ))}
        </div>
      </section>

      {/* list */}
      {loading ? (
        <div className="animate-pulse rounded-2xl border border-primary-light bg-white py-24 text-center text-sm font-semibold text-primary">Loading categories...</div>
      ) : mains.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border-2 border-dashed border-primary/20 bg-white p-14 text-center">
          <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/10 text-primary"><Layers className="h-8 w-8" /></span>
          <p className="text-lg font-extrabold text-primary">No categories yet</p>
          <p className="mt-1 max-w-sm text-sm text-primary/60">Start with the standard Amazon / Flipkart style departments, then add sub categories inside them.</p>
          <button onClick={importStandard} disabled={importing} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-extrabold text-primary hover:bg-accent/90 cursor-pointer"><Download className="h-4 w-4" /> Import standard categories</button>
        </div>
      ) : shown.length === 0 ? (
        <p className="rounded-2xl border border-primary-light bg-white py-14 text-center text-sm text-primary/60">No category matches your search.</p>
      ) : (
        <>
          <p className="text-xs font-semibold text-primary/60">Showing {shown.length} of {mains.length} main categories · {subCount} sub categories</p>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 2xl:grid-cols-3">
            {pg.items.map((cat) => {
              const g = splitAttributes(cat.attributes || [])
              const count = Number(cat.product_count ?? 0)
              const direct = Number(cat.direct_count ?? 0)
              const subs = subsOf[String(cat.id)] || []
              return (
                <article key={cat.id} className="group flex flex-col overflow-hidden rounded-3xl border border-primary-light bg-white shadow-sm transition duration-200 hover:shadow-xl hover:shadow-primary/10">
                  <div className="relative h-36 overflow-hidden bg-primary-soft">
                    <img src={cat.image_url} alt={cat.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                    <div className="absolute inset-0 bg-gradient-to-t from-primary/80 via-primary/10 to-transparent" />
                    <span className={`absolute right-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold shadow ${count > 0 ? 'bg-accent text-primary' : 'bg-white/90 text-primary/60'}`}>
                      <Package className="h-3 w-3" /> {count} product{count === 1 ? '' : 's'}
                    </span>
                    <div className="absolute bottom-3 left-4 right-4">
                      <h3 className="truncate text-lg font-extrabold capitalize text-white drop-shadow">{cat.name}</h3>
                      <button type="button" onClick={() => copyKey(cat.path || cat.slug)} title="Copy navigation key" className="mt-0.5 inline-flex items-center gap-1 rounded-md bg-white/15 px-1.5 py-0.5 font-mono text-[10px] text-white/90 backdrop-blur hover:bg-white/25 cursor-pointer">
                        <Link2 className="h-3 w-3" />/{cat.path || cat.slug}<Copy className="h-2.5 w-2.5 opacity-70" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col gap-3 p-4">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                      <span className="rounded-full bg-primary-soft px-2.5 py-1 text-primary/80">{subs.length} sub categor{subs.length === 1 ? 'y' : 'ies'}</span>
                      <span className="rounded-full bg-accent/10 px-2.5 py-1 text-primary ring-1 ring-accent/30">{direct} directly in {cat.name}</span>
                      {g.colors.length > 0 && <span className="rounded-full bg-accent/10 px-2.5 py-1 text-primary ring-1 ring-accent/30">🎨 {g.colors.length}</span>}
                      {g.sizes.length > 0 && <span className="rounded-full bg-sky-50 px-2.5 py-1 text-sky-800 ring-1 ring-sky-200">📏 {g.sizes.length}</span>}
                      {g.packs.length > 0 && <span className="rounded-full bg-violet-50 px-2.5 py-1 text-violet-800 ring-1 ring-violet-200">📦 {g.packs.length}</span>}
                      {g.specs.length > 0 && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-800 ring-1 ring-amber-200">📝 {g.specs.length}</span>}
                    </div>

                    {/* sub categories */}
                    <div className="rounded-2xl border border-primary-light bg-cream p-2">
                      {subs.length === 0 ? (
                        <p className="px-2 py-3 text-center text-xs text-primary/45">No sub categories - products are added straight to <b className="capitalize text-primary/70">{cat.name}</b>.</p>
                      ) : (
                        <ul className="divide-y divide-primary-light/70">
                          {subs.map((sc) => (
                            <li key={sc.id} className="flex items-center gap-2 px-2 py-2">
                              <CornerDownRight className="h-3.5 w-3.5 shrink-0 text-primary/30" />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-bold capitalize text-primary">{sc.name}</p>
                                <button type="button" onClick={() => copyKey(sc.path)} title="Copy navigation key" className="font-mono text-[10px] text-primary/45 hover:text-primary cursor-pointer">/{sc.path}</button>
                              </div>
                              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${Number(sc.product_count) > 0 ? 'bg-accent/20 text-primary' : 'bg-white text-primary/45 ring-1 ring-primary-light'}`}>{Number(sc.product_count || 0)}</span>
                              <button onClick={() => openEdit(sc)} className="rounded-lg border border-primary-light bg-white p-1.5 text-primary/70 hover:border-primary/20 hover:bg-cream cursor-pointer" aria-label={`Edit ${sc.name}`}><Edit3 className="h-3.5 w-3.5" /></button>
                              <button onClick={() => setToDelete(sc)} className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100 cursor-pointer" aria-label={`Delete ${sc.name}`}><Trash2 className="h-3.5 w-3.5" /></button>
                            </li>
                          ))}
                        </ul>
                      )}
                      <button onClick={() => openCreate(cat)} className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-accent bg-white py-2 text-xs font-bold text-primary hover:bg-accent/10 cursor-pointer"><Plus className="h-3.5 w-3.5" /> Add sub category</button>
                    </div>

                    <div className="mt-auto grid grid-cols-[1fr_auto] gap-2 border-t border-primary-soft pt-3">
                      <button onClick={() => openEdit(cat)} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-white hover:bg-primary/90 cursor-pointer"><Edit3 className="h-3.5 w-3.5" /> Edit main category</button>
                      <button onClick={() => setToDelete(cat)} className="rounded-xl border border-red-200 bg-red-50 p-2 text-red-600 hover:bg-red-100 cursor-pointer" aria-label={`Delete ${cat.name}`}><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
          <Pagination pg={pg} sizes={[6, 12, 24]} label="main categories" />
        </>
      )}

      {/* create / edit popup */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        busy={saving}
        size="lg"
        icon={<Layers className="h-4 w-4" />}
        title={editing ? (isSub ? 'Edit sub category' : 'Edit main category') : (isSub ? 'Add sub category' : 'Add main category')}
        subtitle={isSub ? `Inside "${parentName || 'a main category'}". Its options are added on top of the main category options.` : 'Set what shoppers see and which options its products can have.'}
        footer={
          <>
            <button type="button" disabled={saving} onClick={() => setModalOpen(false)} className="rounded-xl bg-primary-soft px-4 py-2.5 text-xs font-semibold text-primary hover:bg-primary-light cursor-pointer">Cancel</button>
            <button type="button" disabled={saving} onClick={save} className="rounded-xl bg-accent px-5 py-2.5 text-xs font-bold text-primary hover:bg-accent/90 disabled:opacity-50 cursor-pointer">
              {saving ? 'Saving...' : editing ? 'Save changes' : isSub ? 'Add sub category' : 'Create category'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {/* where it lives */}
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-primary">Belongs to</span>
            <select
              value={form.parentId}
              disabled={!!editing}
              onChange={(e) => setForm({ ...form, parentId: e.target.value })}
              className="w-full rounded-xl border border-primary-light bg-white px-3.5 py-2.5 text-sm capitalize text-primary focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:bg-cream disabled:text-primary/60 cursor-pointer"
            >
              <option value="">None - this is a main category</option>
              {mains.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            <span className="block text-[11px] text-primary/45">{editing ? 'A category cannot be moved after it is created.' : isSub ? 'It will appear as a sub category inside the one you picked.' : 'Choose a main category here to create a sub category instead.'}</span>
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto]">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-primary">Category name *</span>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={isSub ? 'e.g. T-Shirts & Casual Shirts' : "e.g. Men's Clothing"}
                maxLength={60}
                className="w-full rounded-xl border border-primary-light bg-white px-3.5 py-2.5 text-sm text-primary placeholder:text-primary/45 focus:border-accent focus:outline-none"
              />
            </label>
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-primary">Picture</span>
              <label className="relative flex h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-dashed border-primary/20 bg-white px-3 hover:border-accent/60">
                <input type="file" accept="image/*" onChange={pickImage} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                {form.preview ? <img src={form.preview} alt="" className="h-7 w-7 rounded-md object-cover" /> : <ImagePlus className="h-4 w-4 text-primary" />}
                <span className="max-w-[140px] truncate text-xs text-primary/80">{form.file ? form.file.name : form.preview ? 'Change picture' : 'Upload (optional)'}</span>
              </label>
            </div>
          </div>

          <Section
            title="Details the admin types (Specifications)"
            hint={
              isSub || form.name.trim()
                ? `Suggested for "${form.name.trim() || parentName}". Shown as text boxes on the product form.`
                : 'Shown as text boxes on the product form, e.g. Brand Name: Nike.'
            }
            action={
              <button
                type="button"
                onClick={() => addMany(specSuggestions)}
                className="inline-flex items-center gap-1 rounded-lg border border-accent/40 bg-accent/10 px-2.5 py-1 text-[10px] font-bold text-primary hover:bg-accent/20 cursor-pointer"
              >
                <Sparkles className="h-3 w-3" /> Add suggested specs
              </button>
            }
          >
            <div className="flex flex-wrap gap-1.5">
              {specSuggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggleAttr(s)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                    hasAttr(s)
                      ? 'border-accent/50 bg-accent/10 text-primary'
                      : 'border-primary-light bg-white text-primary/70 hover:border-primary/20 hover:text-primary'
                  }`}
                >
                  {hasAttr(s) ? '✓ ' : '+ '}{s}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {groups.specs.filter((s) => !specSuggestions.some((x) => x.toLowerCase() === s.toLowerCase())).map((s) => (
                <Chip key={s} tone="amber" onRemove={() => removeAttr(s)}>{s}</Chip>
              ))}
              <AddInput placeholder="Custom specification..." onAdd={addAttr} />
            </div>
          </Section>

          <Section title="Colours" hint="Each colour can have its own photos on the product.">
            <div className="flex flex-wrap gap-1.5">
              {COLOR_SUGGESTIONS.map((c) => {
                const a = `Color: ${c}`
                return (
                  <button key={c} type="button" onClick={() => toggleAttr(a)} className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${hasAttr(a) ? 'border-accent/50 bg-accent/10 text-primary' : 'border-primary-light bg-primary-soft text-primary/60 hover:text-primary'}`}>
                    {hasAttr(a) ? '✓ ' : '+ '}{c}
                  </button>
                )
              })}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {groups.colors.filter((c) => !COLOR_SUGGESTIONS.includes(c)).map((c) => <Chip key={c} tone="lime" onRemove={() => removeAttr(`Color: ${c}`)}>{c}</Chip>)}
              <AddInput placeholder="Custom colour..." onAdd={(c) => addAttr(`Color: ${c}`)} />
            </div>
          </Section>

          <Section
            title="Sizes"
            hint="Clothes, shoes etc."
            action={
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(SIZE_PRESETS).map(([label, list]) => (
                  <button key={label} type="button" onClick={() => addMany(list)} className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[10px] font-bold text-sky-700 hover:bg-sky-100 cursor-pointer">+ {label}</button>
                ))}
              </div>
            }
          >
            <div className="flex min-h-[28px] flex-wrap items-center gap-1.5">
              {groups.sizes.length === 0 && <span className="text-[11px] italic text-primary/45">No sizes added.</span>}
              {groups.sizes.map((s) => <Chip key={s} tone="blue" onRemove={() => removeAttr(s)}>{s}</Chip>)}
              <AddInput placeholder="Custom size..." onAdd={(s) => {
                if (attrKind(s) !== 'size') toast('"' + s + '" is not a size format, so it will show as a detail. Use S, XL, UK 8, 42, Free Size...', { icon: 'ℹ️' })
                addAttr(s)
              }} />
            </div>
          </Section>

          <Section
            title="Pack sizes"
            hint="Weights and volumes, e.g. 1kg, 250ml."
            action={
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(PACK_PRESETS).map(([label, list]) => (
                  <button key={label} type="button" onClick={() => addMany(list)} className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[10px] font-bold text-sky-700 hover:bg-sky-100 cursor-pointer">+ {label}</button>
                ))}
              </div>
            }
          >
            <div className="flex min-h-[28px] flex-wrap items-center gap-1.5">
              {groups.packs.length === 0 && <span className="text-[11px] italic text-primary/45">No pack sizes added.</span>}
              {groups.packs.map((s) => <Chip key={s} tone="blue" onRemove={() => removeAttr(s)}>{s}</Chip>)}
              <AddInput placeholder="e.g. 500gram" onAdd={addAttr} />
            </div>
          </Section>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!toDelete}
        danger
        busy={deleting}
        title={toDelete && !isMainCat(toDelete) ? 'Delete sub category?' : 'Delete category?'}
        message={toDelete ? (() => {
          const n = Number(toDelete.product_count || 0)
          const subs = (subsOf[String(toDelete.id)] || []).length
          if (subs > 0) return `"${toDelete.name}" still has ${subs} sub categor${subs === 1 ? 'y' : 'ies'}, so the server will refuse until you delete those first.`
          if (n > 0) return `"${toDelete.name}" still has ${n} product(s), so the server will refuse until they are moved or deleted.`
          return `"${toDelete.name}" will be removed. This cannot be undone.`
        })() : ''}
        confirmText="Delete"
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
    </div>
  )
}

export default AddCategory