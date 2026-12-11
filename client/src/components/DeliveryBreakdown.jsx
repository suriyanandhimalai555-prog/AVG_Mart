import React from 'react'
import { ArrowRight, Box, Clock, Package, Scale, Truck } from 'lucide-react'

const money = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })
const weightText = (g) => {
  const n = Number(g)
  if (!Number.isFinite(n) || n <= 0) return null
  return n >= 1000 ? `${+(n / 1000).toFixed(2)} kg` : `${Math.round(n)} g`
}

const Chip = ({ icon: Icon, children }) => (
  <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-white px-2 py-1 text-[10px] font-bold text-gray-600 ring-1 ring-gray-200">
    <Icon className="h-3 w-3 shrink-0 text-gray-400" />
    <span className="truncate">{children}</span>
  </span>
)

/** Items in the order: picture, name, quantity, price and the GST that is included in it. */
export const OrderItems = ({ quote }) => {
  const items = (quote?.packages || []).flatMap((p) => p.items || [])
  if (!items.length) return null
  return (
    <div className="space-y-2.5">
      <p className="text-[10px] font-extrabold uppercase tracking-wider text-gray-500">
        Items ({items.reduce((n, i) => n + Number(i.quantity || 1), 0)})
      </p>
      <ul className="space-y-2.5">
        {items.map((i, idx) => (
          <li key={`${i.name}-${idx}`} className="flex items-start gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gray-100 bg-gray-50">
              {i.image ? <img src={i.image} alt="" loading="lazy" className="h-full w-full object-contain" /> : <Package className="h-5 w-5 text-gray-300" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 break-words text-xs font-bold leading-snug text-gray-900">{i.name}</span>
              <span className="mt-0.5 block text-[11px] text-gray-500">
                Qty {i.quantity}{i.size ? ` · ${i.size}` : ''}
                {Number(i.price) > 0 ? ` · ₹${money(i.price)} each` : ''}
              </span>
              {Number(i.gst_percent) > 0 && (
                <span className="block text-[10px] text-gray-400">GST {i.gst_percent}% included · ₹{money(i.gst_included)}</span>
              )}
            </span>
            <span className="shrink-0 text-xs font-black text-gray-900">₹{money(i.line_total)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Delivery charge: one card per seller package, with route, size, weight, courier and the charge parts. */
const DeliveryBreakdown = ({ quote, loading, error, ready, charge }) => (
  <div className="rounded-2xl border border-gray-100 bg-gray-50/70 p-3.5 sm:p-4">
    <div className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-gray-500">
        <Truck className="h-3.5 w-3.5 text-accent" /> Delivery charge breakdown
      </span>
      {ready && <span className="text-sm font-black text-gray-900">₹{money(charge)}</span>}
    </div>

    {loading && <p className="mt-2 text-[11px] text-gray-400">Calculating shipping charges...</p>}
    {!loading && error && <p className="mt-2 text-[11px] font-medium text-amber-700">{error}</p>}
    {!loading && !quote && !error && <p className="mt-2 text-[11px] text-gray-400">Select a delivery address to see shipping charges.</p>}

    {!loading && quote?.packages?.map((p, idx) => {
      const c = p.charge || {}
      const parts = [
        ['Freight', c.freight],
        ['Fuel surcharge', c.fuel],
        ['COD fee', c.cod],
        ['Tax', c.tax],
      ].filter(([, v]) => Number(v) > 0)
      const d = p.dimensions_cm
      const wt = weightText(p.weight_grams)
      return (
        <div key={p.seller_key ?? idx} className="mt-3 space-y-2.5 border-t border-gray-200/70 pt-3 first:mt-3">
          <div className="flex items-start justify-between gap-3">
            <span className="min-w-0 flex-1 truncate text-xs font-extrabold text-gray-900">{p.seller_name}</span>
            {p.serviceable && p.charge
              ? <span className="shrink-0 text-xs font-black text-gray-900">₹{money(p.charge.total)}</span>
              : <span className="shrink-0 text-xs font-black text-rose-600">Not serviceable</span>}
          </div>

          {/* route: pickup -> drop (stacks neatly on narrow screens) */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl bg-white p-2.5 ring-1 ring-gray-100">
            <div className="min-w-0">
              <span className="block text-[9px] font-extrabold uppercase tracking-wider text-gray-400">Pickup</span>
              <span className="block truncate text-xs font-bold text-gray-900">{p.from_pincode}</span>
              {p.from_city && <span className="block truncate text-[10px] capitalize text-gray-500">{p.from_city}</span>}
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-accent" />
            <div className="min-w-0 text-right">
              <span className="block text-[9px] font-extrabold uppercase tracking-wider text-gray-400">Drop</span>
              <span className="block truncate text-xs font-bold text-gray-900">{p.to_pincode}</span>
              {p.to_city && <span className="block truncate text-[10px] capitalize text-gray-500">{p.to_city}</span>}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {wt && <Chip icon={Scale}>{wt}</Chip>}
            {d?.length > 0 && <Chip icon={Box}>{d.length} × {d.width} × {d.height} cm</Chip>}
            {p.courier && <Chip icon={Truck}>{p.courier}</Chip>}
            {p.eta_days && p.eta_days[0] != null && <Chip icon={Clock}>{p.eta_days[0] === p.eta_days[1] ? `${p.eta_days[0]} days` : `${p.eta_days[0]}-${p.eta_days[1]} days`}</Chip>}
          </div>

          {parts.length > 0 && (
            <dl className="space-y-1 text-[11px] text-gray-500">
              {parts.map(([label, v]) => (
                <div key={label} className="flex justify-between gap-3">
                  <dt>{label}</dt>
                  <dd className="font-semibold text-gray-700">₹{money(v)}</dd>
                </div>
              ))}
            </dl>
          )}

          {!p.serviceable && p.error && <p className="break-words text-[11px] font-medium text-rose-600">{p.error}</p>}
        </div>
      )
    })}

    {quote && !loading && (
      <p className="mt-3 text-[10px] leading-relaxed text-gray-400">
        {ready
          ? 'This delivery charge is added to your order total.'
          : 'Delivery charge could not be calculated for this address. Please choose another address.'}
      </p>
    )}
  </div>
)

export default DeliveryBreakdown
