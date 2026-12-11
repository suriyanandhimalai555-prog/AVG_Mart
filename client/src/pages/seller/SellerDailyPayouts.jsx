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
    <div className="min-w-0 space-y-4 text-primary sm:space-y-6 sm:rounded-2xl sm:bg-cream sm:p-6 sm:shadow-sm lg:p-8">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-[#123A7A] to-primary p-5 text-white shadow-lg sm:rounded-3xl sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Money</p>
            <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight sm:mt-2 sm:text-4xl">Daily payouts</h1>
            <p className="mt-2 text-sm text-white/75">Your earnings are counted every day from 12:00 AM to 11:59 PM.</p>
            <button onClick={fetchMyPayouts} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-bold text-white ring-1 ring-white/15 hover:bg-white/20 cursor-pointer"><RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Refresh</button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:w-[460px]">
            {[['Received', inr(paid), 'text-emerald-300', ''], ['Pending', inr(pending), 'text-amber-300', ''], ['Days', payouts.length, 'text-white', 'col-span-2 sm:col-span-1']].map(([l, v, c, span]) => (
              <div key={l} className={`min-w-0 rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/10 ${span}`}>
                <p className={`break-words text-xl font-extrabold leading-tight ${c}`}>{v}</p>
                <p className="mt-1 text-xs font-medium text-white/75">{l}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {isLoading ? (
        <div className="animate-pulse rounded-2xl border border-primary-light bg-white py-24 text-center text-sm font-semibold text-primary">Loading your settlement statements...</div>
      ) : payouts.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border-2 border-dashed border-primary/20 bg-white p-8 sm:p-14 text-center"><Calendar className="mb-3 h-8 w-8 text-primary/30" /><p className="text-lg font-extrabold text-primary">No payout records yet</p><p className="mt-1 text-sm text-primary/60">Your daily earnings will appear here once you get orders.</p></div>
      ) : (
        <>
          {/* phones: one card per day */}
          <ul className="space-y-3 md:hidden">
            {pg.items.map((item, idx) => {
              const isPaid = item.payout_status === 'paid'
              return (
                <li key={`${item.payout_date}-${idx}`} className="space-y-3 rounded-2xl border border-primary-light bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex min-w-0 items-center gap-2 text-sm font-bold text-primary"><Wallet className="h-4 w-4 shrink-0 text-primary/45" />{fmtDate(item.payout_date)}</span>
                    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${isPaid ? 'bg-emerald-100 text-emerald-800 ring-emerald-200' : 'bg-amber-100 text-amber-800 ring-amber-200'}`}>{isPaid ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}{isPaid ? 'Payment done' : 'Pending'}</span>
                  </div>
                  <div className="flex items-end justify-between gap-3 border-t border-primary-soft pt-3">
                    <div><p className="text-[11px] text-primary/50">Orders</p><p className="text-sm font-semibold text-primary/80">{item.total_orders} order(s)</p></div>
                    <div className="text-right"><p className="text-[11px] text-primary/50">Earned</p><p className="inline-flex items-center break-all text-lg font-extrabold text-primary"><IndianRupee className="h-4 w-4" />{Number(item.earned_amount || 0).toLocaleString('en-IN')}</p></div>
                  </div>
                </li>
              )
            })}
          </ul>

          {/* tablets / desktop: table */}
          <div className="hidden overflow-x-auto rounded-2xl border border-primary-light bg-white shadow-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-primary-light bg-cream text-[11px] font-bold uppercase tracking-wider text-primary/60">
                <tr><th className="px-5 py-3.5">Date (12 AM - 11:59 PM)</th><th className="px-5 py-3.5 text-center">Orders</th><th className="px-5 py-3.5">Earned</th><th className="px-5 py-3.5 text-center">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-primary-soft">
                {pg.items.map((item, idx) => {
                  const isPaid = item.payout_status === 'paid'
                  return (
                    <tr key={`${item.payout_date}-${idx}`} className="hover:bg-cream/70">
                      <td className="whitespace-nowrap px-5 py-4 font-bold text-primary"><span className="inline-flex items-center gap-2"><Wallet className="h-4 w-4 text-primary/45" />{fmtDate(item.payout_date)}</span></td>
                      <td className="whitespace-nowrap px-5 py-4 text-center text-primary/70">{item.total_orders} order(s)</td>
                      <td className="whitespace-nowrap px-5 py-4"><span className="inline-flex items-center text-base font-extrabold text-primary"><IndianRupee className="h-4 w-4" />{Number(item.earned_amount || 0).toLocaleString('en-IN')}</span></td>
                      <td className="px-5 py-4 text-center"><span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ring-1 ${isPaid ? 'bg-emerald-100 text-emerald-800 ring-emerald-200' : 'bg-amber-100 text-amber-800 ring-amber-200'}`}>{isPaid ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}{isPaid ? 'Payment done' : 'Pending'}</span></td>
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
