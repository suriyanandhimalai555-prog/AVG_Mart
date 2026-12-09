import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { Check, X, Package, CheckCircle2, XCircle, Clock, Search, Store, IndianRupee, RefreshCw } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Pagination, { usePagination } from '../../components/Pagination'

const API_REQUESTS_URL = `${import.meta.env.VITE_APP_BASE_URL}/api/stock-requests/stock-requests`
const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`

const BADGE = {
  Approved: { cls: 'bg-lime-100 text-lime-800 ring-lime-200', icon: <CheckCircle2 className="h-3.5 w-3.5" />, text: 'Approved' },
  Rejected: { cls: 'bg-red-100 text-red-700 ring-red-200', icon: <XCircle className="h-3.5 w-3.5" />, text: 'Rejected' },
  Pending: { cls: 'bg-amber-100 text-amber-800 ring-amber-200', icon: <Clock className="h-3.5 w-3.5" />, text: 'Pending review' }
}

const RequestStockBranch = () => {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [status, setStatus] = useState('all')
  const [query, setQuery] = useState('')
  const token = localStorage.getItem('token')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(API_REQUESTS_URL, { headers: { Authorization: `Bearer ${token}` } })
      if (!res.ok) throw new Error('Could not load stock requests.')
      const data = await res.json()
      setRequests(Array.isArray(data) ? data : [])
    } catch (err) {
      toast.error(err.message || 'Network error while loading stock requests.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => { load() }, [load])

  const decide = async (id, verdict) => {
    setBusyId(id)
    const t = toast.loading(`Marking request as ${verdict.toLowerCase()}...`)
    try {
      const res = await fetch(`${API_REQUESTS_URL}/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: verdict })
      })
      if (!res.ok) throw new Error('The server did not accept this change.')
      toast.success(`Request #STK-${id} ${verdict.toLowerCase()}.`, { id: t })
      load()
    } catch (err) {
      toast.error(err.message || 'Network error.', { id: t })
    } finally {
      setBusyId(null)
    }
  }

  const stats = useMemo(() => {
    const s = { Pending: 0, Approved: 0, Rejected: 0, pendingValue: 0 }
    requests.forEach((r) => {
      if (s[r.status] !== undefined) s[r.status] += 1
      if (r.status === 'Pending') s.pendingValue += Number(r.total_amount || 0)
    })
    return s
  }, [requests])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return requests.filter((r) => {
      if (status !== 'all' && r.status !== status) return false
      if (!q) return true
      return [r.id, r.branch_name, r.product_name, r.category].some((v) => String(v || '').toLowerCase().includes(q))
    })
  }, [requests, status, query])

  const pg = usePagination(filtered, { size: 10, resetOn: [status, query] })

  return (
    <div className="min-h-screen space-y-6 text-slate-800">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-lime-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-300">Catalog</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Branch stock requests</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">Branches ask for stock here. Check the quantity and cost, then approve or reject.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:w-[520px]">
            {[['Pending', stats.Pending, 'text-amber-300'], ['Approved', stats.Approved, 'text-lime-300'], ['Rejected', stats.Rejected, 'text-rose-300'], ['Awaiting value', inr(stats.pendingValue), 'text-white']].map(([l, v, c]) => (
              <div key={l} className="rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/10 backdrop-blur">
                <p className={`truncate text-2xl font-extrabold leading-none ${c}`}>{v}</p>
                <p className="mt-1.5 text-xs font-medium text-slate-300">{l}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by branch, product, category or ticket number..." className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm placeholder:text-slate-400 focus:border-lime-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-lime-200" />
        </div>
        <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1">
          {[['all', 'All', requests.length], ['Pending', 'Pending', stats.Pending], ['Approved', 'Approved', stats.Approved], ['Rejected', 'Rejected', stats.Rejected]].map(([v, l, n]) => (
            <button key={v} onClick={() => setStatus(v)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${status === v ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-800'}`}>
              {l}<span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] ${status === v ? 'bg-lime-200 text-lime-900' : 'bg-slate-200 text-slate-600'}`}>{n}</span>
            </button>
          ))}
        </div>
        <button onClick={load} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </section>

      {loading ? (
        <div className="animate-pulse rounded-2xl border border-slate-200 bg-white py-24 text-center text-sm font-semibold text-lime-700">Loading stock requests...</div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border-2 border-dashed border-slate-300 bg-white p-14 text-center">
          <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-lime-50 text-lime-600"><Package className="h-8 w-8" /></span>
          <p className="text-lg font-extrabold text-slate-900">{requests.length === 0 ? 'No stock requests yet' : 'Nothing matches these filters'}</p>
          <p className="mt-1 text-sm text-slate-500">{requests.length === 0 ? 'Requests from branches will show up here.' : 'Try a different search or status.'}</p>
        </div>
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3">Ticket</th><th className="px-5 py-3">Branch</th><th className="px-5 py-3">Product</th>
                    <th className="px-5 py-3">Quantity</th><th className="px-5 py-3 text-right">Total cost</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pg.items.map((r) => {
                    const b = BADGE[r.status]
                    return (
                      <tr key={r.id} className="transition hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-5 py-4 font-mono text-xs font-bold text-lime-700">#STK-{r.id}</td>
                        <td className="px-5 py-4"><span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800"><Store className="h-3.5 w-3.5 text-slate-500" />{r.branch_name || 'Unknown branch'}</span></td>
                        <td className="px-5 py-4">
                          <p className="font-bold text-slate-900">{r.product_name || 'Deleted product'}</p>
                          <p className="text-[11px] text-slate-500"><span className="font-semibold capitalize">{r.category || '—'}</span> · rate {inr(parseFloat(r.branch_admin_price || 0))} / unit</p>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 font-mono font-bold text-slate-800">{r.requested_count} units</td>
                        <td className="whitespace-nowrap px-5 py-4 text-right font-mono font-extrabold text-slate-900"><IndianRupee className="mr-0.5 inline h-3.5 w-3.5" />{parseFloat(r.total_amount || 0).toLocaleString('en-IN')}</td>
                        <td className="px-5 py-4">{b ? <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${b.cls}`}>{b.icon}{b.text}</span> : <span className="text-xs text-slate-400">{r.status}</span>}</td>
                        <td className="px-5 py-4 text-right">
                          {r.status === 'Pending' ? (
                            <div className="flex justify-end gap-2">
                              <button disabled={busyId === r.id} onClick={() => decide(r.id, 'Approved')} className="inline-flex items-center gap-1 rounded-lg bg-lime-400 px-3 py-2 text-xs font-extrabold text-slate-900 hover:bg-lime-300 disabled:opacity-50 cursor-pointer"><Check className="h-3.5 w-3.5 stroke-[3]" /> Approve</button>
                              <button disabled={busyId === r.id} onClick={() => decide(r.id, 'Rejected')} className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-extrabold text-red-600 hover:bg-red-100 disabled:opacity-50 cursor-pointer"><X className="h-3.5 w-3.5 stroke-[3]" /> Reject</button>
                            </div>
                          ) : <span className="text-xs font-semibold text-slate-400">Settled</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <Pagination pg={pg} label="requests" />
        </>
      )}
    </div>
  )
}

export default RequestStockBranch
