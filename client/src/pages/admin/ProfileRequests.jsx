import React, { useState, useEffect, useCallback } from 'react'
import { UserCog, Loader2, Check, X, Store, Mail, Phone, Clock, Inbox, ArrowRight, TriangleAlert, FileText, ExternalLink } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Modal from '../../components/Modal'

const API = `${import.meta.env.VITE_APP_BASE_URL}/api/seller/profile-requests`
const headers = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}`, 'Content-Type': 'application/json' })

const LABELS = {
  owner_name: 'Owner name', phone: 'Phone', store_name: 'Store name', store_description: 'Store description',
  pickup_address: 'Pickup address', city: 'City', state: 'State', pincode: 'Pincode',
  gst_number: 'GSTIN', pan_number: 'PAN', account_holder: 'Account holder', bank_name: 'Bank',
  ifsc_code: 'IFSC', account_number: 'Account number', gst_document: 'GST certificate'
}
const PICKUP = ['pickup_address', 'city', 'state', 'pincode']
const BANK = ['account_holder', 'bank_name', 'ifsc_code', 'account_number']
const TABS = [['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Rejected']]

const fmtDate = (d) => new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const show = (v) => (v === null || v === undefined || v === '' ? '-' : String(v))
// documents are shown as a link (never as a raw URL)
const cell = (k, v) =>
  k === 'gst_document' ? (
    v ? (
      <a href={v} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-bold text-primary underline decoration-accent decoration-2 underline-offset-4 hover:text-accent">
        <FileText className="h-3.5 w-3.5 shrink-0" /> View file <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
      </a>
    ) : (
      'No file'
    )
  ) : (
    show(v)
  )

const STATUS_STYLE = {
  pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  rejected: 'bg-red-50 text-red-600 ring-red-200'
}

const ProfileRequests = () => {
  const [tab, setTab] = useState('pending')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [approveFor, setApproveFor] = useState(null)
  const [rejectFor, setRejectFor] = useState(null)
  const [note, setNote] = useState('')

  const load = useCallback(async (status) => {
    setLoading(true)
    try {
      const res = await fetch(`${API}?status=${status}`, { headers: headers() })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Failed to load requests')
      setRows(data.requests)
    } catch (err) {
      toast.error(err.message)
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load(tab) }, [tab, load])

  const done = () => {
    window.dispatchEvent(new Event('avg:profile-requests-changed')) // refresh the sidebar badge
    load(tab)
  }

  const approve = async () => {
    const r = approveFor
    setBusyId(r.id)
    try {
      const res = await fetch(`${API}/${r.id}/approve`, { method: 'POST', headers: headers() })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || 'Could not approve')
      toast.success(data.message, { duration: data.pickupChanged ? 8000 : 4000 })
      setApproveFor(null)
      done()
    } catch (err) {
      toast.error(err.message)
      setApproveFor(null)
      done()
    } finally {
      setBusyId(null)
    }
  }

  const reject = async () => {
    if (note.trim().length < 3) return toast.error('Write a short reason for the seller.')
    const r = rejectFor
    setBusyId(r.id)
    try {
      const res = await fetch(`${API}/${r.id}/reject`, { method: 'POST', headers: headers(), body: JSON.stringify({ note: note.trim() }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || 'Could not reject')
      toast.success(data.message)
      setRejectFor(null)
      setNote('')
      done()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="min-w-0 space-y-4 text-primary sm:space-y-6 sm:rounded-2xl sm:bg-cream sm:p-6 sm:shadow-sm lg:p-8">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-[#123A7A] to-primary p-5 text-white shadow-lg sm:rounded-3xl sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative flex items-start gap-3.5 sm:items-center sm:gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent text-primary sm:h-14 sm:w-14"><UserCog className="h-6 w-6 sm:h-7 sm:w-7" /></span>
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold tracking-tight sm:text-3xl">Seller profile requests</h1>
            <p className="mt-1 text-sm text-white/75">Sellers cannot change their profile directly. Review each change, then approve or reject it.</p>
          </div>
        </div>
      </section>

      <div className="flex gap-1.5 rounded-2xl border border-primary-light bg-white p-1.5 shadow-sm sm:w-fit">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" onClick={() => setTab(id)} className={`flex-1 cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition sm:flex-none ${tab === id ? 'bg-primary text-white shadow' : 'text-primary/60 hover:bg-primary-soft'}`}>
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center gap-3 text-sm font-semibold text-primary"><Loader2 className="h-5 w-5 animate-spin" /> Loading requests...</div>
      ) : rows.length === 0 ? (
        <div className="flex min-h-[30vh] flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-primary-light bg-white p-8 text-center">
          <Inbox className="h-8 w-8 text-primary/30" />
          <p className="text-sm font-bold text-primary">No {tab} requests</p>
          <p className="text-xs text-primary/50">{tab === 'pending' ? 'You are all caught up.' : 'Nothing to show here yet.'}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {rows.map((r) => {
            const keys = Object.keys(r.changes)
            const touchesPickup = keys.some((k) => PICKUP.includes(k))
            const touchesBank = keys.some((k) => BANK.includes(k))
            return (
              <article key={r.id} className="min-w-0 rounded-2xl border border-primary-light bg-white p-4 shadow-sm sm:rounded-3xl sm:p-6">
                <div className="flex flex-col gap-3 border-b border-primary-soft pb-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-accent"><Store className="h-5 w-5" /></span>
                    <div className="min-w-0">
                      <h2 className="break-words text-base font-extrabold">{r.seller?.store_name}</h2>
                      <p className="text-xs text-primary/60">{r.seller?.owner_name} - seller #{r.seller_id}</p>
                      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-primary/55">
                        <span className="inline-flex min-w-0 items-center gap-1 break-all"><Mail className="h-3 w-3 shrink-0" />{r.seller?.email}</span>
                        <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3 shrink-0" />{r.seller?.phone}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ring-1 ${STATUS_STYLE[r.status]}`}>{r.status}</span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-primary/50"><Clock className="h-3 w-3" />{fmtDate(r.status === 'pending' ? r.created_at : r.reviewed_at || r.created_at)}</span>
                  </div>
                </div>

                {r.status === 'pending' && (touchesPickup || touchesBank) && (
                  <div className="mt-4 space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    {touchesBank && <p className="flex items-start gap-2"><TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Bank details are changing. Payouts will go to the new account once approved.</p>}
                    {touchesPickup && <p className="flex items-start gap-2"><TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Pickup location is changing. After approving, update this seller's Shypfy pickup alias.</p>}
                  </div>
                )}

                {/* desktop table, phone cards */}
                <div className="mt-4 hidden overflow-hidden rounded-2xl border border-primary-light md:block">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-primary-soft text-[11px] font-bold uppercase tracking-wider text-primary/60">
                      <tr><th className="px-4 py-2.5">Field</th><th className="px-4 py-2.5">Current</th><th className="px-4 py-2.5">Requested</th></tr>
                    </thead>
                    <tbody className="divide-y divide-primary-soft">
                      {keys.map((k) => (
                        <tr key={k}>
                          <td className="px-4 py-3 text-xs font-bold text-primary/70">{LABELS[k] || k}</td>
                          <td className="max-w-[260px] break-words px-4 py-3 text-primary/55 line-through decoration-primary/25">{cell(k, r.previous?.[k])}</td>
                          <td className="max-w-[300px] break-words px-4 py-3 font-bold text-primary">{cell(k, r.changes[k])}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="mt-4 space-y-2 md:hidden">
                  {keys.map((k) => (
                    <li key={k} className="rounded-xl bg-cream p-3 text-xs">
                      <p className="font-bold uppercase tracking-wider text-primary/50">{LABELS[k] || k}</p>
                      <p className="mt-1 break-words text-primary/55 line-through decoration-primary/25">{cell(k, r.previous?.[k])}</p>
                      <p className="mt-0.5 flex items-start gap-1.5 break-words text-sm font-bold text-primary"><ArrowRight className="mt-1 h-3 w-3 shrink-0 text-accent" />{cell(k, r.changes[k])}</p>
                    </li>
                  ))}
                </ul>

                {r.status === 'rejected' && r.admin_note && (
                  <p className="mt-4 break-words rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-800"><b>Reason given:</b> {r.admin_note}</p>
                )}

                {r.status === 'pending' && (
                  <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-end">
                    <button type="button" disabled={busyId === r.id} onClick={() => { setNote(''); setRejectFor(r) }} className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-5 py-2.5 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50 cursor-pointer">
                      <X className="h-4 w-4" /> Reject
                    </button>
                    <button type="button" disabled={busyId === r.id} onClick={() => setApproveFor(r)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-6 py-2.5 text-xs font-extrabold text-primary hover:bg-accent/90 disabled:opacity-50 cursor-pointer">
                      <Check className="h-4 w-4" /> Approve changes
                    </button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      {/* approve confirm */}
      <Modal
        open={!!approveFor}
        onClose={() => busyId == null && setApproveFor(null)}
        busy={busyId != null}
        size="sm"
        title="Approve these changes?"
        subtitle={approveFor?.seller?.store_name}
        footer={
          <>
            <button type="button" disabled={busyId != null} onClick={() => setApproveFor(null)} className="rounded-xl bg-primary-soft px-4 py-2.5 text-xs font-semibold text-primary/80 hover:bg-primary-light disabled:opacity-40 cursor-pointer">Cancel</button>
            <button type="button" disabled={busyId != null} onClick={approve} className="inline-flex items-center gap-2 rounded-xl bg-accent px-6 py-2.5 text-xs font-extrabold text-primary hover:bg-accent/90 disabled:opacity-50 cursor-pointer">
              {busyId != null ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-4 w-4" />}{busyId != null ? 'Applying...' : 'Yes, approve'}
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-primary/70">The new details will replace the seller's current profile right away.</p>
      </Modal>

      {/* reject with reason */}
      <Modal
        open={!!rejectFor}
        onClose={() => busyId == null && setRejectFor(null)}
        busy={busyId != null}
        size="sm"
        title="Reject this request"
        subtitle={rejectFor?.seller?.store_name}
        footer={
          <>
            <button type="button" disabled={busyId != null} onClick={() => setRejectFor(null)} className="rounded-xl bg-primary-soft px-4 py-2.5 text-xs font-semibold text-primary/80 hover:bg-primary-light disabled:opacity-40 cursor-pointer">Cancel</button>
            <button type="button" disabled={busyId != null || note.trim().length < 3} onClick={reject} className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-red-500 disabled:pointer-events-none disabled:opacity-40 cursor-pointer">
              {busyId != null ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-4 w-4" />}{busyId != null ? 'Rejecting...' : 'Reject request'}
            </button>
          </>
        }
      >
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-primary">Reason (the seller will see this) *</span>
          <textarea autoFocus rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Bank account holder name does not match PAN" className="w-full resize-y rounded-xl border border-primary-light bg-white px-3.5 py-2.5 text-sm text-primary placeholder:text-primary/40 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-100" />
        </label>
      </Modal>
    </div>
  )
}

export default ProfileRequests
