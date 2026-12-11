import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { ShoppingCart, IndianRupee, Clock, Truck, CheckCircle2, ArrowRight, RefreshCw, AlertTriangle } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Pagination, { usePagination } from '../../components/Pagination'

const BASE = import.meta.env.VITE_APP_BASE_URL

const norm = (s) => {
  const v = String(s || '').toLowerCase()
  if (v.includes('deliver')) return 'delivered'
  if (v.includes('dispatch')) return 'dispatched'
  return 'preparing'
}
const STATUS = {
  preparing: { label: 'Preparing', pill: 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100', dot: 'bg-amber-400' },
  dispatched: { label: 'Dispatched', pill: 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100', dot: 'bg-sky-400' },
  delivered: { label: 'Delivered', pill: 'bg-emerald-50 text-emerald-800 border-emerald-200 cursor-default', dot: 'bg-emerald-500' }
}
const amount = (o) => {
  const n = Number(String(o.total ?? o.total_price ?? 0).replace(/[^0-9.]/g, ''))
  return Number.isFinite(n) ? n : 0
}
const inr = (n) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const formatDate = (raw) => {
  if (!raw) return 'Recent order'
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return String(raw)
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
}

const Items = ({ data, wrap = false }) => {
  let list = []
  if (Array.isArray(data)) list = data
  else if (typeof data === 'string') {
    try { const p = JSON.parse(data); list = Array.isArray(p) ? p : [p] } catch { return <span className="text-primary/70">{data}</span> }
  }
  if (!list.length) return <span className="text-primary/45">No items listed</span>
  return (
    <div className={wrap ? 'space-y-1' : 'max-w-xs space-y-0.5'}>
      {list.map((p, i) => {
        if (!p || typeof p !== 'object') return <div key={i} className="text-primary/60">{String(p)}</div>
        const size = p.selected_size || p.size
        return (
          <div key={i} className={`text-xs text-primary/70 ${wrap ? 'break-words' : 'truncate'}`}>
            <b className="font-semibold text-primary">{p.qty || p.quantity || 1}×</b> {p.name || p.product_name || 'Item'}{size ? ` (${String(size).split('__imgIdx:')[0]})` : ''}
          </div>
        )
      })}
    </div>
  )
}

const Dashboard = () => {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const token = localStorage.getItem('token')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`${BASE}/api/auth/admin/orders`, { headers: { Authorization: `Bearer ${token}` } })
      if (!res.ok) throw new Error('Could not load orders from the server.')
      const data = await res.json()
      setOrders(Array.isArray(data) ? data : data.orders || [])
    } catch (e) {
      setOrders([])
      setError(e.message || 'Could not connect to the server.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => { load() }, [load])

  const advance = async (order) => {
    const cur = norm(order.status)
    if (cur === 'delivered') return
    const next = cur === 'preparing' ? 'Dispatched' : 'Delivered'
    try {
      const res = await fetch(`${BASE}/api/auth/orders/${order.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: next })
      })
      if (!res.ok) throw new Error('Server refused the status change.')
      setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status: next } : o)))
      toast.success(`Order marked ${next.toLowerCase()}.`)
    } catch (e) {
      toast.error(e.message || 'Could not update the order.')
    }
  }

  const { counts, revenue } = useMemo(() => {
    const c = { preparing: 0, dispatched: 0, delivered: 0 }
    let r = 0
    orders.forEach((o) => { c[norm(o.status)] += 1; r += amount(o) })
    return { counts: c, revenue: r }
  }, [orders])

  const total = orders.length
  const pg = usePagination(orders, { size: 10 })
  const pct = (n) => (total ? Math.round((n / total) * 100) : 0)

  const stats = [
    { title: 'Total orders', value: total.toLocaleString('en-IN'), icon: <ShoppingCart className="h-5 w-5" />, tone: 'bg-primary text-white' },
    { title: 'Revenue', value: inr(revenue), icon: <IndianRupee className="h-5 w-5" />, tone: 'bg-accent text-primary' },
    { title: 'Preparing', value: counts.preparing, icon: <Clock className="h-5 w-5" />, tone: 'bg-amber-100 text-amber-700' },
    { title: 'Dispatched', value: counts.dispatched, icon: <Truck className="h-5 w-5" />, tone: 'bg-sky-100 text-sky-700' },
    { title: 'Delivered', value: counts.delivered, icon: <CheckCircle2 className="h-5 w-5" />, tone: 'bg-emerald-100 text-emerald-700' }
  ]

  return (
    <div className="min-w-0 space-y-4 text-primary sm:min-h-screen sm:space-y-6 sm:rounded-2xl sm:bg-cream sm:p-6 sm:shadow-sm lg:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Overview</p>
          <h2 className="mt-1 text-xl font-extrabold tracking-tight text-primary sm:text-3xl">Store dashboard</h2>
          <p className="mt-1 text-sm text-primary/60">Sales, delivery progress and the latest customer orders at a glance.</p>
        </div>
        <button onClick={load} disabled={loading} className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-primary-light bg-white px-4 py-2.5 text-xs font-bold text-primary/80 shadow-sm hover:bg-primary-light disabled:opacity-60 cursor-pointer sm:w-auto">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 lg:grid-cols-5">
        {stats.map((s, i) => (
          <div
            key={s.title}
            className={`flex min-w-0 items-center gap-3 rounded-2xl border border-primary-light bg-white p-3.5 shadow-sm sm:flex-col sm:items-start sm:justify-between sm:gap-5 sm:p-4 ${
              i === 1 ? 'order-first col-span-2 sm:col-span-4 lg:order-none lg:col-span-1' : ''
            }`}
          >
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${s.tone}`}>{s.icon}</span>
            <div className="min-w-0">
              <p className="break-words text-lg font-extrabold leading-tight tracking-tight text-primary sm:text-2xl">{s.value}</p>
              <p className="mt-0.5 text-xs font-medium text-primary/60">{s.title}</p>
            </div>
          </div>
        ))}
      </div>

      {total > 0 && (
        <div className="rounded-2xl border border-primary-light bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="text-sm font-extrabold text-primary">Order progress</h3>
            <span className="text-xs text-primary/60">{pct(counts.delivered)}% delivered</span>
          </div>
          <div className="flex h-3 overflow-hidden rounded-full bg-primary-soft">
            <div className="bg-emerald-500" style={{ width: `${pct(counts.delivered)}%` }} />
            <div className="bg-sky-400" style={{ width: `${pct(counts.dispatched)}%` }} />
            <div className="bg-amber-400" style={{ width: `${pct(counts.preparing)}%` }} />
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-primary/70">
            {Object.entries(STATUS).reverse().map(([k, v]) => (
              <span key={k} className="inline-flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${v.dot}`} />{v.label} · {counts[k]}</span>
            ))}
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-primary-light bg-white shadow-sm">
        <div className="flex flex-col gap-1 border-b border-primary-soft px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h3 className="text-base font-extrabold text-primary">Recent customer orders</h3>
            <p className="text-xs text-primary/60">Tap a status badge to move the order to its next step.</p>
          </div>
          <span className="text-xs font-semibold text-primary/45">{total} order{total === 1 ? '' : 's'}</span>
        </div>

        {loading ? (
          <div className="animate-pulse py-20 text-center font-mono text-xs uppercase tracking-wider text-primary">Loading orders...</div>
        ) : total === 0 ? (
          <div className="py-20 text-center text-sm text-primary/45">{error ? 'Orders could not be loaded.' : 'No orders yet.'}</div>
        ) : (
          <>
          <ul className="divide-y divide-primary-soft md:hidden">
            {pg.items.map((o) => {
              const st = norm(o.status)
              const cfg = STATUS[st]
              const raw = String(o.total ?? o.total_price ?? '')
              return (
                <li key={o.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-all font-mono text-xs font-bold text-primary">#{o.id}</p>
                      <p className="mt-0.5 break-words text-sm font-extrabold text-primary">{o.customer || 'Customer'}</p>
                    </div>
                    <p className="shrink-0 text-right text-[11px] leading-snug text-primary/55">{formatDate(o.created_at)}</p>
                  </div>
                  <div className="rounded-xl bg-cream p-3"><Items data={o.items} wrap /></div>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-primary/45">Total</p>
                      <p className="font-mono text-base font-extrabold text-primary">{raw.startsWith('₹') ? raw : inr(amount(o))}</p>
                    </div>
                    <button
                      onClick={() => advance(o)}
                      disabled={st === 'delivered'}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-[11px] font-bold transition cursor-pointer ${cfg.pill}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
                      {o.status || cfg.label}
                      {st !== 'delivered' && <ArrowRight className="h-3 w-3 opacity-60" />}
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="bg-cream text-[11px] font-bold uppercase tracking-wider text-primary/60">
                  <th className="px-5 py-3">Order</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Items</th>
                  <th className="px-5 py-3 text-right">Total</th>
                  <th className="px-5 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-primary-soft text-sm">
                {pg.items.map((o) => {
                  const st = norm(o.status)
                  const cfg = STATUS[st]
                  const raw = String(o.total ?? o.total_price ?? '')
                  return (
                    <tr key={o.id} className="transition hover:bg-cream/70">
                      <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs font-bold text-primary">{o.id}</td>
                      <td className="whitespace-nowrap px-5 py-3.5 font-semibold text-primary">{o.customer || 'Customer'}</td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs text-primary/60">{formatDate(o.created_at)}</td>
                      <td className="px-5 py-3.5"><Items data={o.items} /></td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right font-mono font-bold text-primary">{raw.startsWith('₹') ? raw : inr(amount(o))}</td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-center">
                        <button
                          onClick={() => advance(o)}
                          disabled={st === 'delivered'}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${cfg.pill}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
                          {o.status || cfg.label}
                          {st !== 'delivered' && <ArrowRight className="h-3 w-3 opacity-60" />}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>
      <Pagination pg={pg} label="orders" />
    </div>
  )
}

export default Dashboard
