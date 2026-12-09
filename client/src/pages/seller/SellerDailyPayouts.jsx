import React, { useState, useEffect } from 'react'
import { IndianRupee, RefreshCw, Calendar, CheckCircle2, Clock, Wallet } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Pagination, { usePagination } from '../../components/Pagination'

const fmtDate = (d) => {
  if (!d) return ''
  const o = new Date(d)
  return isNaN(o.getTime()) ? d : o.toLocaleDateString('en-GB')
}

const SellerDailyPayouts = () => {
  const [payouts, setPayouts] = useState([])
  const [isLoading, setIsLoading] = useState(true)

  const fetchMyPayouts = async () => {
    setIsLoading(true)
    try {
      const token = localStorage.getItem('token')
      const baseUrl = import.meta.env.VITE_APP_BASE_URL || 'http://localhost:5000'
      const response = await fetch(`${baseUrl}/api/seller/my-payouts`, { method: 'GET', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } })
      if (!response.ok) throw new Error('Failed to fetch payout ledger.')
      const data = await response.json()
      setPayouts(data.payouts || [])
    } catch (error) {
      console.error('Error loading daily payouts:', error)
      toast.error('Failed to load your payout ledger.')
    } finally {
      setIsLoading(false)
    }
  }
  useEffect(() => { fetchMyPayouts() }, [])

  const pg = usePagination(payouts, { size: 10 })
  const sum = (arr) => arr.reduce((n, p) => n + Number(p.earned_amount || 0), 0)
  const paid = sum(payouts.filter((p) => p.payout_status === 'paid'))
  const pending = sum(payouts.filter((p) => p.payout_status !== 'paid'))
  const inr = (n) => `₹${n.toLocaleString('en-IN')}`

  return (
    <div className="space-y-6 text-slate-800 rounded-2xl bg-slate-50 p-6 shadow-sm sm:p-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-lime-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-300">Money</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Daily payouts</h1>
            <p className="mt-2 text-sm text-slate-300">Your earnings are counted every day from 12:00 AM to 11:59 PM.</p>
            <button onClick={fetchMyPayouts} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-bold text-white ring-1 ring-white/15 hover:bg-white/20 cursor-pointer"><RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Refresh</button>
          </div>
          <div className="grid grid-cols-3 gap-3 lg:w-[460px]">
            {[['Days', payouts.length, 'text-white'], ['Received', inr(paid), 'text-lime-300'], ['Pending', inr(pending), 'text-amber-300']].map(([l, v, c]) => (
              <div key={l} className="rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/10"><p className={`truncate text-xl font-extrabold leading-none ${c}`}>{v}</p><p className="mt-1.5 text-xs font-medium text-slate-300">{l}</p></div>
            ))}
          </div>
        </div>
      </section>

      {isLoading ? (
        <div className="animate-pulse rounded-2xl border border-slate-200 bg-white py-24 text-center text-sm font-semibold text-lime-700">Loading your settlement statements...</div>
      ) : payouts.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border-2 border-dashed border-slate-300 bg-white p-14 text-center"><Calendar className="mb-3 h-8 w-8 text-slate-300" /><p className="text-lg font-extrabold text-slate-900">No payout records yet</p><p className="mt-1 text-sm text-slate-500">Your daily earnings will appear here once you get orders.</p></div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr><th className="px-5 py-3.5">Date (12 AM - 11:59 PM)</th><th className="px-5 py-3.5 text-center">Orders</th><th className="px-5 py-3.5">Earned</th><th className="px-5 py-3.5 text-center">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pg.items.map((item, idx) => {
                  const isPaid = item.payout_status === 'paid'
                  return (
                    <tr key={`${item.payout_date}-${idx}`} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4 font-bold text-slate-900"><span className="inline-flex items-center gap-2"><Wallet className="h-4 w-4 text-slate-400" />{fmtDate(item.payout_date)}</span></td>
                      <td className="px-5 py-4 text-center text-slate-600">{item.total_orders} order(s)</td>
                      <td className="px-5 py-4"><span className="inline-flex items-center text-base font-extrabold text-slate-900"><IndianRupee className="h-4 w-4" />{Number(item.earned_amount || 0).toLocaleString('en-IN')}</span></td>
                      <td className="px-5 py-4 text-center"><span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ring-1 ${isPaid ? 'bg-lime-100 text-lime-800 ring-lime-200' : 'bg-amber-100 text-amber-800 ring-amber-200'}`}>{isPaid ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}{isPaid ? 'Payment done' : 'Pending'}</span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Pagination pg={pg} label="days" />
        </>
      )}
    </div>
  )
}
export default SellerDailyPayouts
