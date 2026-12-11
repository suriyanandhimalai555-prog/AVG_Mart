import React, { useEffect, useMemo, useState } from 'react'
import { Layers, ImagePlus, X, Star, IndianRupee, Palette, Ruler, FileText, Upload, Scale, Percent, Hash, Box } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Modal from '../../components/Modal'
import { splitAttributes, parseProductVariants, authHeaders, IMG_IDX } from '../../utils/variants'

const API = `${import.meta.env.VITE_APP_BASE_URL}/api/products`
const MAX_IMAGES = 15

const inputCls =
  'w-full rounded-xl border border-primary-light bg-white px-3.5 py-2.5 text-sm text-primary placeholder:text-primary/45 focus:border-accent focus:outline-none'

const Card = ({ icon, title, hint, children }) => (
  <section className="space-y-3 rounded-2xl border border-primary-light bg-cream p-4 sm:p-5">
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 text-primary">{icon}</span>
      <div>
        <h4 className="text-sm font-extrabold text-primary">{title}</h4>
        {hint && <p className="text-[11px] text-primary/45">{hint}</p>}
      </div>
    </div>
    {children}
  </section>
)

const Field = ({ label, children, hint }) => (
  <label className="block space-y-1.5">
    <span className="text-xs font-semibold text-primary">{label}</span>
    {children}
    {hint && <span className="block text-[11px] text-primary/45">{hint}</span>}
  </label>
)

// File[] -> [{file, preview}]
const toPreviews = (files) => Promise.all(files.map((file) => new Promise((resolve) => {
  const r = new FileReader()
  r.onloadend = () => resolve({ file, preview: r.result })
  r.readAsDataURL(file)
})))

const ProductFormModal = ({ open, onClose, product, categories, onSaved }) => {
  const editing = !!product
  const [saving, setSaving] = useState(false)

  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [subCategory, setSubCategory] = useState('') // optional - empty = product sits directly in the main category
  const [description, setDescription] = useState('')
  const [originalPrice, setOriginalPrice] = useState('')
  const [offerPrice, setOfferPrice] = useState('')
  const [gstPercent, setGstPercent] = useState('') // GST % already included in the price
  const [hsnCode, setHsnCode] = useState('')
  const [branchPrice, setBranchPrice] = useState('')
  const [count, setCount] = useState('')
  const [featured, setFeatured] = useState(false)
  const [weight, setWeight] = useState('') // number as typed
  const [weightUnit, setWeightUnit] = useState('g') // g | kg
  const [lengthCm, setLengthCm] = useState('') // packed size of ONE piece, in cm
  const [widthCm, setWidthCm] = useState('')
  const [heightCm, setHeightCm] = useState('')

  const [kept, setKept] = useState([]) // existing image URLs still on the product (edit)
  const [origImages, setOrigImages] = useState([]) // product.images as loaded, to remap colour -> image
  const [added, setAdded] = useState([]) // [{file, preview}] new general photos
  const [colorPick, setColorPick] = useState({}) // colour -> true when ticked
  const [colorFiles, setColorFiles] = useState({}) // colour -> [{file, preview}]
  const [colorOrigIdx, setColorOrigIdx] = useState({}) // colour -> original image index (edit)
  const [optionPick, setOptionPick] = useState({}) // size / pack -> true
  const [specValues, setSpecValues] = useState({}) // "Brand Name" -> "Nike"

  // load / reset whenever the popup opens
  useEffect(() => {
    if (!open) return
    if (product) {
      const v = parseProductVariants(product.sizes)
      setName(product.name || '')
      setCategory(product.category || '')
      setSubCategory(product.subCategory || product.sub_category || '')
      setDescription(product.description || '')
      setOriginalPrice(product.original_price ?? product.originalPrice ?? '')
      setOfferPrice(product.offer_price ?? product.offerPrice ?? '')
      setGstPercent(product.gst_percent ?? product.gstPercent ?? '')
      setHsnCode(product.hsn_code ?? product.hsnCode ?? '')
      setBranchPrice(product.branch_admin_price ?? product.branchAdminPrice ?? '')
      setCount(product.count ?? '')
      setFeatured(Boolean(product.is_featured ?? product.isFeatured))
      const wg = Number(product.weight_grams ?? product.weightGrams)
      if (Number.isFinite(wg) && wg >= 1) {
        if (wg >= 1000) { setWeightUnit('kg'); setWeight(String(+(wg / 1000).toFixed(3))) }
        else { setWeightUnit('g'); setWeight(String(wg)) }
      } else { setWeight(''); setWeightUnit('g') }
      setLengthCm(product.length_cm ?? product.lengthCm ?? '')
      setWidthCm(product.width_cm ?? product.widthCm ?? '')
      setHeightCm(product.height_cm ?? product.heightCm ?? '')
      const imgs = Array.isArray(product.images) ? product.images : []
      setKept(imgs)
      setOrigImages(imgs)
      setColorPick(Object.fromEntries(Object.keys(v.colors).map((c) => [c, true])))
      setColorOrigIdx(v.colors)
      setOptionPick(Object.fromEntries(v.options.map((o) => [o, true])))
      setSpecValues(v.specs)
    } else {
      setName(''); setCategory(''); setSubCategory(''); setDescription(''); setOriginalPrice(''); setOfferPrice(''); setGstPercent(''); setHsnCode('')
      setBranchPrice(''); setCount(''); setFeatured(false); setWeight(''); setWeightUnit('g'); setLengthCm(''); setWidthCm(''); setHeightCm('')
      setKept([]); setOrigImages([]); setColorPick({}); setColorOrigIdx({}); setOptionPick({}); setSpecValues({})
    }
    setAdded([])
    setColorFiles({})
  }, [open, product])

  const isMain = (c) => c.parent_id === null || c.parent_id === undefined
  const mainCats = useMemo(() => categories.filter(isMain), [categories])
  const catObj = useMemo(
    () => mainCats.find((c) => c.name.toLowerCase() === String(category).toLowerCase()),
    [mainCats, category]
  )
  const subCats = useMemo(
    () => (catObj ? categories.filter((c) => !isMain(c) && String(c.parent_id) === String(catObj.id)) : []),
    [categories, catObj]
  )
  const subObj = useMemo(
    () => subCats.find((c) => c.name.toLowerCase() === String(subCategory).toLowerCase()),
    [subCats, subCategory]
  )
  // what the category (and the chosen sub category) offers, plus anything already on the product
  const offered = useMemo(() => {
    const g = splitAttributes([...(catObj?.attributes || []), ...(subObj?.attributes || [])])
    const v = parseProductVariants(product?.sizes)
    const merge = (a, b) => [...new Set([...a, ...b])]
    const known = new Set(Object.keys(specValues))
    return {
      colors: merge(g.colors, Object.keys(v.colors)),
      options: merge([...g.sizes, ...g.packs], v.options),
      specs: merge(g.specs, [...known]),
    }
  }, [catObj, subObj, product, specValues])

  const totalImages = kept.length + added.length + Object.values(colorFiles).reduce((s, a) => s + a.length, 0)

  const weightGrams = Math.round(Number(weight) * (weightUnit === 'kg' ? 1000 : 1))
  const weightOk = Number.isFinite(weightGrams) && weightGrams >= 1 && weightGrams <= 100000

  // length / width / height (cm) of one packed piece - all three or none
  const dimOk = (v) => v === '' || (Number(v) > 0 && Number(v) <= 500)
  const dimsOk = dimOk(lengthCm) && dimOk(widthCm) && dimOk(heightCm)
  const dimsFilled = [lengthCm, widthCm, heightCm].filter((v) => v !== '').length
  const dimsPartial = dimsFilled > 0 && dimsFilled < 3

  const off = Number(offerPrice), orig = Number(originalPrice)
  const discount = orig > 0 && off > 0 && off < orig ? Math.round(((orig - off) / orig) * 100) : 0

  const gst = gstPercent === '' ? 0 : Number(gstPercent)
  const gstOk = Number.isFinite(gst) && gst >= 0 && gst <= 100
  const gstAmount = off > 0 && gstOk ? Math.round((off - off / (1 + gst / 100)) * 100) / 100 : 0
  const hsnOk = hsnCode === '' || /^\d{4}(\d{2}(\d{2})?)?$/.test(hsnCode)

  const addGeneral = async (e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (!files.length) return
    if (totalImages + files.length > MAX_IMAGES) return toast.error(`Maximum ${MAX_IMAGES} images per product.`)
    const items = await toPreviews(files)
    setAdded((p) => [...p, ...items])
  }
  const addColorFiles = async (color, e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (!files.length) return
    if (totalImages + files.length > MAX_IMAGES) return toast.error(`Maximum ${MAX_IMAGES} images per product.`)
    const items = await toPreviews(files)
    setColorFiles((p) => ({ ...p, [color]: [...(p[color] || []), ...items] }))
  }

  const submit = async (e) => {
    e?.preventDefault()
    if (!name.trim()) return toast.error('Enter the product name.')
    if (!category) return toast.error('Select a category.')
    if (!(orig > 0) || !(off > 0)) return toast.error('Enter original and offer price.')
    if (off > orig) return toast.error('Offer price cannot be higher than the original price.')
    if (!gstOk) return toast.error('GST must be between 0 and 100.')
    if (!hsnOk) return toast.error('HSN code must be 4, 6 or 8 digits.')
    if (count === '' || Number(count) < 0 || !Number.isInteger(Number(count))) return toast.error('Stock must be a whole number (0 or more).')
    if (!weightOk) return toast.error('Enter the product weight including its packing (1 g to 100 kg).')
    if (!dimsOk) return toast.error('Length, width and height must be between 0.1 and 500 cm.')
    if (dimsPartial) return toast.error('Enter all three: length, width and height (or leave all empty).')
    if (totalImages === 0) return toast.error('Upload at least one product image.')
    if (totalImages > MAX_IMAGES) return toast.error(`Maximum ${MAX_IMAGES} images per product.`)

    // upload order = kept (server keeps them first) + general photos + each ticked colour's photos
    const colorsOn = Object.keys(colorPick).filter((c) => colorPick[c])
    let cursor = kept.length + added.length
    const uploadList = [...added.map((a) => a.file)]
    const variants = []

    colorsOn.forEach((c) => {
      const files = colorFiles[c] || []
      let idx = null
      if (files.length) {
        idx = cursor
        cursor += files.length
        files.forEach((f) => uploadList.push(f.file))
      } else if (colorOrigIdx[c] !== null && colorOrigIdx[c] !== undefined) {
        const url = origImages[colorOrigIdx[c]]
        const at = kept.indexOf(url)
        if (at >= 0) idx = at
      }
      variants.push(`Color: ${c}${IMG_IDX}${idx ?? 0}`)
    })
    Object.keys(optionPick).filter((o) => optionPick[o]).forEach((o) => variants.push(o))
    Object.entries(specValues).forEach(([label, val]) => {
      if (String(val || '').trim()) variants.push(`${label}: ${String(val).trim()}`)
    })

    const fd = new FormData()
    fd.append('name', name.trim())
    fd.append('category', category)
    fd.append('subCategory', subCategory) // empty string = no sub category
    fd.append('description', description.trim())
    fd.append('originalPrice', String(orig))
    fd.append('offerPrice', String(off))
    fd.append('gstPercent', String(gst))
    fd.append('hsnCode', hsnCode)
    fd.append('branchAdminPrice', String(Number(branchPrice) || 0))
    fd.append('count', String(Number(count)))
    fd.append('weightGrams', String(weightGrams))
    fd.append('lengthCm', lengthCm) // empty string = not set (courier uses the default size)
    fd.append('widthCm', widthCm)
    fd.append('heightCm', heightCm)
    fd.append('isFeatured', String(featured))
    fd.append('sizes', JSON.stringify(variants))
    if (editing) fd.append('existingImages', JSON.stringify(kept))
    uploadList.forEach((f) => fd.append('productImages', f))

    setSaving(true)
    const t = toast.loading(editing ? 'Saving changes...' : 'Publishing product...')
    try {
      const res = await fetch(editing ? `${API}/${product.id}` : API, {
        method: editing ? 'PUT' : 'POST',
        headers: authHeaders(),
        body: fd
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || 'Could not save the product.')
      toast.success(editing ? 'Product updated.' : 'Product added.', { id: t })
      // The server answers with the saved row. If a sub category was chosen but did not come back, the
      // running server is still on the old product files (or migration 006 was not run) - say so loudly.
      const saved = data.product || {}
      const savedSub = String(saved.sub_category ?? saved.subCategory ?? '').trim().toLowerCase()
      if (subCategory && savedSub !== subCategory.trim().toLowerCase()) {
        toast.error(`Saved, but the sub category "${subCategory}" was NOT stored. Update server productController.js + productModel.js, run migration 006 and restart the server.`, { duration: 12000 })
      }
      onSaved?.()
      onClose()
    } catch (err) {
      toast.error(err.message, { id: t })
    } finally {
      setSaving(false)
    }
  }

  const hasVariants = offered.colors.length + offered.options.length + offered.specs.length > 0

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={saving}
      size="xl"
      icon={<Layers className="h-4 w-4" />}
      title={editing ? 'Edit product' : 'Add product'}
      subtitle={editing ? `#${product.id} · update details, photos, price or stock` : 'Fill the details, add photos and publish'}
      footer={
        <>
          <button type="button" disabled={saving} onClick={onClose} className="rounded-xl bg-primary-soft px-4 py-2.5 text-xs font-semibold text-primary hover:bg-primary-light cursor-pointer">Cancel</button>
          <button type="button" disabled={saving} onClick={submit} className="rounded-xl bg-accent px-6 py-2.5 text-xs font-bold text-primary hover:bg-accent/90 disabled:opacity-50 cursor-pointer">
            {saving ? 'Saving...' : editing ? 'Save changes' : 'Publish product'}
          </button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Card icon={<FileText className="h-4 w-4" />} title="Basic details">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Product name *">
              <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Elite Sports Shoes" maxLength={150} />
            </Field>
            <Field label="Category *" hint={mainCats.length === 0 ? 'No categories yet — add some in Categories first.' : undefined}>
              <select className={`${inputCls} cursor-pointer`} value={category} onChange={(e) => { setCategory(e.target.value); setSubCategory('') }}>
                <option value="" disabled>Select category</option>
                {mainCats.map((c) => (
                  <option key={c.id || c.name} value={c.name} className="capitalize">{c.name}</option>
                ))}
              </select>
            </Field>
            <Field
              label="Sub category (optional)"
              hint={!category ? 'Pick a category first.' : subCats.length === 0 ? 'This category has no sub categories - the product goes straight into it.' : subCategory ? undefined : 'Leave empty to add the product directly to the main category.'}
            >
              <select disabled={!category || subCats.length === 0} className={`${inputCls} cursor-pointer disabled:cursor-not-allowed disabled:bg-cream disabled:text-primary/45`} value={subCategory} onChange={(e) => setSubCategory(e.target.value)}>
                <option value="">{subCats.length ? 'No sub category (directly in main)' : 'No sub categories'}</option>
                {subCats.map((c) => <option key={c.id || c.name} value={c.name} className="capitalize">{c.name}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Description">
            <textarea rows={4} className={`${inputCls} resize-none`} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Material, warranty, what is in the box, highlights..." />
          </Field>
        </Card>

        <Card icon={<ImagePlus className="h-4 w-4" />} title={`Photos (${totalImages}/${MAX_IMAGES})`} hint="The first photo is the cover shown in the store.">
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 md:grid-cols-6">
            {kept.map((url, i) => (
              <div key={url + i} className="group relative aspect-square overflow-hidden rounded-xl border border-primary-light bg-primary-soft">
                <img src={url} alt="" className="h-full w-full object-cover" />
                {i === 0 && added.length === 0 && <span className="absolute left-1 top-1 rounded bg-accent px-1.5 text-[9px] font-black text-primary">COVER</span>}
                <button type="button" onClick={() => setKept((p) => p.filter((_, x) => x !== i))} className="absolute right-1 top-1 rounded-full bg-primary-soft p-1 text-primary hover:bg-red-600 cursor-pointer" aria-label="Remove photo"><X className="h-3 w-3" /></button>
              </div>
            ))}
            {added.map((a, i) => (
              <div key={i} className="relative aspect-square overflow-hidden rounded-xl border border-accent/50 bg-primary-soft">
                <img src={a.preview} alt="" className="h-full w-full object-cover" />
                <span className="absolute bottom-1 left-1 rounded bg-sky-400 px-1.5 text-[9px] font-black text-primary">NEW</span>
                <button type="button" onClick={() => setAdded((p) => p.filter((_, x) => x !== i))} className="absolute right-1 top-1 rounded-full bg-primary-soft p-1 text-primary hover:bg-red-600 cursor-pointer" aria-label="Remove photo"><X className="h-3 w-3" /></button>
              </div>
            ))}
            <label className="relative flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-primary/20 bg-white text-center text-[11px] text-primary/60 hover:border-accent/60 hover:text-primary">
              <Upload className="h-5 w-5" />
              Add photos
              <input type="file" multiple accept="image/*" onChange={addGeneral} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
            </label>
          </div>
        </Card>

        <Card icon={<IndianRupee className="h-4 w-4" />} title="Pricing & stock">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            <Field label="Original price ₹ *"><input type="number" min="0" className={`${inputCls} font-mono`} value={originalPrice} onChange={(e) => setOriginalPrice(e.target.value)} placeholder="2499" /></Field>
            <Field label="Offer price ₹ *" hint={discount ? `${discount}% off` : undefined}><input type="number" min="0" className={`${inputCls} font-mono`} value={offerPrice} onChange={(e) => setOfferPrice(e.target.value)} placeholder="1899" /></Field>
            <Field label="GST %" hint={gstOk && gst > 0 && gstAmount > 0 ? `₹${gstAmount.toLocaleString('en-IN')} included in price` : 'Included in the price'}>
              <div className="relative">
                <Percent className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-primary/45" />
                <input type="number" min="0" max="100" step="0.01" inputMode="decimal" className={`${inputCls} pr-9 font-mono ${gstOk ? '' : 'border-red-400'}`} value={gstPercent} onChange={(e) => setGstPercent(e.target.value)} placeholder="18" />
              </div>
            </Field>
            <Field label="Branch price ₹"><input type="number" min="0" className={`${inputCls} font-mono`} value={branchPrice} onChange={(e) => setBranchPrice(e.target.value)} placeholder="1350" /></Field>
            <Field label="Stock *"><input type="number" min="0" className={`${inputCls} font-mono`} value={count} onChange={(e) => setCount(e.target.value)} placeholder="50" /></Field>
          </div>
          {off > orig && orig > 0 && <p className="text-xs font-semibold text-red-600">Offer price is higher than the original price.</p>}

          <Field label="HSN code" hint={hsnOk ? '4, 6 or 8 digits. Printed on the GST invoice.' : undefined}>
            <div className="relative">
              <Hash className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-primary/45" />
              <input type="text" inputMode="numeric" maxLength={8} className={`${inputCls} pl-9 font-mono tracking-wider ${hsnOk ? '' : 'border-red-400'}`} value={hsnCode} onChange={(e) => setHsnCode(e.target.value.replace(/\D/g, ''))} placeholder="19059090" />
            </div>
            {!hsnOk && <span className="block text-[11px] font-semibold text-red-600">HSN code must be 4, 6 or 8 digits.</span>}
          </Field>

          <div className="rounded-xl border border-sky-200 bg-sky-50 p-3.5">
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-[160px] flex-1 space-y-1.5">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-primary"><Scale className="h-3.5 w-3.5 text-sky-700" /> Weight with packing *</span>
                <div className="flex overflow-hidden rounded-xl border border-primary-light bg-white focus-within:border-accent">
                  <input
                    type="number"
                    min="0"
                    step={weightUnit === 'kg' ? '0.01' : '1'}
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    placeholder={weightUnit === 'kg' ? '1.25' : '500'}
                    className="w-full bg-transparent px-3.5 py-2.5 font-mono text-sm text-primary placeholder:text-primary/45 focus:outline-none"
                  />
                  <div className="flex shrink-0 border-l border-primary-light">
                    {['g', 'kg'].map((u) => (
                      <button key={u} type="button" onClick={() => setWeightUnit(u)} className={`px-3 text-xs font-bold cursor-pointer ${weightUnit === u ? 'bg-accent text-primary' : 'text-primary/60 hover:text-primary'}`}>{u}</button>
                    ))}
                  </div>
                </div>
              </div>
              <p className="min-w-[200px] flex-1 pb-1 text-[11px] leading-relaxed text-primary/60">
                Weight of <b className="text-primary">one piece</b> after it is packed (box, bubble wrap, cover). The courier and the shipping charge use this.
                {weight !== '' && (weightOk
                  ? <span className="block font-semibold text-sky-700">= {weightGrams.toLocaleString('en-IN')} g</span>
                  : <span className="block font-semibold text-red-600">Enter 1 g to 100 kg.</span>)}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-sky-200 bg-sky-50 p-3.5">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-primary"><Box className="h-3.5 w-3.5 text-sky-700" /> Packed size (cm)</span>
            <div className="mt-2 grid grid-cols-3 gap-3">
              {[['Length', lengthCm, setLengthCm, '20'], ['Width', widthCm, setWidthCm, '15'], ['Height', heightCm, setHeightCm, '5']].map(([label, val, set, ph]) => (
                <label key={label} className="block space-y-1">
                  <span className="text-[11px] font-semibold text-primary/70">{label}</span>
                  <div className="relative">
                    <input
                      type="number" min="0" max="500" step="0.1" inputMode="decimal"
                      value={val} onChange={(e) => set(e.target.value)} placeholder={ph}
                      className={`${inputCls} pr-9 font-mono ${dimOk(val) ? '' : 'border-red-400'}`}
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-primary/45">cm</span>
                  </div>
                </label>
              ))}
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-primary/60">
              Size of <b className="text-primary">one piece</b> after packing. The courier package size and the shipping charge are worked out from this. Leave all three empty to use the store default.
              {dimsPartial && <span className="block font-semibold text-red-600">Enter all three: length, width and height.</span>}
              {!dimsOk && <span className="block font-semibold text-red-600">Each value must be between 0.1 and 500 cm.</span>}
            </p>
          </div>
        </Card>

        <Card icon={<Palette className="h-4 w-4" />} title="Variants & details" hint={category ? `Options come from "${category}"${subObj ? ` and "${subObj.name}"` : ''}.` : 'Pick a category first to see its colours, sizes and details.'}>
          {!category ? (
            <p className="text-xs italic text-primary/45">Select a category above.</p>
          ) : !hasVariants ? (
            <p className="text-xs italic text-primary/45">This category has no variants. Add some in Categories if you need them.</p>
          ) : (
            <div className="space-y-5">
              {offered.specs.length > 0 && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {offered.specs.map((label) => (
                    <Field key={label} label={label}>
                      <input className={inputCls} value={specValues[label] || ''} onChange={(e) => setSpecValues((p) => ({ ...p, [label]: e.target.value }))} placeholder={label === 'Brand Name' ? 'e.g. Nike' : `Enter ${label.toLowerCase()}`} />
                    </Field>
                  ))}
                </div>
              )}

              {offered.options.length > 0 && (
                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-primary"><Ruler className="h-3.5 w-3.5 text-sky-700" /> Sizes / pack sizes available</p>
                  <div className="flex flex-wrap gap-2">
                    {offered.options.map((o) => (
                      <button key={o} type="button" onClick={() => setOptionPick((p) => ({ ...p, [o]: !p[o] }))} className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${optionPick[o] ? 'border-accent bg-accent/10 text-primary' : 'border-primary-light bg-primary-soft text-primary/60 hover:text-primary'}`}>
                        {optionPick[o] ? '✓ ' : ''}{o}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {offered.colors.length > 0 && (
                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-primary"><Palette className="h-3.5 w-3.5 text-primary" /> Colours available <span className="font-normal text-primary/45">(tick, then add photos of that colour)</span></p>
                  <div className="space-y-2">
                    {offered.colors.map((c) => {
                      const on = !!colorPick[c]
                      const files = colorFiles[c] || []
                      return (
                        <div key={c} className={`rounded-xl border p-3 ${on ? 'border-accent/50 bg-accent/10' : 'border-primary-light bg-cream'}`}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-primary">
                              <input type="checkbox" checked={on} onChange={(e) => setColorPick((p) => ({ ...p, [c]: e.target.checked }))} className="h-4 w-4 accent-accent cursor-pointer" />
                              {c}
                            </label>
                            {on && (
                              <label className="relative inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-primary-light bg-primary-soft px-2.5 py-1.5 text-[11px] font-semibold text-primary hover:bg-primary-light">
                                <ImagePlus className="h-3.5 w-3.5 text-primary" /> Add {c} photos
                                <input type="file" multiple accept="image/*" onChange={(e) => addColorFiles(c, e)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                              </label>
                            )}
                          </div>
                          {on && files.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap gap-2">
                              {files.map((f, i) => (
                                <div key={i} className="relative h-14 w-14 overflow-hidden rounded-lg border border-primary-light">
                                  <img src={f.preview} alt="" className="h-full w-full object-cover" />
                                  <button type="button" onClick={() => setColorFiles((p) => ({ ...p, [c]: p[c].filter((_, x) => x !== i) }))} className="absolute right-0.5 top-0.5 rounded-full bg-primary-soft p-0.5 text-primary hover:bg-red-600 cursor-pointer" aria-label="Remove photo"><X className="h-3 w-3" /></button>
                                </div>
                              ))}
                            </div>
                          )}
                          {on && files.length === 0 && editing && colorOrigIdx[c] !== undefined && colorOrigIdx[c] !== null && (
                            <p className="mt-1.5 text-[11px] text-primary/45">Keeping its current photo.</p>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>

        <button
          type="button"
          onClick={() => setFeatured((f) => !f)}
          className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left cursor-pointer ${featured ? 'border-accent/50 bg-accent/10' : 'border-primary-light bg-cream'}`}
        >
          <span className="flex items-center gap-2.5">
            <Star className={`h-4 w-4 ${featured ? 'fill-accent text-primary' : 'text-primary/45'}`} />
            <span>
              <span className="block text-sm font-bold text-primary">Featured product</span>
              <span className="block text-[11px] text-primary/45">Shown in the featured section on the home page.</span>
            </span>
          </span>
          <span className={`relative h-6 w-11 rounded-full transition ${featured ? 'bg-accent' : 'bg-primary/30'}`}>
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${featured ? 'left-[22px]' : 'left-0.5'}`} />
          </span>
        </button>
        <button type="submit" className="hidden" aria-hidden="true" />
      </form>
    </Modal>
  )
}

export default ProductFormModal
