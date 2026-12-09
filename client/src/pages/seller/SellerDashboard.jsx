import React, { useEffect, useState } from 'react'
import { IndianRupee, Package, ShoppingBag, Truck, Users, ShoppingCart } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Pagination, { usePagination } from '../../components/Pagination'

const pill = (s) => {
  const v = String(s || '').toLowerCase()
  if (v.includes('deliver')) return 'bg-lime-100 text-lime-800 ring-lime-200'
  if (v.includes('dispatch') || v.includes('ship')) return 'bg-sky-100 text-sky-800 ring-sky-200'
  if (v.includes('cancel') || v.includes('reject')) return 'bg-rose-100 text-rose-700 ring-rose-200'
  return 'bg-amber-100 text-amber-800 ring-amber-200'
}

const SellerDashboard = () => {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    (async () => {
      try {
        const token = localStorage.getItem('token')
        const response = await fetch(`${import.meta.env.VITE_APP_BASE_URL}/api/seller/dashboard-stats`, { headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } })
        const result = await response.json()
        if (!response.ok) throw new Error(result.message || 'Failed to fetch dashboard metrics')
        setData(result)
      } catch (error) {
        toast.error(error.message)
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  const orders = data?.recentOrders || []
  const pg = usePagination(orders, { size: 8 })
  const s = data?.stats || {}

  if (loading) return <div className="animate-pulse rounded-2xl border border-slate-200 bg-white py-28 text-center text-sm font-semibold text-lime-700">Loading your dashboard...</div>

  const cards = [
    { label: 'Total sales', value: s.totalSales || '₹0', icon: IndianRupee, tone: 'bg-lime-100 text-lime-700' },
    { label: 'Total orders', value: s.totalOrders || '0', icon: ShoppingBag, tone: 'bg-sky-100 text-sky-700' },
    { label: 'Live products', value: s.activeProducts || '0', icon: Package, tone: 'bg-violet-100 text-violet-700' },
    { label: 'Pending shipments', value: s.pendingShipments || '0', icon: Truck, tone: 'bg-amber-100 text-amber-700' },
    { label: 'Referrals', value: s.totalReferrals || '0', icon: Users, tone: 'bg-emerald-100 text-emerald-700' }
  ]

  return (
    <div className="space-y-6 text-slate-800 rounded-2xl bg-slate-50 p-6 shadow-sm sm:p-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-lime-400/20 blur-3xl" />
        <div className="relative">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-300">Seller panel</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Merchant dashboard</h1>
          <p className="mt-2 text-sm text-slate-300">Your sales, orders and shipments at a glance.</p>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cards.map((c) => (
          <div key={c.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${c.tone}`}><c.icon className="h-5 w-5" /></span>
            <div className="min-w-0"><p className="truncate text-xl font-extrabold leading-none text-slate-900">{c.value}</p><p className="mt-1 text-[11px] font-medium text-slate-500">{c.label}</p></div>
          </div>
        ))}
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4"><ShoppingCart className="h-4 w-4 text-lime-600" /><h2 className="text-sm font-extrabold text-slate-900">Recent fulfilment queue</h2></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr><th className="px-5 py-3">Order</th><th className="px-5 py-3">Buyer</th><th className="px-5 py-3">Item</th><th className="px-5 py-3">Amount</th><th className="px-5 py-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.length > 0 ? pg.items.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-mono text-xs font-bold text-lime-700">{o.id}</td>
                  <td className="px-5 py-3.5 text-slate-700">{o.customer}</td>
                  <td className="px-5 py-3.5 text-slate-700">{o.product}</td>
                  <td className="px-5 py-3.5 font-bold text-slate-900">{o.amount}</td>
                  <td className="px-5 py-3.5"><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ring-1 ${pill(o.status)}`}>{o.status}</span></td>
                </tr>
              )) : <tr><td colSpan="5" className="px-5 py-12 text-center text-sm text-slate-400">No recent orders found.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      {orders.length > 0 && <Pagination pg={pg} sizes={[8, 16, 32]} label="orders" />}
    </div>
  )
}
export default SellerDashboard
