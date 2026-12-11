import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { toast } from 'react-hot-toast'
import { Undo2, Search, RefreshCw, User, Truck, MapPin, Package, IndianRupee, ArrowRight, CheckCircle2, AlertTriangle } from 'lucide-react'
import ShippingCost from '../ShippingCost'
import Modal from '../../components/Modal'
import Pagination, { usePagination } from '../../components/Pagination'

// Admin: return requests.
//   requested -> [Approve / Reject]
//   approved  -> courier collects from the CUSTOMER and delivers to the SELLER (package cards below)
//   picked_up -> on its way to the seller
//   reverse_delivered -> the item reached the seller  -> [Refund]
//   received / refund_pending / refunded ...
const API = `${import.meta.env.VITE_APP_BASE_URL}/api/auth`

const STATUS_STYLE = {
  requested: 'bg-amber-100 text-amber-800 ring-amber-200',
  approved: 'bg-sky-100 text-sky-800 ring-sky-200',
  picked_up: 'bg-sky-100 text-sky-800 ring-sky-200',
  reverse_delivered: 'bg-teal-100 text-teal-800 ring-teal-200',
  received: 'bg-indigo-100 text-indigo-800 ring-indigo-200',
  refund_pending: 'bg-orange-100 text-orange-800 ring-orange-200',
  refund_failed: 'bg-rose-100 text-rose-700 ring-rose-200',
  refunded: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  rejected: 'bg-primary-soft text-primary/70 ring-primary-light',
  cancelled: 'bg-primary-soft text-primary/70 ring-primary-light'
}
const STATUS_LABEL = { reverse_delivered: 'delivered to seller', picked_up: 'picked up from customer' }
const label = (s) => STATUS_LABEL[s] || String(s || '').replace(/_/g, ' ')
const cap = (s) => label(s).replace(/^./, (c) => c.toUpperCase())

const Address = ({ title, a, tone }) => (
  <div className="min-w-[220px] flex-1 rounded-2xl border border-primary-light bg-cream p-3.5">
    <p className={`mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${tone}`}><MapPin className="h-3.5 w-3.5" />{title}</p>
    <p className="font-bold text-primary">{a?.name}</p>
    <p className="text-primary/70">{a?.address}</p>
    <p className="text-primary/70">{[a?.city, a?.state, a?.pin].filter(Boolean).join(', ')}</p>
    <p className="text-primary/70">Phone: {a?.phone}</p>
  </div>
)

const AdminReturns = () => {
  const token = localStorage.getItem('token')
  const [rows, setRows] = useState([])
  const [filter, setFilter] = useState('')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  // one popup for every confirm / prompt: { title, message, field, checkbox, confirmText, tone, onOk }
  const [dlg, setDlg] = useState(null)
  const [dlgText, setDlgText] = useState('')
  const [dlgCheck, setDlgCheck] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`${API}/admin/returns${filter ? `?status=${filter}` : ''}`, { headers: { Authorization: `Bearer ${token}` } })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Failed to load returns')
      setRows(Array.isArray(data) ? data : [])
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }, [filter, token])

  useEffect(() => { load() }, [load])

  const act = async (row, action, extra = {}) => {
    setBusyId(row.id)
    try {
      const res = await fetch(`${API}/admin/returns/${row.id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...extra })
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || 'Action failed')
      const rf = data.refund
      toast.success(rf?.status === 'failed' ? `Saved, but refund failed: ${rf.error}` : data.message || 'Updated', { duration: 6000 })
      load()
    } catch (err) {
      toast.error(err.message, { duration: 6000 })
    } finally {
      setBusyId(null)
    }
  }

  const ask = (cfg) => { setDlgText(''); setDlgCheck(cfg.checkbox?.default ?? true); setDlg(cfg) }
  const closeDlg = () => setDlg(null)
  const okDlg = () => {
    if (dlg.field && !dlgText.trim()) return toast.error(`${dlg.field.label} is required.`)
    const run = dlg.onOk
    const val = { text: dlgText.trim(), checked: dlgCheck }
    setDlg(null)
    run(val)
  }

  const reject = (row) => ask({ title: 'Reject this return?', message: 'The customer will see this reason.', field: { label: 'Reason for rejecting', placeholder: 'e.g. Item was used / outside return window' }, confirmText: 'Reject return', tone: 'danger', onOk: ({ text }) => act(row, 'reject', { admin_note: text }) })
  const approve = (row) => ask({ title: 'Approve this return?', message: 'A courier pickup from the customer will be booked, to be delivered to the seller.', confirmText: 'Approve return', onOk: () => act(row, 'approve') })
  const refund = (row) => ask({
    title: 'Refund the customer',
    message: row.refund_method === 'manual' ? 'It will be queued for a manual UPI payout.' : `₹${row.refund_amount} will be refunded to the customer's original payment method now.`,
    checkbox: { label: 'The item is in sellable condition — add it back to stock', default: true },
    confirmText: 'Refund now', tone: 'green',
    onOk: ({ checked }) => act(row, 'mark_received', { restock: checked })
  })
  const paid = (row) => ask({ title: 'Mark UPI refund as paid', message: `You paid ₹${row.refund_amount} to ${row.payout_upi}.`, field: { label: 'UPI / UTR reference', placeholder: 'e.g. 4128xxxxxxxx' }, confirmText: 'Mark paid', tone: 'green', onOk: ({ text }) => act(row, 'mark_refund_paid', { reference: text }) })
  const setTracking = (row, ship) => ask({ title: 'Reverse pickup tracking id', message: 'Paste the tracking id from the Shypfy dashboard.', field: { label: 'Tracking id', placeholder: 'e.g. SHP123456789' }, confirmText: 'Save tracking id', onOk: ({ text }) => act(row, 'set_tracking', { shipment_id: ship.id, tracking_id: text }) })
  const sellerReceived = (row, ship) => ask({ title: 'Seller received the package?', message: 'This marks the package as received by the seller and unlocks the refund.', confirmText: 'Yes, received', tone: 'green', onOk: () => act(row, 'mark_seller_received', { shipment_id: ship.id }) })

  const Btn = ({ onClick, children, tone = 'dark', row }) => (
    <button
      disabled={busyId === row.id}
      onClick={onClick}
      className={`rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer disabled:opacity-50 ${tone === 'danger' ? 'border-red-200 bg-red-50 text-red-600 hover:bg-red-100' : tone === 'green' ? 'border-accent bg-accent text-primary hover:bg-accent/90' : 'border-primary bg-primary text-white hover:bg-primary/90'}`}
    >
      {children}
    </button>
  )

  const showPackages = (r) => !['requested', 'rejected', 'cancelled'].includes(r.status)

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? rows.filter((r) => [r.id, r.order_id, r.customer, r.email, r.reason].some((v) => String(v || '').toLowerCase().includes(q))) : rows
  }, [rows, query])
  const pg = usePagination(shown, { size: 5, resetOn: [filter, query] })

  const open = rows.filter((r) => ['requested', 'approved', 'picked_up', 'reverse_delivered', 'refund_pending', 'refund_failed'].includes(r.status)).length
  const needsAction = rows.filter((r) => ['requested', 'reverse_delivered', 'refund_failed', 'refund_pending'].includes(r.status)).length
  const refundValue = rows.filter((r) => r.status === 'refunded').reduce((n, r) => n + Number(r.refund_amount || 0), 0)

  return (
    <div className="min-h-screen space-y-6 text-primary">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-[#123A7A] to-primary p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Orders & Shipping</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Returns & refunds</h1>
            <p className="mt-2 text-sm leading-relaxed text-white/75">Approve returns, follow the courier from customer to seller, then refund the customer.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:w-[540px]">
            {[['All returns', rows.length, 'text-white'], ['Open', open, 'text-sky-300'], ['Need action', needsAction, 'text-amber-300'], ['Refunded', `₹${refundValue.toLocaleString('en-IN')}`, 'text-emerald-300']].map(([l, v, c]) => (
              <div key={l} className="rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/10 backdrop-blur"><p className={`truncate text-2xl font-extrabold leading-none ${c}`}>{v}</p><p className="mt-1.5 text-xs font-medium text-white/75">{l}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-primary-light bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-primary/45" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by return id, order id, customer, email or reason..." className="w-full rounded-xl border border-primary-light bg-cream py-2.5 pl-10 pr-3.5 text-sm placeholder:text-primary/45 focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent/30" />
        </div>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-xl border border-primary-light bg-white px-3.5 py-2.5 text-sm font-semibold capitalize text-primary/80 focus:border-accent focus:outline-none cursor-pointer">
          <option value="">All statuses</option>
          {Object.keys(STATUS_STYLE).map((s) => <option key={s} value={s}>{cap(s)}</option>)}
        </select>
        <button onClick={load} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-primary-light bg-white px-4 py-2.5 text-xs font-bold text-primary/80 hover:bg-cream disabled:opacity-60 cursor-pointer"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
      </section>

      {loading ? (
        <div className="animate-pulse rounded-2xl border border-primary-light bg-white py-24 text-center text-sm font-semibold text-primary">Loading returns...</div>
      ) : shown.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border-2 border-dashed border-primary/20 bg-white p-14 text-center">
          <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/10 text-primary"><Undo2 className="h-8 w-8" /></span>
          <p className="text-lg font-extrabold text-primary">{rows.length === 0 ? 'No return requests' : 'Nothing matches these filters'}</p>
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {pg.items.map((r) => {
              const ships = r.shipments || []
              const deliveredAll = ships.length > 0 && ships.every((s) => s.delivered_at)
              return (
                <article key={r.id} className="space-y-4 rounded-3xl border border-primary-light bg-white p-5 text-sm shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-mono text-base font-extrabold text-primary">Return #{r.id} <span className="font-sans font-semibold text-primary/45">·</span> Order {r.order_id}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-primary/60"><User className="h-3.5 w-3.5" />{r.customer || 'Customer'} ({r.email || '-'}) · {new Date(r.created_at).toLocaleString('en-IN')} · <b className="text-primary/80">{r.payment_id === 'CASH_ON_DELIVERY' ? 'COD' : 'Prepaid'}</b></p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ${STATUS_STYLE[r.status] || 'bg-primary-soft text-primary/70 ring-primary-light'}`}>{cap(r.status)}</span>
                  </div>

                  <div className="space-y-2 rounded-2xl bg-cream p-3">
                    {(r.items || []).map((i) => (
                      <div key={i.product_id} className="flex items-center gap-3">
                        <img src={i.image} alt="" className="h-11 w-11 shrink-0 rounded-xl border border-primary-light bg-white object-contain" />
                        <span className="font-bold text-primary">{i.name}</span>
                        <span className="text-primary/60">×{i.quantity} @ ₹{i.price}</span>
                      </div>
                    ))}
                  </div>

                  <p className="text-primary/80">
                    <b>Reason:</b> {r.reason}{r.comment ? ` — "${r.comment}"` : ''}
                    {r.status === 'rejected' && r.admin_note ? <span className="mt-1 block text-rose-700"><b>Rejected:</b> {r.admin_note}</span> : null}
                  </p>

                  {showPackages(r) && (
                    <div className="space-y-3">
                      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary/60"><Truck className="h-4 w-4" /> Reverse pickup · customer <ArrowRight className="h-3.5 w-3.5" /> seller</p>
                      {ships.length === 0 && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
                          <span className="flex items-center gap-2 font-semibold text-amber-800"><AlertTriangle className="h-4 w-4" /> No reverse pickup has been created for this return yet.</span>
                          {r.status === 'approved' && <Btn row={r} onClick={() => act(r, 'retry_pickup')}>Create pickup</Btn>}
                        </div>
                      )}
                      <ShippingCost kind="return" id={r.id} />
                      {ships.map((s) => (
                        <div key={s.id} className="space-y-3 rounded-2xl border border-primary-light p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="flex items-center gap-2 font-extrabold text-primary"><Package className="h-4 w-4 text-primary/45" />
                              {s.seller_key === 'DEFAULT' ? 'AVG Mart stock' : `Seller #${s.seller_key}`}
                              <span className="font-medium text-primary/60">— {(s.items || []).map((i) => `${i.name} ×${i.quantity}`).join(', ')}</span>
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              {s.tracking_id && <span className="rounded-lg bg-primary-soft px-2.5 py-1 font-mono text-xs font-bold text-primary">{s.tracking_id}</span>}
                              <span className="rounded-full border border-primary-light bg-white px-2.5 py-1 text-[11px] font-bold capitalize text-primary/80">{s.delivered_at ? 'delivered to seller' : s.picked_at ? 'picked up from customer' : String(s.booking_status || '').replace(/_/g, ' ')}</span>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-3">
                            <Address title="Pickup from customer" a={s.pickup} tone="text-emerald-700" />
                            <Address title="Deliver to seller" a={s.drop_to} tone="text-sky-700" />
                          </div>
                          {s.courier_status && <p className="text-primary/60">Courier status: <b className="text-primary">{s.courier_status}</b></p>}
                          {s.error && !s.tracking_id && (
                            <div className="break-words rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-700">
                              Pickup not booked automatically: {s.error}
                              <p className="mt-1 text-rose-600">Book it in the Shypfy dashboard using the pickup/drop details above, then click "Enter tracking id".</p>
                            </div>
                          )}
                          {s.seller_confirmed_at && (
                            <p className="flex items-center gap-1.5 text-emerald-700"><CheckCircle2 className="h-4 w-4" />Receipt confirmed by {s.confirmed_by === 'seller' ? 'the seller' : s.confirmed_by === 'admin' ? 'admin' : 'courier'} on {new Date(s.seller_confirmed_at).toLocaleString('en-IN')}{s.seller_note ? ` — "${s.seller_note}"` : ''}</p>
                          )}
                          {['approved', 'picked_up'].includes(r.status) && !s.delivered_at && (
                            <div className="flex flex-wrap gap-2">
                              {['failed', 'manual_needed', 'pending'].includes(s.booking_status) && <Btn row={r} onClick={() => act(r, 'retry_pickup')}>Retry booking</Btn>}
                              {s.booking_status !== 'cancelled' && <Btn row={r} onClick={() => setTracking(r, s)}>{s.tracking_id ? 'Change tracking id' : 'Enter tracking id'}</Btn>}
                              <Btn row={r} tone="green" onClick={() => sellerReceived(r, s)}>Seller received</Btn>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-primary-soft pt-4">
                    <div>
                      <p className="flex items-center gap-1 text-base font-extrabold text-primary"><IndianRupee className="h-4 w-4" />Refund {Number(r.refund_amount).toLocaleString('en-IN')}
                        <span className="ml-1 text-sm font-medium text-primary/60">{r.refund_method === 'manual' ? `→ UPI ${r.payout_upi}` : '→ original payment method (Razorpay)'}</span>
                        {(r.refunds || []).map((f) => <span key={f.id} className="ml-2 rounded bg-primary-soft px-1.5 py-0.5 text-[11px] font-semibold text-primary/70">{f.status}{f.error ? `: ${f.error}` : ''}</span>)}
                      </p>
                      {['approved', 'picked_up'].includes(r.status) && !deliveredAll && <p className="mt-0.5 text-xs text-primary/60">Refund unlocks after the item reaches the seller.</p>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {r.status === 'requested' && (<><Btn row={r} onClick={() => approve(r)}>Approve</Btn><Btn row={r} tone="danger" onClick={() => reject(r)}>Reject</Btn></>)}
                      {r.status === 'approved' && (<><Btn row={r} onClick={() => act(r, 'mark_picked_up')}>Picked up</Btn><Btn row={r} tone="danger" onClick={() => reject(r)}>Reject</Btn></>)}
                      {r.status === 'reverse_delivered' && <Btn row={r} tone="green" onClick={() => refund(r)}>Refund customer</Btn>}
                      {r.status === 'refund_failed' && <Btn row={r} onClick={() => act(r, 'retry_refund')}>Retry refund</Btn>}
                      {r.status === 'refund_pending' && <Btn row={r} onClick={() => paid(r)}>Mark UPI paid</Btn>}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
          <Pagination pg={pg} sizes={[5, 10, 20]} label="returns" />
        </>
      )}

      <Modal
        open={!!dlg}
        onClose={closeDlg}
        size="sm"
        title={dlg?.title || ''}
        footer={dlg && (
          <>
            <button onClick={closeDlg} className="rounded-xl bg-primary-soft px-4 py-2.5 text-xs font-semibold text-primary/80 hover:bg-primary-light cursor-pointer">Cancel</button>
            <button onClick={okDlg} className={`rounded-xl px-5 py-2.5 text-xs font-extrabold cursor-pointer ${dlg.tone === 'danger' ? 'bg-red-600 text-white hover:bg-red-500' : dlg.tone === 'green' ? 'bg-accent text-primary hover:bg-accent/90' : 'bg-primary text-white hover:bg-primary/90'}`}>{dlg.confirmText || 'Confirm'}</button>
          </>
        )}
      >
        {dlg && (
          <div className="space-y-4">
            {dlg.message && <p className="text-sm leading-relaxed text-primary/70">{dlg.message}</p>}
            {dlg.field && (
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-primary/80">{dlg.field.label} *</span>
                <input autoFocus value={dlgText} onChange={(e) => setDlgText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && okDlg()} placeholder={dlg.field.placeholder} className="w-full rounded-xl border border-primary-light bg-white px-3.5 py-2.5 text-sm text-primary placeholder:text-primary/45 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30" />
              </label>
            )}
            {dlg.checkbox && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-primary-light bg-cream p-3 text-sm text-primary/80">
                <input type="checkbox" checked={dlgCheck} onChange={(e) => setDlgCheck(e.target.checked)} className="mt-0.5 h-4 w-4 accent-accent" />
                {dlg.checkbox.label}
              </label>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}

export default AdminReturns
