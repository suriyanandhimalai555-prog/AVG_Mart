import React, { useState, useEffect, useMemo } from 'react'
import { IndianRupee, RefreshCw, Search, Building2, CreditCard, Clock, Download, Calendar } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Modal from '../../components/Modal'
import Pagination, { usePagination } from '../../components/Pagination'

const todayStr = () => new Date().toISOString().split('T')[0]
const ddmmyyyy = (d) => { if (!d) return ''; const p = d.split('-'); return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : d }

const SellerPayout = () => {
  const [sellers, setSellers] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedDate, setSelectedDate] = useState(todayStr())
  const [isExportModalOpen, setIsExportModalOpen] = useState(false)
  const [exportDate, setExportDate] = useState(todayStr())
  const [isExporting, setIsExporting] = useState(false)

  const baseUrl = import.meta.env.VITE_APP_BASE_URL || 'http://localhost:5000'
  const hdr = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}`, 'Content-Type': 'application/json' })

  const fetchPayoutData = async () => {
    setIsLoading(true)
    try {
      const response = await fetch(`${baseUrl}/api/seller/all?date=${selectedDate}`, { method: 'GET', headers: hdr() })
      if (!response.ok) throw new Error(`Server returned status ${response.status}`)
      const data = await response.json()
      setSellers(data.sellers || data || [])
    } catch (error) {
      console.error('Error fetching payout data:', error)
      toast.error('Network connection error while loading payouts.')
    } finally {
      setIsLoading(false)
    }
  }
  useEffect(() => { fetchPayoutData() }, [selectedDate])

  const handleStatusChange = async (sellerId, newStatus) => {
    try {
      const response = await fetch(`${baseUrl}/api/seller/payout-status`, { method: 'POST', headers: hdr(), body: JSON.stringify({ sellerId, date: selectedDate, status: newStatus }) })
      if (!response.ok) throw new Error('Failed to update status.')
      toast.success(`Payout marked ${newStatus === 'paid' ? 'paid' : 'pending'} for ${ddmmyyyy(selectedDate)}`)
      setSellers((prev) => prev.map((s) => (s.id === sellerId ? { ...s, payout_status: newStatus } : s)))
    } catch (error) {
      toast.error('Failed to update payout status.')
    }
  }

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase()
    return sellers.filter((s) => ['store_name', 'owner_name', 'bank_name', 'account_holder', 'account_number'].some((k) => s[k] && String(s[k]).toLowerCase().includes(q)))
  }, [sellers, searchQuery])
  const pg = usePagination(filtered, { size: 10, resetOn: [searchQuery, selectedDate] })

  const total = filtered.reduce((a, c) => a + Number(c.total_earnings || 0), 0)
  const paidAmt = filtered.filter((s) => s.payout_status === 'paid').reduce((a, c) => a + Number(c.total_earnings || 0), 0)

  const handleDownload = async (e) => {
    e.preventDefault()
    if (!exportDate) return toast.error('Please select a valid date.')
    setIsExporting(true)
    toast.loading('Generating daily payout report...', { id: 'excelLoad' })
    try {
      const response = await fetch(`${baseUrl}/api/seller/all?date=${exportDate}`, { method: 'GET', headers: hdr() })
      if (!response.ok) throw new Error('Failed to fetch payout data for export.')
      const data = await response.json()
      const list = data.sellers || data || []
      if (list.length === 0) { toast.dismiss('excelLoad'); toast.error(`No payout records found for ${ddmmyyyy(exportDate)}`); setIsExporting(false); return }
      const fd = ddmmyyyy(exportDate)
      const headers = ['Store Name', 'Owner Name', 'Email', 'Bank Name', 'Account Holder', 'Account Number', 'IFSC Code', 'Status', `Daily Payout (${fd} 12AM - 11:59PM)`]
      const rows = list.map((s) => [`"${s.store_name || ''}"`, `"${s.owner_name || ''}"`, `"${s.email || ''}"`, `"${s.bank_name || ''}"`, `"${s.account_holder || ''}"`, `"${s.account_number || ''}"`, `"${s.ifsc_code || ''}"`, `"${s.payout_status || 'pending'}"`, s.total_earnings || 0])
      const csv = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
      const link = document.createElement('a')
      link.setAttribute('href', encodeURI(csv))
      link.setAttribute('download', `merchant_daily_payout_${exportDate.split('-').reverse().join('-')}.csv`)
      document.body.appendChild(link); link.click(); document.body.removeChild(link)
      toast.dismiss('excelLoad'); toast.success(`Payout report for ${fd} downloaded!`)
      setIsExportModalOpen(false)
    } catch (err) {
      toast.dismiss('excelLoad'); toast.error('Error generating download.')
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="min-h-screen space-y-6 text-slate-800">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-lime-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-300">People & Money</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Seller payouts</h1>
            <p className="mt-2 text-sm text-slate-300">Daily payout from 12:00 AM to 11:59 PM for <b className="text-lime-300">{ddmmyyyy(selectedDate)}</b>.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button onClick={() => { setExportDate(selectedDate); setIsExportModalOpen(true) }} className="inline-flex items-center gap-2 rounded-xl bg-lime-400 px-4 py-2.5 text-xs font-extrabold text-slate-900 hover:bg-lime-300 cursor-pointer"><Download className="h-4 w-4" /> Export CSV</button>
              <button onClick={fetchPayoutData} className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-bold text-white ring-1 ring-white/15 hover:bg-white/20 cursor-pointer"><RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Refresh</button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 lg:w-[480px]">
            {[['Sellers', filtered.length, 'text-white'], ['Payout due', `₹${total.toLocaleString('en-IN')}`, 'text-lime-300'], ['Paid', `₹${paidAmt.toLocaleString('en-IN')}`, 'text-emerald-300']].map(([l, v, c]) => (
              <div key={l} className="rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/10"><p className={`truncate text-xl font-extrabold leading-none ${c}`}>{v}</p><p className="mt-1.5 text-xs font-medium text-slate-300">{l}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search store, owner, bank, account no..." className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm placeholder:text-slate-400 focus:border-lime-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-lime-200" />
        </div>
        <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-600"><Clock className="h-4 w-4 text-lime-600" /> Payout date
          <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="bg-transparent text-sm font-bold text-slate-900 focus:outline-none cursor-pointer" />
        </label>
      </section>

      {isLoading ? (
        <div className="animate-pulse rounded-2xl border border-slate-200 bg-white py-24 text-center text-sm font-semibold text-lime-700">Calculating payouts for {ddmmyyyy(selectedDate)}...</div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border-2 border-dashed border-slate-300 bg-white p-14 text-center"><CreditCard className="mb-3 h-8 w-8 text-slate-300" /><p className="text-lg font-extrabold text-slate-900">No payout records for this date</p><p className="mt-1 text-sm text-slate-500">No orders for sellers on {ddmmyyyy(selectedDate)}.</p></div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr><th className="px-5 py-3.5">Store & merchant</th><th className="px-5 py-3.5">Bank & holder</th><th className="px-5 py-3.5">Account & IFSC</th><th className="px-5 py-3.5">Payout ({ddmmyyyy(selectedDate)})</th><th className="px-5 py-3.5 text-center">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pg.items.map((s) => {
                  const st = s.payout_status || 'pending'
                  return (
                    <tr key={s.id || s.email} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-100 font-extrabold uppercase text-lime-700">{s.store_name ? s.store_name.charAt(0) : 'S'}</span><div><p className="font-bold text-slate-900">{s.store_name || 'N/A'}</p><p className="text-xs text-slate-500">Owner: {s.owner_name}</p></div></div></td>
                      <td className="px-5 py-4 text-xs"><p className="flex items-center gap-1.5 font-bold text-slate-900"><Building2 className="h-3 w-3 text-slate-400" />{s.bank_name || 'N/A'}</p><p className="text-slate-500">Holder: {s.account_holder || s.owner_name}</p></td>
                      <td className="px-5 py-4 font-mono text-xs"><p className="text-slate-900">A/C: <b>{s.account_number || 'N/A'}</b></p><p className="uppercase text-slate-500">IFSC: {s.ifsc_code || 'N/A'}</p></td>
                      <td className="px-5 py-4"><span className="inline-flex items-center text-base font-extrabold text-slate-900"><IndianRupee className="h-4 w-4" />{Number(s.total_earnings || 0).toLocaleString('en-IN')}</span></td>
                      <td className="px-5 py-4 text-center">
                        <select value={st} onChange={(e) => handleStatusChange(s.id, e.target.value)} className={`rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer focus:outline-none ${st === 'paid' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}`}>
                          <option value="pending">Pending</option>
                          <option value="paid">Payment done</option>
                        </select>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Pagination pg={pg} label="sellers" />
        </>
      )}

      <Modal open={isExportModalOpen} onClose={() => setIsExportModalOpen(false)} size="sm" title="Export payout report" subtitle="Choose the date (12 AM - 11:59 PM)"
        footer={<>
          <button type="button" onClick={() => setIsExportModalOpen(false)} className="rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer">Cancel</button>
          <button type="submit" form="payout-export" disabled={isExporting} className="rounded-xl bg-lime-400 px-5 py-2.5 text-xs font-extrabold text-slate-900 hover:bg-lime-300 disabled:opacity-50 cursor-pointer">{isExporting ? 'Generating...' : 'Download CSV'}</button>
        </>}>
        <form id="payout-export" onSubmit={handleDownload}>
          <div className="relative">
            <Calendar className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input type="date" required value={exportDate} onChange={(e) => setExportDate(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm font-semibold text-slate-900 focus:border-lime-500 focus:outline-none focus:ring-2 focus:ring-lime-200" />
          </div>
        </form>
      </Modal>
    </div>
  )
}
export default SellerPayout
