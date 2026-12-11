import React, { useEffect, useState } from 'react'
import { IndianRupee, Package, ShoppingBag, Truck, Users, ShoppingCart } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Pagination, { usePagination } from '../../components/Pagination'

const pill = (s) => {
  const v = String(s || '').toLowerCase()
  if (v.includes('deliver')) return 'bg-emerald-100 text-emerald-800 ring-emerald-200'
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

  if (loading) return <div className="animate-pulse rounded-2xl border border-primary-light bg-white py-28 text-center text-sm font-semibold text-primary">Loading your dashboard...</div>

  const cards = [
    { label: 'Total sales', value: s.totalSales || '₹0', icon: IndianRupee, tone: 'bg-accent/20 text-primary', wide: true },
    { label: 'Total orders', value: s.totalOrders || '0', icon: ShoppingBag, tone: 'bg-sky-100 text-sky-700' },
    { label: 'Live products', value: s.activeProducts || '0', icon: Package, tone: 'bg-violet-100 text-violet-700' },
    { label: 'Pending shipments', value: s.pendingShipments || '0', icon: Truck, tone: 'bg-amber-100 text-amber-700' },
    { label: 'Referrals', value: s.totalReferrals || '0', icon: Users, tone: 'bg-emerald-100 text-emerald-700' }
  ]

  return (
    // no extra box / padding on phones (the layout already pads the page) so nothing gets squeezed
    <div className="min-w-0 space-y-4 text-primary sm:space-y-6 sm:rounded-2xl sm:bg-cream sm:p-6 sm:shadow-sm lg:p-8">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-[#123A7A] to-primary p-5 text-white shadow-lg sm:rounded-3xl sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-accent sm:text-xs">Seller panel</p>
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight sm:mt-2 sm:text-4xl">Merchant dashboard</h1>
          <p className="mt-1.5 text-sm text-white/75 sm:mt-2">Your sales, orders and shipments at a glance.</p>
        </div>
      </section>

      {/* stat cards: Total sales spans the full row on phones so the amount is never cut off */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((c) => (
          <div
            key={c.label}
            className={`flex min-w-0 items-center gap-3 rounded-2xl border border-primary-light bg-white p-3.5 shadow-sm sm:p-4 ${c.wide ? 'col-span-2 sm:col-span-1' : ''}`}
          >
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:h-11 sm:w-11 ${c.tone}`}><c.icon className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="break-words text-xl font-extrabold leading-tight text-primary">{c.value}</p>
              <p className="mt-0.5 text-[11px] font-medium leading-snug text-primary/60">{c.label}</p>
            </div>
          </div>
        ))}
      </div>

      <section className="overflow-hidden rounded-2xl border border-primary-light bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-primary-soft px-4 py-3.5 sm:px-5 sm:py-4">
          <ShoppingCart className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-extrabold text-primary">Recent fulfilment queue</h2>
        </div>

        {orders.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-primary/45">No recent orders found.</p>
        ) : (
          <>
            {/* phones: one readable card per order (no sideways scrolling) */}
            <ul className="divide-y divide-primary-soft md:hidden">
              {pg.items.map((o) => (
                <li key={o.id} className="space-y-2 px-4 py-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate font-mono text-xs font-bold text-primary">#{o.id}</span>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ring-1 ${pill(o.status)}`}>{o.status}</span>
                  </div>
                  <p className="break-words text-sm font-semibold leading-snug text-primary">{o.product || 'Item'}</p>
                  <div className="flex items-end justify-between gap-3">
                    <p className="min-w-0 break-words text-xs text-primary/60"><span className="text-primary/45">Buyer:</span> {o.customer || '-'}</p>
                    <p className="shrink-0 text-base font-extrabold text-primary">{o.amount}</p>
                  </div>
                </li>
              ))}
            </ul>

            {/* tablets / desktop: full table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-primary-light bg-cream text-[11px] font-bold uppercase tracking-wider text-primary/60">
                  <tr><th className="px-5 py-3">Order</th><th className="px-5 py-3">Buyer</th><th className="px-5 py-3">Item</th><th className="px-5 py-3">Amount</th><th className="px-5 py-3">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-primary-soft">
                  {pg.items.map((o) => (
                    <tr key={o.id} className="hover:bg-cream/70">
                      <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs font-bold text-primary">{o.id}</td>
                      <td className="px-5 py-3.5 text-primary/80">{o.customer}</td>
                      <td className="max-w-[280px] px-5 py-3.5 text-primary/80"><span className="line-clamp-2 break-words">{o.product}</span></td>
                      <td className="whitespace-nowrap px-5 py-3.5 font-bold text-primary">{o.amount}</td>
                      <td className="px-5 py-3.5"><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ring-1 ${pill(o.status)}`}>{o.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
      {orders.length > 0 && <Pagination pg={pg} sizes={[8, 16, 32]} label="orders" />}
    </div>
  )
}
export default SellerDashboard
