import React, { useEffect, useState } from 'react'

// Shipping charge pill-box used by admin screens.
//   <ShippingCost kind="return" id={returnId} />   customer -> seller (reverse) charge
//   <ShippingCost kind="order"  id={orderId}  />   seller -> customer (forward) charge
// Source: Shypfy POST /data/v3/serviceability, via GET /api/auth/admin/{returns|orders}/:id/shipping-quote
const API = `${import.meta.env.VITE_APP_BASE_URL}/api/auth`
const inr = (n) => (n === null || n === undefined ? '-' : `₹${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)

const ShippingCost = ({ kind = 'return', id }) => {
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let off = false
    ;(async () => {
      setLoading(true)
      try {
        const res = await fetch(`${API}/admin/${kind === 'order' ? 'orders' : 'returns'}/${id}/shipping-quote`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
        })
        const j = await res.json()
        if (!res.ok) throw new Error(j.message || 'Could not fetch shipping charges')
        if (!off) { setData(j); setErr('') }
      } catch (e) {
        if (!off) setErr(e.message)
      } finally {
        if (!off) setLoading(false)
      }
    })()
    return () => { off = true }
  }, [kind, id])

  if (loading) return <div className="text-[11px] text-gray-400">Fetching courier charges...</div>
  if (err) return <div className="text-[11px] text-amber-700 bg-amber-50 border border-amber-100 rounded-lg p-2">Shipping charge unavailable: {err}</div>
  if (!data) return null

  return (
    <div className="border border-sky-100 bg-sky-50/60 rounded-xl p-3 space-y-1.5 text-xs">
      <div className="flex justify-between items-center">
        <span className="font-extrabold uppercase text-[10px] tracking-wider text-sky-700">
          {kind === 'order' ? 'Shipping cost (seller → customer)' : 'Return shipping cost (customer → seller)'}
        </span>
        <span className="font-black text-gray-900">{inr(data.total_shipping)}</span>
      </div>
      {data.packages.map((p) => (
        <div key={p.shipment_id || p.seller_key} className="flex flex-wrap justify-between gap-2 text-gray-600">
          <span>
            {p.seller_name || (p.seller_key === 'DEFAULT' ? 'AVG Mart' : `Seller #${p.seller_key}`)}: PIN {kind === 'order' ? `${p.from_pincode} → ${p.to_pincode}` : `${p.to_pincode} → ${p.from_pincode}`}
            {p.courier ? ` · ${p.courier}` : ''}
          </span>
          {p.serviceable && p.charge ? (
            <span className="font-bold text-gray-800" title={`Freight ${inr(p.charge.freight)} + fuel ${inr(p.charge.fuel)} + tax ${inr(p.charge.tax)}${p.charge.cod ? ` + COD ${inr(p.charge.cod)}` : ''}`}>
              {inr(p.charge.total)}
            </span>
          ) : (
            <span className="text-rose-600 font-bold">{p.error || 'Not serviceable'}</span>
          )}
        </div>
      ))}
      <div className="text-[10px] text-gray-400">Estimate from Shypfy rate card; the final invoice may differ slightly.</div>
    </div>
  )
}

export default ShippingCost
