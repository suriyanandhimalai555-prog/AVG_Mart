import React, { useState, useEffect, useMemo } from 'react'
import { Search, Store, Mail, Phone, MapPin, Building2, CreditCard, RefreshCw, Eye, UserCheck } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Modal from '../../components/Modal'
import Pagination, { usePagination } from '../../components/Pagination'

const Row = ({ k, v, mono }) => <p className="flex justify-between gap-3 border-b border-slate-100 py-1.5 last:border-0"><span className="text-slate-500">{k}</span><span className={`text-right font-semibold text-slate-900 break-all ${mono ? 'font-mono' : ''}`}>{v || 'N/A'}</span></p>
const Box = ({ icon: I, title, children }) => <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs"><h4 className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500"><I className="h-3.5 w-3.5 text-lime-600" />{title}</h4>{children}</div>

const SellerList = () => {
  const [sellers, setSellers] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedSeller, setSelectedSeller] = useState(null)

  const fetchSellers = async () => {
    setIsLoading(true)
    try {
      const token = localStorage.getItem('token')
      const baseUrl = import.meta.env.VITE_APP_BASE_URL || 'http://localhost:5000'
      const response = await fetch(`${baseUrl}/api/seller/all`, { method: 'GET', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } })
      if (!response.ok) throw new Error(`Server returned status ${response.status}: Route not found or unauthorized.`)
      const data = await response.json()
      setSellers(data.sellers || data || [])
    } catch (error) {
      console.error('Error fetching sellers:', error)
      toast.error('Network connection error while loading sellers.')
    } finally {
      setIsLoading(false)
    }
  }
  useEffect(() => { fetchSellers() }, [])

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase()
    return sellers.filter((s) => ['store_name', 'owner_name', 'email', 'city', 'gst_number', 'referral_code', 'referred_by_name', 'referred_by_store', 'referred_by_code'].some((k) => s[k] && String(s[k]).toLowerCase().includes(q)))
  }, [sellers, searchQuery])
  const pg = usePagination(filtered, { size: 10, resetOn: [searchQuery] })
  const s = selectedSeller

  return (
    <div className="min-h-screen space-y-6 text-slate-800">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-lime-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-300">People & Money</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Registered sellers</h1>
            <p className="mt-2 text-sm text-slate-300">Store partners, referral lineage, tax and bank details, and pickup locations.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:w-80">
            {[['Sellers', sellers.length, 'text-white'], ['Referred', sellers.filter((x) => x.referred_by_name || x.referred_by_code).length, 'text-lime-300']].map(([l, v, c]) => (
              <div key={l} className="rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/10"><p className={`text-2xl font-extrabold leading-none ${c}`}>{v}</p><p className="mt-1.5 text-xs font-medium text-slate-300">{l}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search store, owner, referrer, code, GST, city..." className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm placeholder:text-slate-400 focus:border-lime-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-lime-200" />
        </div>
        <button onClick={fetchSellers} disabled={isLoading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-60"><RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Refresh</button>
      </section>

      {isLoading ? (
        <div className="animate-pulse rounded-2xl border border-slate-200 bg-white py-24 text-center text-sm font-semibold text-lime-700">Loading sellers...</div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border-2 border-dashed border-slate-300 bg-white p-14 text-center"><Store className="mb-3 h-8 w-8 text-slate-300" /><p className="text-lg font-extrabold text-slate-900">No sellers found</p></div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[1000px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr><th className="px-5 py-3.5">Store & owner</th><th className="px-5 py-3.5">Contact</th><th className="px-5 py-3.5">Referred by</th><th className="px-5 py-3.5">Location</th><th className="px-5 py-3.5">GST / PAN</th><th className="px-5 py-3.5">Shipping</th><th className="px-5 py-3.5 text-center">View</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pg.items.map((x) => (
                  <tr key={x.id || x.email} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4"><div className="flex items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lime-100 font-extrabold uppercase text-lime-700">{x.store_name ? x.store_name.charAt(0) : 'S'}</span><div><p className="font-bold text-slate-900">{x.store_name || 'N/A'}</p><p className="text-xs text-slate-500">Owner: {x.owner_name}</p>{x.referral_code && <span className="mt-1 inline-block rounded bg-lime-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-lime-800 ring-1 ring-lime-200">{x.referral_code}</span>}</div></div></td>
                    <td className="space-y-1 px-5 py-4 text-xs"><p className="flex items-center gap-1.5 text-slate-700"><Mail className="h-3 w-3 text-slate-400" />{x.email}</p><p className="flex items-center gap-1.5 text-slate-500"><Phone className="h-3 w-3 text-slate-400" />{x.phone || 'N/A'}</p></td>
                    <td className="px-5 py-4 text-xs">{x.referred_by_name || x.referred_by_code ? <div className="space-y-0.5"><p className="flex items-center gap-1.5 font-bold text-slate-900"><UserCheck className="h-3.5 w-3.5 text-lime-600" />{x.referred_by_name || x.referred_by_store}</p>{x.referred_by_store && x.referred_by_name && <p className="pl-5 text-slate-500">{x.referred_by_store}</p>}{x.referred_by_code && <span className="ml-5 inline-block rounded bg-lime-50 px-2 py-0.5 font-mono text-[10px] font-bold text-lime-800 ring-1 ring-lime-200">{x.referred_by_code}</span>}</div> : <span className="text-slate-400">Direct / None</span>}</td>
                    <td className="px-5 py-4 text-xs"><p className="flex items-center gap-1.5 text-slate-700"><MapPin className="h-3 w-3 text-lime-600" />{x.city ? `${x.city}, ${x.state}` : 'N/A'}</p><p className="pl-5 font-mono text-slate-400">{x.pincode}</p></td>
                    <td className="px-5 py-4 font-mono text-xs"><p className="text-slate-800">GST: {x.gst_number || 'N/A'}</p><p className="text-slate-500">PAN: {x.pan_number || 'N/A'}</p></td>
                    <td className="px-5 py-4"><span className="rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-bold uppercase text-slate-700">{x.shipping_type || 'Standard'}</span></td>
                    <td className="px-5 py-4 text-center"><button onClick={() => setSelectedSeller(x)} title="View full details" className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:border-lime-400 hover:bg-lime-400 hover:text-slate-900 cursor-pointer"><Eye className="h-4 w-4" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination pg={pg} label="sellers" />
        </>
      )}

      <Modal open={!!s} onClose={() => setSelectedSeller(null)} size="lg" title={s?.store_name || 'Seller'} subtitle={s?.store_description || 'No store bio provided.'}>
        {s && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-lime-200 bg-lime-50 p-4 text-xs">
              <span className="flex items-center gap-2 text-slate-700"><UserCheck className="h-4 w-4 text-lime-600" />Referred by: <b className="text-slate-900">{s.referred_by_name ? `${s.referred_by_name}${s.referred_by_store ? ` (${s.referred_by_store})` : ''}` : 'Direct / No referrer'}</b></span>
              {s.referred_by_code && <span className="rounded-lg bg-white px-2.5 py-1 font-mono font-bold text-lime-800 ring-1 ring-lime-300">Code: {s.referred_by_code}</span>}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <Box icon={Store} title="Owner & store"><Row k="Owner" v={s.owner_name} /><Row k="Referral code" v={s.referral_code} mono /><Row k="Email" v={s.email} /><Row k="Phone" v={s.phone} /><Row k="Shipping" v={s.shipping_type} /></Box>
              <Box icon={MapPin} title="Pickup address"><Row k="Address" v={s.pickup_address} /><Row k="City / State" v={`${s.city || ''}, ${s.state || ''}`} /><Row k="Pincode" v={s.pincode} mono /></Box>
              <Box icon={Building2} title="Tax identifiers"><Row k="GSTIN" v={s.gst_number} mono /><Row k="PAN" v={s.pan_number} mono /></Box>
              <Box icon={CreditCard} title="Bank settlement"><Row k="Holder" v={s.account_holder} /><Row k="Bank" v={s.bank_name} /><Row k="Account no" v={s.account_number} mono /><Row k="IFSC" v={s.ifsc_code} mono /></Box>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
export default SellerList
