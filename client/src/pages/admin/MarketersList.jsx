import React, { useState, useEffect, useMemo } from 'react'
import { UserRound, Search, Mail, Phone, MapPin, Tag, Users, Calendar, RefreshCw } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Pagination, { usePagination } from '../../components/Pagination'

const MarketersList = () => {
  const [marketers, setMarketers] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')

  const fetchMarketers = async () => {
    try {
      setLoading(true)
      const token = localStorage.getItem('token')
      const response = await fetch(`${import.meta.env.VITE_APP_BASE_URL}/api/marketer/all`, {
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Failed to fetch marketers.')
      setMarketers(data.marketers || [])
    } catch (err) {
      toast.error(err.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { fetchMarketers() }, [])

  const filtered = useMemo(() => {
    const s = searchTerm.toLowerCase()
    return marketers.filter((m) =>
      m.name?.toLowerCase().includes(s) || m.email?.toLowerCase().includes(s) || m.phone?.includes(s) ||
      m.city?.toLowerCase().includes(s) || m.referral_code?.toLowerCase().includes(s))
  }, [marketers, searchTerm])
  const pg = usePagination(filtered, { size: 10, resetOn: [searchTerm] })
  const totalReferred = marketers.reduce((n, m) => n + Number(m.total_referred_sellers || 0), 0)

  return (
    <div className="min-h-screen space-y-6 text-slate-800">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-lime-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-300">People & Money</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Marketers directory</h1>
            <p className="mt-2 text-sm text-slate-300">All registered marketers and the sellers they referred.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:w-80">
            {[['Marketers', marketers.length, 'text-white'], ['Sellers referred', totalReferred, 'text-lime-300']].map(([l, v, c]) => (
              <div key={l} className="rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/10"><p className={`text-2xl font-extrabold leading-none ${c}`}>{v}</p><p className="mt-1.5 text-xs font-medium text-slate-300">{l}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search marketer, email, phone, city or code..." className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm placeholder:text-slate-400 focus:border-lime-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-lime-200" />
        </div>
        <button onClick={fetchMarketers} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-60"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
      </section>

      {loading ? (
        <div className="animate-pulse rounded-2xl border border-slate-200 bg-white py-24 text-center text-sm font-semibold text-lime-700">Loading marketers...</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-white p-14 text-center"><p className="text-lg font-extrabold text-slate-900">No marketers found</p></div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr><th className="px-5 py-3.5">Marketer</th><th className="px-5 py-3.5">Contact</th><th className="px-5 py-3.5">Referral code</th><th className="px-5 py-3.5 text-center">Sellers referred</th><th className="px-5 py-3.5">Joined</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pg.items.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-100 text-lime-700"><UserRound className="h-5 w-5" /></span><div><p className="font-bold text-slate-900">{m.name}</p><p className="flex items-center gap-1 text-xs text-slate-500"><MapPin className="h-3 w-3" />{m.city || '-'}</p></div></div></td>
                    <td className="space-y-1 px-5 py-4 text-xs"><p className="flex items-center gap-1.5 text-slate-700"><Mail className="h-3 w-3 text-slate-400" />{m.email}</p><p className="flex items-center gap-1.5 text-slate-500"><Phone className="h-3 w-3 text-slate-400" />{m.phone}</p></td>
                    <td className="px-5 py-4"><span className="inline-flex items-center gap-1.5 rounded-lg bg-lime-50 px-2.5 py-1 font-mono text-xs font-bold text-lime-800 ring-1 ring-lime-200"><Tag className="h-3 w-3" />{m.referral_code}</span></td>
                    <td className="px-5 py-4 text-center"><span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-800"><Users className="h-3 w-3 text-lime-600" />{m.total_referred_sellers || 0}</span></td>
                    <td className="px-5 py-4 text-xs text-slate-500"><span className="flex items-center gap-1.5"><Calendar className="h-3 w-3 text-slate-400" />{new Date(m.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination pg={pg} label="marketers" />
        </>
      )}
    </div>
  )
}
export default MarketersList
