import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { Clock, Truck, CheckCircle2, User, Mail, Phone, MapPin, Package, ArrowRight, Eye, Search, RefreshCw, ShoppingBag, CalendarDays } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Modal from '../../components/Modal'
import Pagination, { usePagination } from '../../components/Pagination'

const BASE = import.meta.env.VITE_APP_BASE_URL

const stageOf = (status) => {
  const s = String(status || '').toLowerCase()
  if (s.includes('deliver')) return 'delivered'
  if (s.includes('dispatch')) return 'dispatched'
  return 'preparing'
}
const STAGE = {
  preparing: { label: 'Preparing', cls: 'bg-amber-100 text-amber-800 ring-amber-200', dot: 'bg-amber-500', icon: <Clock className="h-3.5 w-3.5" /> },
  dispatched: { label: 'Dispatched', cls: 'bg-sky-100 text-sky-800 ring-sky-200', dot: 'bg-sky-500', icon: <Truck className="h-3.5 w-3.5" /> },
  delivered: { label: 'Delivered', cls: 'bg-lime-100 text-lime-800 ring-lime-200', dot: 'bg-lime-500', icon: <CheckCircle2 className="h-3.5 w-3.5" /> }
}

const normItems = (data) => {
  if (!data) return []
  if (Array.isArray(data)) return data
  if (typeof data === 'string') {
    try { const p = JSON.parse(data); return Array.isArray(p) ? p : [p] } catch { return data.split(',').map((i) => ({ name: i.trim(), qty: 1 })) }
  }
  return []
}
const amountOf = (o) => Number(String(o.total ?? o.totalPrice ?? o.total_price ?? 0).replace(/[^0-9.]/g, '')) || 0
const totalOf = (o) => (String(o.total || '').trim().startsWith('₹') ? o.total : `₹${amountOf(o).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)
const fmtInput = (d) => { if (!d) return ''; const [y, m, day] = d.split('-'); return `${day}/${m}/${y}` }

const inputCls = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-lime-500 focus:outline-none focus:ring-2 focus:ring-lime-200'

const CustomerOrders = () => {
  const token = localStorage.getItem('token')
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [stage, setStage] = useState('all')

  const [itemsOrder, setItemsOrder] = useState(null)
  const [addressOrder, setAddressOrder] = useState(null)
  const [selected, setSelected] = useState(null)
  const [chosen, setChosen] = useState('')
  const [inputDate, setInputDate] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`${BASE}/api/auth/admin/orders`, { headers: { Authorization: `Bearer ${token}` } })
      if (!res.ok) throw new Error('Failed to load customer orders.')
      const data = await res.json()
      setOrders(Array.isArray(data) ? data : [])
    } catch (err) {
      toast.error(err.message || 'Network error. Could not load orders.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => { load() }, [load])

  const openTracker = (o) => { setSelected(o); setChosen(o.status || 'Preparing for Dispatch'); setInputDate('') }

  const saveStatus = async () => {
    if (!selected) return
    const st = stageOf(chosen)
    if ((st === 'dispatched' || st === 'delivered') && !inputDate) {
      return toast.error(st === 'dispatched' ? 'Pick the expected arrival date.' : 'Pick the delivery date.')
    }
    const now = new Date().toLocaleString('en-GB')
    const payload = { status: chosen }
    if (st === 'dispatched') { payload.dispatchedDate = now; payload.expectedDelivery = fmtInput(inputDate) }
    else if (st === 'delivered') payload.deliveredDate = fmtInput(inputDate)
    else payload.preparingDate = selected.timeline?.preparingDate || now

    setSaving(true)
    const t = toast.loading('Updating order...')
    try {
      const res = await fetch(`${BASE}/api/auth/admin/orders/${selected.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload)
      })
      if (!res.ok) throw new Error('The server did not save the change.')
      setOrders((prev) => prev.map((o) => (o.id === selected.id ? {
        ...o,
        status: chosen,
        timeline: {
          ...o.timeline,
          preparingDate: payload.preparingDate || o.timeline?.preparingDate,
          dispatchedDate: payload.dispatchedDate || o.timeline?.dispatchedDate,
          deliveredDate: payload.deliveredDate || o.timeline?.deliveredDate,
          expectedDelivery: payload.expectedDelivery || o.timeline?.expectedDelivery
        }
      } : o)))
      toast.success(`Order ${selected.id} is now ${chosen}.`, { id: t })
      setSelected(null)
    } catch (err) {
      toast.error(err.message || 'Network error while updating.', { id: t })
    } finally {
      setSaving(false)
    }
  }

  const counts = useMemo(() => {
    const c = { preparing: 0, dispatched: 0, delivered: 0 }
    orders.forEach((o) => { c[stageOf(o.status)] += 1 })
    return c
  }, [orders])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return orders.filter((o) => {
      if (stage !== 'all' && stageOf(o.status) !== stage) return false
      if (!q) return true
      return [o.id, o.customer, o.user_name, o.userName, o.email, o.user_email, o.phone, o.user_phone, o.address]
        .some((v) => String(v || '').toLowerCase().includes(q))
    })
  }, [orders, stage, query])

  const pg = usePagination(filtered, { size: 10, resetOn: [stage, query] })
  const revenue = orders.reduce((n, o) => n + amountOf(o), 0)

  return (
    <div className="min-h-screen space-y-6 text-slate-800">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-lime-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-300">Orders & Shipping</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Customer orders</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">Check what each customer bought, where it goes, and move the order from preparing to delivered.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:w-[520px]">
            {[['Orders', orders.length, 'text-white'], ['Preparing', counts.preparing, 'text-amber-300'], ['Dispatched', counts.dispatched, 'text-sky-300'], ['Delivered', counts.delivered, 'text-lime-300']].map(([l, v, c]) => (
              <div key={l} className="rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/10 backdrop-blur"><p className={`text-3xl font-extrabold leading-none ${c}`}>{v}</p><p className="mt-1.5 text-xs font-medium text-slate-300">{l}</p></div>
            ))}
          </div>
        </div>
        <p className="relative mt-5 text-xs text-slate-400">Total order value: <b className="text-lime-300">₹{revenue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</b></p>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by order id, customer, phone, email or address..." className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm placeholder:text-slate-400 focus:border-lime-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-lime-200" />
        </div>
        <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1">
          {[['all', 'All', orders.length], ['preparing', 'Preparing', counts.preparing], ['dispatched', 'Dispatched', counts.dispatched], ['delivered', 'Delivered', counts.delivered]].map(([v, l, n]) => (
            <button key={v} onClick={() => setStage(v)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${stage === v ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-800'}`}>
              {l}<span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] ${stage === v ? 'bg-lime-200 text-lime-900' : 'bg-slate-200 text-slate-600'}`}>{n}</span>
            </button>
          ))}
        </div>
        <button onClick={load} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
      </section>

      {loading ? (
        <div className="animate-pulse rounded-2xl border border-slate-200 bg-white py-24 text-center text-sm font-semibold text-lime-700">Loading orders...</div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border-2 border-dashed border-slate-300 bg-white p-14 text-center">
          <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-lime-50 text-lime-600"><ShoppingBag className="h-8 w-8" /></span>
          <p className="text-lg font-extrabold text-slate-900">{orders.length === 0 ? 'No orders yet' : 'No order matches these filters'}</p>
        </div>
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3">Order</th><th className="px-5 py-3">Customer</th><th className="px-5 py-3">Delivery address</th>
                    <th className="px-5 py-3">Products</th><th className="px-5 py-3 text-right">Total</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pg.items.map((o) => {
                    const items = normItems(o.items)
                    const st = STAGE[stageOf(o.status)]
                    return (
                      <tr key={o.id} className="align-top transition hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-5 py-4 font-mono text-xs font-bold text-lime-700">{o.id}</td>
                        <td className="px-5 py-4">
                          <p className="flex items-center gap-1.5 font-bold text-slate-900"><User className="h-3.5 w-3.5 text-slate-400" />{o.customer || o.user_name || o.userName || 'Customer'}</p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500"><Mail className="h-3 w-3" />{o.email || o.user_email || 'No email'}</p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500"><Phone className="h-3 w-3" />{o.phone || o.user_phone || 'No phone'}</p>
                        </td>
                        <td className="px-5 py-4">
                          <button onClick={() => setAddressOrder(o)} className="group flex w-full max-w-[240px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left hover:border-lime-400 hover:bg-white cursor-pointer">
                            <MapPin className="h-4 w-4 shrink-0 text-emerald-600" />
                            <span className="line-clamp-2 flex-1 text-xs text-slate-600">{o.address || 'No address'}</span>
                            <Eye className="h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-lime-600" />
                          </button>
                        </td>
                        <td className="px-5 py-4">
                          {items.length ? (
                            <button onClick={() => setItemsOrder(o)} className="group flex max-w-[220px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left hover:border-lime-400 hover:bg-white cursor-pointer">
                              <Package className="h-4 w-4 shrink-0 text-slate-400" />
                              <span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold text-slate-800">{items[0]?.name || items[0]?.product_name || 'View items'}</span><span className="block text-[11px] text-slate-500">{items.length > 1 ? `+ ${items.length - 1} more` : '1 item'}</span></span>
                              <Eye className="h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-lime-600" />
                            </button>
                          ) : <span className="text-xs text-slate-400">No items</span>}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-right font-mono font-extrabold text-slate-900">{totalOf(o)}</td>
                        <td className="whitespace-nowrap px-5 py-4"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${st.cls}`}>{st.icon}{o.status || st.label}</span></td>
                        <td className="whitespace-nowrap px-5 py-4 text-right"><button onClick={() => openTracker(o)} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer">Update <ArrowRight className="h-3.5 w-3.5" /></button></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <Pagination pg={pg} label="orders" />
        </>
      )}

      {/* items */}
      <Modal open={!!itemsOrder} onClose={() => setItemsOrder(null)} size="md" icon={<Package className="h-4 w-4" />} title={itemsOrder ? `Items in order ${itemsOrder.id}` : ''} subtitle="What the customer bought"
        footer={itemsOrder && <div className="mr-auto text-sm text-slate-500">Order total <b className="ml-1 font-mono text-base text-slate-900">{totalOf(itemsOrder)}</b></div>}>
        <div className="space-y-3">
          {itemsOrder && normItems(itemsOrder.items).map((p, i) => {
            const size = String(p.selected_size || p.size || '').split('__imgIdx:')[0].trim()
            return (
              <div key={i} className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                {p.image ? <img src={p.image} alt="" className="h-16 w-16 shrink-0 rounded-xl border border-slate-200 bg-white object-cover" /> : <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-400"><Package className="h-6 w-6" /></span>}
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-slate-900">{p.name || p.product_name || 'Item'}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="rounded-full bg-white px-2 py-0.5 font-bold text-slate-800 ring-1 ring-slate-200">Qty {p.qty || p.quantity || 1}</span>
                    {size && <span className="rounded-full bg-lime-100 px-2 py-0.5 font-bold text-lime-800">Size {size}</span>}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </Modal>

      {/* address */}
      <Modal open={!!addressOrder} onClose={() => setAddressOrder(null)} size="sm" icon={<MapPin className="h-4 w-4" />} title="Delivery address" subtitle={addressOrder ? `Order ${addressOrder.id}` : ''}
        footer={<button onClick={() => setAddressOrder(null)} className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer">Close</button>}>
        {addressOrder && (
          <div className="space-y-4">
            <p className="select-all rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">{addressOrder.address || 'No address given.'}</p>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Recipient</p><p className="font-bold text-slate-900">{addressOrder.customer || 'Unknown'}</p></div>
              <div><p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Phone</p><p className="font-bold text-slate-900">{addressOrder.phone || 'None'}</p></div>
            </div>
          </div>
        )}
      </Modal>

      {/* status */}
      <Modal open={!!selected} onClose={() => setSelected(null)} busy={saving} size="md" icon={<Truck className="h-4 w-4" />} title={selected ? `Update order ${selected.id}` : ''} subtitle="The customer sees this on their tracking page"
        footer={<>
          <button disabled={saving} onClick={() => setSelected(null)} className="rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer">Cancel</button>
          <button disabled={saving} onClick={saveStatus} className="rounded-xl bg-lime-400 px-5 py-2.5 text-xs font-extrabold text-slate-900 hover:bg-lime-300 disabled:opacity-50 cursor-pointer">{saving ? 'Saving...' : 'Save & notify customer'}</button>
        </>}>
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-2">
              {[['Preparing for Dispatch', 'preparing'], ['Dispatched', 'dispatched'], ['Delivered', 'delivered']].map(([val, key]) => {
                const on = stageOf(chosen) === key
                return (
                  <button key={val} onClick={() => { setChosen(val); setInputDate('') }} className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 px-2 py-3 text-xs font-bold cursor-pointer ${on ? 'border-lime-400 bg-lime-50 text-lime-900' : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'}`}>
                    {STAGE[key].icon}{STAGE[key].label}
                  </button>
                )
              })}
            </div>
            {(stageOf(chosen) === 'dispatched' || stageOf(chosen) === 'delivered') && (
              <label className="block space-y-1.5">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700"><CalendarDays className="h-3.5 w-3.5 text-lime-600" />{stageOf(chosen) === 'dispatched' ? 'Expected arrival date *' : 'Delivery date *'}</span>
                <input type="date" value={inputDate} onChange={(e) => setInputDate(e.target.value)} className={`${inputCls} max-w-xs`} />
              </label>
            )}
            <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Saved tracking dates</p>
              {[['Preparing', selected.timeline?.preparingDate, <Clock key="a" className="h-4 w-4 text-amber-500" />], ['Dispatched', selected.timeline?.dispatchedDate, <Truck key="b" className="h-4 w-4 text-sky-500" />], ['Delivered', selected.timeline?.deliveredDate, <CheckCircle2 key="c" className="h-4 w-4 text-lime-600" />]].map(([l, v, ic]) => (
                <p key={l} className="flex items-center gap-2 text-slate-600">{ic}<span className="w-24">{l}</span><b className={v ? 'text-slate-900' : 'font-medium text-slate-400'}>{v || 'Not tracked'}</b></p>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default CustomerOrders
