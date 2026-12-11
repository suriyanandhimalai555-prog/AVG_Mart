import React, { useEffect, useState } from 'react'
import { Store, ShieldCheck, Phone, Mail, MapPin, Package, Tag, SlidersHorizontal, Star, CheckCircle2, Edit2, Trash2, Eye, Scale, Box } from 'lucide-react'
import Modal from '../../components/Modal'
import { stripIdx } from '../../utils/variants'

const Row = ({ label, children }) => (
  <div>
    <span className="block text-[11px] text-primary/60">{label}</span>
    <span className="text-sm font-semibold text-primary">{children}</span>
  </div>
)

const ProductViewModal = ({ product, meta = { isSellerProduct: false, sellerName: 'AVG MART Admin' }, onClose, onApprove, onEdit, onDelete }) => {
  const [active, setActive] = useState(0)
  useEffect(() => setActive(0), [product?.id])
  if (!product) return null

  const isApproved = Boolean(product.is_approved ?? product.isApproved)
  const featured = Boolean(product.is_featured ?? product.isFeatured)
  const original = Number(product.original_price ?? product.originalPrice ?? 0)
  const offer = Number(product.offer_price ?? product.offerPrice ?? 0)
  const branch = Number(product.branch_admin_price ?? product.branchAdminPrice ?? 0)
  const off = original > 0 && offer < original ? Math.round(((original - offer) / original) * 100) : 0
  const wg = Number(product.weight_grams ?? product.weightGrams)
  const weightLabel = Number.isFinite(wg) && wg >= 1 ? (wg >= 1000 ? `${+(wg / 1000).toFixed(3)} kg` : `${wg} g`) : null
  const dl = Number(product.length_cm ?? product.lengthCm)
  const dw = Number(product.width_cm ?? product.widthCm)
  const dh = Number(product.height_cm ?? product.heightCm)
  const sizeLabel = dl > 0 && dw > 0 && dh > 0 ? `${dl} × ${dw} × ${dh} cm` : null
  const gst = Number(product.gst_percent ?? product.gstPercent ?? 0)
  const hsn = product.hsn_code ?? product.hsnCode ?? ''
  const gstAmount = offer > 0 ? Math.round((offer - offer / (1 + gst / 100)) * 100) / 100 : 0
  const images = Array.isArray(product.images) ? product.images : []
  const specs = Array.isArray(product.sizes) ? product.sizes.map(stripIdx) : []

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      icon={<Eye className="h-4 w-4" />}
      title={product.name}
      subtitle={`#${product.id} · ${product.category}${product.subCategory || product.sub_category ? ` › ${product.subCategory || product.sub_category}` : ''}`}
      footer={
        <>
          <button onClick={() => onDelete(product)} className="mr-auto inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer">
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
          {!isApproved && onApprove && (
            <button onClick={() => onApprove(product.id)} className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-primary hover:bg-amber-300 cursor-pointer">
              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
            </button>
          )}
          <button onClick={() => onEdit(product)} className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-semibold text-sky-700 hover:bg-sky-400/20 cursor-pointer">
            <Edit2 className="h-3.5 w-3.5" /> Edit
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[320px_1fr]">
        {/* gallery */}
        <div className="space-y-2.5">
          <div className="aspect-square overflow-hidden rounded-2xl border border-primary-light bg-white">
            {images[active] ? <img src={images[active]} alt={product.name} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-xs text-primary/45">No image</div>}
          </div>
          {images.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {images.map((img, i) => (
                <button key={i} onClick={() => setActive(i)} className={`h-14 w-14 overflow-hidden rounded-lg border-2 cursor-pointer ${i === active ? 'border-accent' : 'border-transparent opacity-70 hover:opacity-100'}`}>
                  <img src={img} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* details */}
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.isSellerProduct ? 'border-sky-200 bg-sky-50 text-sky-700' : 'border-accent/50 bg-accent/10 text-primary'}`}>
              {meta.isSellerProduct ? <Store className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}
              {meta.isSellerProduct ? 'Seller added' : 'Admin added'}
            </span>
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${isApproved ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}`}>
              {isApproved ? 'Live on store' : 'Pending approval'}
            </span>
            {featured && <span className="inline-flex items-center gap-1 rounded-full border border-purple-200 bg-purple-50 px-2.5 py-0.5 text-[11px] font-semibold text-purple-700"><Star className="h-3 w-3 fill-purple-300" /> Featured</span>}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-primary-light bg-white p-3">
              <span className="block text-[11px] text-primary/60">Offer</span>
              <span className="font-mono text-base font-extrabold text-primary">₹{offer.toLocaleString('en-IN')}</span>
              {off > 0 && <span className="ml-1 text-[11px] font-semibold text-emerald-700">{off}% off</span>}
            </div>
            <div className="rounded-xl border border-primary-light bg-white p-3"><span className="block text-[11px] text-primary/60">MRP</span><span className="font-mono text-base font-bold text-primary">₹{original.toLocaleString('en-IN')}</span></div>
            <div className="rounded-xl border border-primary-light bg-white p-3"><span className="block text-[11px] text-primary/60">Branch</span><span className="font-mono text-base font-bold text-primary">₹{branch.toLocaleString('en-IN')}</span></div>
            <div className="rounded-xl border border-primary-light bg-white p-3"><span className="block text-[11px] text-primary/60">Stock</span><span className="flex items-center gap-1.5 font-mono text-base font-bold text-primary"><Package className="h-4 w-4 text-primary" />{product.count ?? 0}</span></div>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-primary-light bg-white px-3.5 py-2.5 text-sm">
            <Scale className="h-4 w-4 text-sky-700" />
            <span className="text-primary/60">Weight with packing:</span>
            {weightLabel ? <b className="text-primary">{weightLabel}</b> : <span className="font-semibold text-amber-700">Not set (shipping uses the default)</span>}
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-primary-light bg-white px-3.5 py-2.5 text-sm">
            <Box className="h-4 w-4 text-sky-700" />
            <span className="text-primary/60">Packed size (L × W × H):</span>
            {sizeLabel ? <b className="text-primary">{sizeLabel}</b> : <span className="font-semibold text-amber-700">Not set (shipping uses the default)</span>}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-primary-light bg-white px-3.5 py-2.5 text-sm">
              <span className="block text-[11px] text-primary/60">GST (included in price)</span>
              <b className="text-primary">{gst}%</b>
              {gst > 0 && <span className="ml-1.5 text-xs text-primary/60">₹{gstAmount.toLocaleString('en-IN')}</span>}
            </div>
            <div className="rounded-xl border border-primary-light bg-white px-3.5 py-2.5 text-sm">
              <span className="block text-[11px] text-primary/60">HSN code</span>
              {hsn ? <b className="font-mono tracking-wider text-primary">{hsn}</b> : <span className="font-semibold text-amber-700">Not set</span>}
            </div>
          </div>

          <div className="space-y-1.5">
            <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary/60"><Tag className="h-3.5 w-3.5 text-primary" /> Description</h4>
            <p className="rounded-xl border border-primary-light bg-white p-4 text-sm leading-relaxed text-primary whitespace-pre-line">{product.description || 'No description provided.'}</p>
          </div>

          {specs.length > 0 && (
            <div className="space-y-1.5">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary/60"><SlidersHorizontal className="h-3.5 w-3.5 text-primary" /> Variants & details</h4>
              <div className="flex flex-wrap gap-2">
                {specs.map((s, i) => <span key={i} className="rounded-lg border border-primary-light bg-white px-3 py-1 text-xs font-medium text-primary">{s}</span>)}
              </div>
            </div>
          )}

          <div className="space-y-3 rounded-xl border border-primary-light bg-white p-4">
            <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary/80"><Store className="h-3.5 w-3.5 text-sky-700" /> {meta.isSellerProduct ? 'Seller' : 'Source'}</h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Row label={meta.isSellerProduct ? 'Owner' : 'Created by'}>{meta.sellerName}</Row>
              {meta.storeName && <Row label="Store">{meta.storeName}</Row>}
              {meta.isSellerProduct && (
                <>
                  <Row label="Phone"><span className="inline-flex items-center gap-1.5 font-mono"><Phone className="h-3 w-3 text-emerald-700" />{meta.sellerPhone || 'Not provided'}</span></Row>
                  <Row label="Email"><span className="inline-flex items-center gap-1.5 break-all"><Mail className="h-3 w-3 text-amber-700" />{meta.sellerEmail || 'Not provided'}</span></Row>
                </>
              )}
            </div>
            {meta.isSellerProduct && (
              <div className="border-t border-primary-light pt-3">
                <span className="mb-0.5 flex items-center gap-1 text-[11px] text-primary/60"><MapPin className="h-3.5 w-3.5 text-sky-700" /> Pickup address</span>
                <span className="text-sm text-primary">{meta.sellerAddress || 'No address added for this seller'}</span>
              </div>
            )}
          </div>

          {(product.created_at || product.createdAt) && (
            <p className="text-xs text-primary/60">Created {new Date(product.created_at || product.createdAt).toLocaleString('en-IN')}</p>
          )}
        </div>
      </div>
    </Modal>
  )
}

export default ProductViewModal
