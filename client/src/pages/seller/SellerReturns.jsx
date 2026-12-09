import React, { useEffect, useState, useCallback } from 'react'
import { toast } from 'react-hot-toast'

// Seller: items that customers are returning TO this seller.
// The seller confirms when the parcel has really arrived; the admin then releases the refund.
const API = `${import.meta.env.VITE_APP_BASE_URL}/api/auth`

const stage = (r) => {
  if (r.delivered_at) return { text: 'Received', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' }
  if (r.picked_at) return { text: 'On the way to you', cls: 'bg-blue-500/15 text-blue-300 border-blue-500/30' }
  return { text: 'Pickup from customer pending', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' }
}

const SellerReturns = () => {
  const token = localStorage.getItem('token')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`${API}/seller/returns`, { headers: { Authorization: `Bearer ${token}` } })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Failed to load returns')
      setRows(data)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    load()
  }, [load])

  const confirm = async (r) => {
    const note = window.prompt('Item received. Add a note about its condition (optional):', '')
    if (note === null) return
    setBusy(r.shipment_id)
    try {
      const res = await fetch(`${API}/seller/returns/${r.return_id}/received`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ note })
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || 'Could not confirm')
      toast.success(data.message)
      load()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-4 text-white">
      <h1 className="text-xl font-black">Returns to Receive</h1>
      <p className="text-xs text-gray-400">
        When a customer's return is approved, the courier collects it from them and delivers it to your pickup address.
        Confirm here once it arrives.
      </p>

      {loading ? (
        <p className="text-xs text-gray-400">Loading...</p>
      ) : rows.length === 0 ? (
        <p className="text-xs text-gray-400">No returns on the way.</p>
      ) : (
        rows.map((r) => {
          const st = stage(r)
          return (
            <div key={r.shipment_id} className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono font-bold">Return #{r.return_id} - Order {r.order_id}</span>
                <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase border ${st.cls}`}>{st.text}</span>
              </div>
              <div>
                {(r.items || []).map((i) => (
                  <div key={i.product_id} className="flex items-center gap-2 py-0.5">
                    {i.image && <img src={i.image} alt="" className="w-8 h-8 object-contain rounded bg-white" />}
                    <span className="font-bold">{i.name}</span>
                    <span className="text-gray-400">x{i.quantity}</span>
                  </div>
                ))}
              </div>
              <div className="text-gray-300"><b>Return reason:</b> {r.reason}{r.comment ? ` - "${r.comment}"` : ''}</div>
              <div className="text-gray-400">
                Coming from: {[r.pickup?.city, r.pickup?.state, r.pickup?.pin].filter(Boolean).join(', ')}
                {r.tracking_id && <> - Tracking: <span className="font-mono font-bold text-gray-200">{r.tracking_id}</span></>}
                {r.courier_status && <> - Courier: {r.courier_status}</>}
              </div>
              {r.seller_confirmed_at && (
                <div className="text-emerald-300">
                  You confirmed receipt on {new Date(r.seller_confirmed_at).toLocaleString('en-IN')}
                  {r.seller_note ? ` - "${r.seller_note}"` : ''}
                </div>
              )}
              {!r.delivered_at && r.booking_status !== 'cancelled' && (
                <button
                  disabled={busy === r.shipment_id}
                  onClick={() => confirm(r)}
                  className="mt-1 text-[10px] font-extrabold uppercase tracking-wider px-3 py-2 rounded-lg bg-lime-accent text-royal-dark cursor-pointer disabled:opacity-50"
                >
                  I received this item
                </button>
              )}
            </div>
          )
        })
      )}
    </div>
  )
}

export default SellerReturns
