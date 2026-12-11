import React, { useState, useEffect, useMemo } from 'react'
import { Search, Store, Mail, Phone, MapPin, Building2, CreditCard, RefreshCw, Eye, UserCheck, FileText, ExternalLink } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Modal from '../../components/Modal'
import Pagination, { usePagination } from '../../components/Pagination'

const Row = ({ k, v, mono }) => <p className="flex justify-between gap-3 border-b border-primary-soft py-1.5 last:border-0"><span className="text-primary/60">{k}</span><span className={`text-right font-semibold text-primary break-all ${mono ? 'font-mono' : ''}`}>{v || 'N/A'}</span></p>
const Box = ({ icon: I, title, children }) => <div className="rounded-2xl border border-primary-light bg-cream p-4 text-xs"><h4 className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary/60"><I className="h-3.5 w-3.5 text-primary" />{title}</h4>{children}</div>

const isImage = (u) => /\.(png|jpe?g)(\?|$)/i.test(u || '')
const DocLink = ({ url, label = 'View certificate', className = '' }) =>
  url ? (
    <a href={url} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1 font-sans font-bold text-primary underline decoration-accent decoration-2 underline-offset-2 hover:text-accent ${className}`}>
      <FileText className="h-3 w-3 shrink-0" /> {label} <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
    </a>
  ) : (
    <span className="font-sans text-primary/40">No certificate</span>
  )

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
    <div className="min-h-screen space-y-6 text-primary">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-[#123A7A] to-primary p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">People & Money</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Registered sellers</h1>
            <p className="mt-2 text-sm text-white/75">Store partners, referral lineage, tax and bank details, and pickup locations.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:w-80">
            {[['Sellers', sellers.length, 'text-white'], ['Referred', sellers.filter((x) => x.referred_by_name || x.referred_by_code).length, 'text-accent']].map(([l, v, c]) => (
              <div key={l} className="rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/10"><p className={`text-2xl font-extrabold leading-none ${c}`}>{v}</p><p className="mt-1.5 text-xs font-medium text-white/75">{l}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-primary-light bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-primary/45" />
          <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search store, owner, referrer, code, GST, city..." className="w-full rounded-xl border border-primary-light bg-cream py-2.5 pl-10 pr-3.5 text-sm placeholder:text-primary/45 focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent/30" />
        </div>
        <button onClick={fetchSellers} disabled={isLoading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-primary-light bg-white px-4 py-2.5 text-xs font-bold text-primary/80 hover:bg-cream cursor-pointer disabled:opacity-60"><RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Refresh</button>
      </section>

      {isLoading ? (
        <div className="animate-pulse rounded-2xl border border-primary-light bg-white py-24 text-center text-sm font-semibold text-primary">Loading sellers...</div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border-2 border-dashed border-primary/20 bg-white p-14 text-center"><Store className="mb-3 h-8 w-8 text-primary/30" /><p className="text-lg font-extrabold text-primary">No sellers found</p></div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-primary-light bg-white shadow-sm">
            <table className="w-full min-w-[1000px] text-left text-sm">
              <thead className="border-b border-primary-light bg-cream text-[11px] font-bold uppercase tracking-wider text-primary/60">
                <tr><th className="px-5 py-3.5">Store & owner</th><th className="px-5 py-3.5">Contact</th><th className="px-5 py-3.5">Referred by</th><th className="px-5 py-3.5">Location</th><th className="px-5 py-3.5">GST / PAN</th><th className="px-5 py-3.5">Shipping</th><th className="px-5 py-3.5 text-center">View</th></tr>
              </thead>
              <tbody className="divide-y divide-primary-soft">
                {pg.items.map((x) => (
                  <tr key={x.id || x.email} className="hover:bg-cream/70">
                    <td className="px-5 py-4"><div className="flex items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/20 font-extrabold uppercase text-primary">{x.store_name ? x.store_name.charAt(0) : 'S'}</span><div><p className="font-bold text-primary">{x.store_name || 'N/A'}</p><p className="text-xs text-primary/60">Owner: {x.owner_name}</p>{x.referral_code && <span className="mt-1 inline-block rounded bg-accent/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary ring-1 ring-accent/30">{x.referral_code}</span>}</div></div></td>
                    <td className="space-y-1 px-5 py-4 text-xs"><p className="flex items-center gap-1.5 text-primary/80"><Mail className="h-3 w-3 text-primary/45" />{x.email}</p><p className="flex items-center gap-1.5 text-primary/60"><Phone className="h-3 w-3 text-primary/45" />{x.phone || 'N/A'}</p></td>
                    <td className="px-5 py-4 text-xs">{x.referred_by_name || x.referred_by_code ? <div className="space-y-0.5"><p className="flex items-center gap-1.5 font-bold text-primary"><UserCheck className="h-3.5 w-3.5 text-primary" />{x.referred_by_name || x.referred_by_store}</p>{x.referred_by_store && x.referred_by_name && <p className="pl-5 text-primary/60">{x.referred_by_store}</p>}{x.referred_by_code && <span className="ml-5 inline-block rounded bg-accent/10 px-2 py-0.5 font-mono text-[10px] font-bold text-primary ring-1 ring-accent/30">{x.referred_by_code}</span>}</div> : <span className="text-primary/45">Direct / None</span>}</td>
                    <td className="px-5 py-4 text-xs"><p className="flex items-center gap-1.5 text-primary/80"><MapPin className="h-3 w-3 text-primary" />{x.city ? `${x.city}, ${x.state}` : 'N/A'}</p><p className="pl-5 font-mono text-primary/45">{x.pincode}</p></td>
                    <td className="px-5 py-4 font-mono text-xs"><p className="text-primary">GST: {x.gst_number || 'N/A'}</p><p className="text-primary/60">PAN: {x.pan_number || 'N/A'}</p><p className="mt-1"><DocLink url={x.gst_document} label="GST certificate" /></p></td>
                    <td className="px-5 py-4"><span className="rounded-md bg-primary-soft px-2.5 py-1 text-[11px] font-bold uppercase text-primary/80">{x.shipping_type || 'Standard'}</span></td>
                    <td className="px-5 py-4 text-center"><button onClick={() => setSelectedSeller(x)} title="View full details" className="rounded-xl border border-primary-light bg-white p-2 text-primary/70 hover:border-accent hover:bg-accent hover:text-primary cursor-pointer"><Eye className="h-4 w-4" /></button></td>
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
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-accent/30 bg-accent/10 p-4 text-xs">
              <span className="flex items-center gap-2 text-primary/80"><UserCheck className="h-4 w-4 text-primary" />Referred by: <b className="text-primary">{s.referred_by_name ? `${s.referred_by_name}${s.referred_by_store ? ` (${s.referred_by_store})` : ''}` : 'Direct / No referrer'}</b></span>
              {s.referred_by_code && <span className="rounded-lg bg-white px-2.5 py-1 font-mono font-bold text-primary ring-1 ring-accent/50">Code: {s.referred_by_code}</span>}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <Box icon={Store} title="Owner & store"><Row k="Owner" v={s.owner_name} /><Row k="Referral code" v={s.referral_code} mono /><Row k="Email" v={s.email} /><Row k="Phone" v={s.phone} /><Row k="Shipping" v={s.shipping_type} /></Box>
              <Box icon={MapPin} title="Pickup address"><Row k="Address" v={s.pickup_address} /><Row k="City / State" v={`${s.city || ''}, ${s.state || ''}`} /><Row k="Pincode" v={s.pincode} mono /></Box>
              <Box icon={Building2} title="Tax identifiers"><Row k="GSTIN" v={s.gst_number} mono /><Row k="PAN" v={s.pan_number} mono /><Row k="GST certificate" v={s.gst_document ? <DocLink url={s.gst_document} label="Open file" className="text-xs" /> : 'Not uploaded'} />
                {isImage(s.gst_document) && (
                  <a href={s.gst_document} target="_blank" rel="noopener noreferrer" className="mt-2 block overflow-hidden rounded-xl border border-primary-light bg-white">
                    <img src={s.gst_document} alt="GST certificate" loading="lazy" className="max-h-56 w-full object-contain" />
                  </a>
                )}</Box>
              <Box icon={CreditCard} title="Bank settlement"><Row k="Holder" v={s.account_holder} /><Row k="Bank" v={s.bank_name} /><Row k="Account no" v={s.account_number} mono /><Row k="IFSC" v={s.ifsc_code} mono /></Box>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
export default SellerList
