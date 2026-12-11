import React, { useState, useEffect, useMemo } from 'react'
import { User, Building2, Store, MapPin, Landmark, CheckCircle2, Loader2, Gift, Copy, Check, Trash2, TriangleAlert, Pencil, Lock, Clock, XCircle, X, FileText, Upload, ExternalLink } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Modal from '../../components/Modal'

const API = `${import.meta.env.VITE_APP_BASE_URL}/api/seller/profile`
const authHeaders = (extra = {}) => ({ Authorization: `Bearer ${localStorage.getItem('token')}`, ...extra })

const inputCls =
  'w-full rounded-xl border border-primary-light bg-white px-3.5 py-2.5 text-sm text-primary placeholder:text-primary/40 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 disabled:cursor-not-allowed disabled:bg-cream disabled:text-primary/50'

const MAX_DOC = 5 * 1024 * 1024
const DOC_OK = ['application/pdf', 'image/jpeg', 'image/png']
const fmtSize = (b) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)

// opens an uploaded document in a new tab
const DocLink = ({ url, label = 'View certificate', className = '' }) =>
  url ? (
    <a href={url} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1.5 text-sm font-bold text-primary underline decoration-accent decoration-2 underline-offset-4 hover:text-accent ${className}`}>
      <FileText className="h-4 w-4 shrink-0" /> {label} <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60" />
    </a>
  ) : (
    <span className="text-sm font-semibold text-primary/50">Not uploaded</span>
  )

const Item = ({ k, v, mono, wrap }) => (
  <div className="min-w-0">
    <p className="text-[11px] font-semibold uppercase tracking-wider text-primary/45">{k}</p>
    <p className={`mt-1 break-words text-sm font-semibold text-primary ${mono ? 'font-mono uppercase' : ''} ${wrap ? 'break-all' : ''}`}>{v || '-'}</p>
  </div>
)

const Card = ({ icon: I, title, children, className = '', onEdit }) => (
  <section className={`min-w-0 space-y-4 rounded-2xl border border-primary-light bg-white p-4 shadow-sm sm:rounded-3xl sm:p-6 ${className}`}>
    <div className="flex items-center justify-between gap-3 border-b border-primary-soft pb-3">
      <h2 className="flex min-w-0 items-center gap-2 text-sm font-extrabold text-primary">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/20 text-primary"><I className="h-4 w-4" /></span>
        <span className="truncate">{title}</span>
      </h2>
      {onEdit && (
        <button type="button" onClick={onEdit} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-primary-light bg-white px-2.5 py-1.5 text-[11px] font-bold text-primary hover:border-accent hover:bg-accent/10 cursor-pointer">
          <Pencil className="h-3 w-3" /> Edit
        </button>
      )}
    </div>
    {children}
  </section>
)

const Field = ({ label, hint, error, children, className = '' }) => (
  <label className={`block space-y-1.5 ${className}`}>
    <span className="text-xs font-semibold text-primary">{label}</span>
    {children}
    {error ? <span className="block text-[11px] font-semibold text-red-600">{error}</span> : hint ? <span className="block text-[11px] text-primary/45">{hint}</span> : null}
  </label>
)

const toForm = (s) => ({
  owner_name: s.owner_name || '',
  phone: s.phone || '',
  store_name: s.store_name || '',
  store_description: s.store_description || '',
  pickup_address: s.pickup_address || '',
  city: s.city || '',
  state: s.state || '',
  pincode: s.pincode || '',
  gst_number: s.gst_number || '',
  pan_number: s.pan_number || '',
  account_holder: s.account_holder || '',
  bank_name: s.bank_name || '',
  ifsc_code: s.ifsc_code || '',
  account_number: '', // never sent back by the server - type a new one to change it
  current_password: ''
})

const RE = {
  gst: /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/,
  pan: /^[A-Z]{5}\d{4}[A-Z]$/,
  ifsc: /^[A-Z]{4}0[A-Z0-9]{6}$/
}

const LABELS = {
  owner_name: 'Owner name', phone: 'Phone', store_name: 'Store name', store_description: 'Store description',
  pickup_address: 'Pickup address', city: 'City', state: 'State', pincode: 'Pincode',
  gst_number: 'GSTIN', pan_number: 'PAN', account_holder: 'Account holder', bank_name: 'Bank',
  ifsc_code: 'IFSC', account_number: 'Account number', gst_document: 'GST certificate'
}
const fmtDate = (d) => new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const show = (v) => (v === null || v === undefined || v === '' ? '-' : String(v))

const SellerProfile = () => {
  const [seller, setSeller] = useState(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  const [editOpen, setEditOpen] = useState(false)
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [request, setRequest] = useState(null)       // latest change request (pending / rejected / approved)
  const [dismissedId, setDismissedId] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const [gstFile, setGstFile] = useState(null)         // new GST certificate picked in the edit form

  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => { fetchProfile() }, [])

  // an admin may have approved a new store name since the last visit - keep the sidebar in step
  const syncStoreName = (name) => {
    try {
      if (!name || localStorage.getItem('userName') === name) return
      localStorage.setItem('userName', name)
      const u = JSON.parse(localStorage.getItem('user') || 'null')
      if (u) localStorage.setItem('user', JSON.stringify({ ...u, name }))
      window.dispatchEvent(new CustomEvent('avg:seller-updated', { detail: { storeName: name } }))
    } catch { /* ignore */ }
  }

  const fetchProfile = async () => {
    try {
      const [response, reqRes] = await Promise.all([
        fetch(API, { headers: authHeaders({ 'Content-Type': 'application/json' }) }),
        fetch(`${API}/request`, { headers: authHeaders({ 'Content-Type': 'application/json' }) }).catch(() => null)
      ])
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Failed to fetch profile')
      setSeller(data.seller)
      syncStoreName(data.seller.store_name)
      if (reqRes && reqRes.ok) setRequest((await reqRes.json()).request || null)
    } catch (error) {
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleCopyCode = () => {
    if (seller?.referral_code) {
      navigator.clipboard.writeText(seller.referral_code)
      setCopied(true)
      toast.success('Referral code copied!')
      setTimeout(() => setCopied(false), 2000)
    }
  }

  /* ---------------- edit ---------------- */
  const pending = request?.status === 'pending' ? request : null
  const openEdit = () => {
    // start from the live profile, plus whatever is already waiting for approval
    const { account_number: _skip, ...waiting } = pending?.changes || {}
    setForm(toForm({ ...seller, ...waiting }))
    setGstFile(null)
    setEditOpen(true)
  }

  const cancelRequest = async () => {
    setCancelling(true)
    try {
      const res = await fetch(`${API}/request`, { method: 'DELETE', headers: authHeaders({ 'Content-Type': 'application/json' }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || 'Could not cancel the request.')
      setRequest(null)
      toast.success('Request cancelled.')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setCancelling(false)
    }
  }
  const set = (k, fmt) => (e) => {
    const v = fmt ? fmt(e.target.value) : e.target.value
    setForm((f) => ({ ...f, [k]: v }))
  }
  const digits = (n) => (v) => v.replace(/\D/g, '').slice(0, n)
  const upper = (n) => (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, n)

  const bankChanged = useMemo(() => {
    if (!form || !seller) return false
    return (
      form.account_number.trim() !== '' ||
      form.account_holder.trim() !== (seller.account_holder || '') ||
      form.bank_name.trim() !== (seller.bank_name || '') ||
      form.ifsc_code.trim().toUpperCase() !== String(seller.ifsc_code || '').toUpperCase()
    )
  }, [form, seller])

  const errors = useMemo(() => {
    if (!form) return {}
    const e = {}
    if (form.owner_name.trim().length < 2) e.owner_name = 'Enter the owner name.'
    if (form.phone.length !== 10) e.phone = 'Enter a 10-digit phone number.'
    if (form.store_name.trim().length < 2) e.store_name = 'Enter the store name.'
    if (form.pickup_address.trim().length < 5) e.pickup_address = 'Enter the full pickup address.'
    if (form.city.trim().length < 2) e.city = 'Required.'
    if (form.state.trim().length < 2) e.state = 'Required.'
    if (form.pincode.length !== 6) e.pincode = '6 digits.'
    if (form.gst_number && !RE.gst.test(form.gst_number)) e.gst_number = 'GSTIN must be 15 characters (or leave empty).'
    if (!RE.pan.test(form.pan_number)) e.pan_number = 'PAN looks like ABCDE1234F.'
    if (form.account_holder.trim().length < 2) e.account_holder = 'Required.'
    if (form.bank_name.trim().length < 2) e.bank_name = 'Required.'
    if (!RE.ifsc.test(form.ifsc_code)) e.ifsc_code = 'IFSC looks like SBIN0001234.'
    if (form.account_number && !/^\d{9,18}$/.test(form.account_number)) e.account_number = '9 to 18 digits.'
    if (bankChanged && !form.current_password) e.current_password = 'Enter your password to change bank details.'
    return e
  }, [form, bankChanged])

  const pickGstFile = (e) => {
    const f = e.target.files?.[0]
    e.target.value = '' // lets the same file be picked again
    if (!f) return
    if (!DOC_OK.includes(f.type)) return toast.error('Please choose a PDF, JPG or PNG file.')
    if (f.size > MAX_DOC) return toast.error('The file is too large (max 5 MB).')
    setGstFile(f)
  }

  const save = async () => {
    const first = Object.values(errors)[0]
    if (first) return toast.error(first)

    // send only what changed
    const payload = {}
    ;['owner_name', 'phone', 'store_name', 'store_description', 'pickup_address', 'city', 'state', 'pincode', 'gst_number', 'pan_number', 'account_holder', 'bank_name', 'ifsc_code'].forEach((k) => {
      const now = String(form[k] ?? '').trim()
      const before = String(seller[k] ?? '').trim()
      if (now !== before) payload[k] = now
    })
    if (form.account_number.trim()) payload.account_number = form.account_number.trim()
    if (bankChanged) payload.current_password = form.current_password

    if (Object.keys(payload).filter((k) => k !== 'current_password').length === 0 && !gstFile) {
      toast('Nothing was changed.', { icon: 'ℹ️' })
      return setEditOpen(false)
    }

    setSaving(true)
    const t = toast.loading('Sending for approval...')
    try {
      let res
      if (gstFile) {
        // a file goes as multipart; the browser sets the Content-Type (with boundary) itself
        const fd = new FormData()
        Object.entries(payload).forEach(([k, v]) => fd.append(k, v))
        fd.append('gst_document', gstFile)
        res = await fetch(API, { method: 'PUT', headers: authHeaders(), body: fd })
      } else {
        res = await fetch(API, { method: 'PUT', headers: authHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify(payload) })
      }
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || 'Could not save your profile.')
      // nothing changes on the live profile until an admin approves it
      setRequest(data.request)
      setGstFile(null)
      setDismissedId(null)
      toast.success(data.message || 'Sent to admin for approval.', { id: t, duration: 5000 })
      setEditOpen(false)
    } catch (err) {
      toast.error(err.message, { id: t })
    } finally {
      setSaving(false)
    }
  }

  /* ---------------- delete ---------------- */
  const handleDeleteAccount = async () => {
    if (confirmText !== 'DELETE') return toast.error('Please type DELETE to confirm account deletion.')
    setDeleting(true)
    try {
      const response = await fetch(API, { method: 'DELETE', headers: authHeaders({ 'Content-Type': 'application/json' }) })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.message || 'Failed to delete seller account')
      toast.success('Account and all associated data deleted.')
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.location.href = '/seller/login'
    } catch (error) {
      toast.error(error.message)
      setDeleting(false)
    }
  }

  if (loading) return <div className="flex min-h-[50vh] items-center justify-center gap-3 text-sm font-semibold text-primary"><Loader2 className="h-5 w-5 animate-spin" /> Loading merchant profile...</div>
  if (!seller) return <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center font-bold text-red-600">Unable to load profile data.</div>

  const E = errors

  return (
    // no extra box / padding on phones - the layout already pads the page
    <div className="min-w-0 space-y-4 text-primary sm:space-y-6 sm:rounded-2xl sm:bg-cream sm:p-6 sm:shadow-sm lg:p-8">
      {/* hero */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-[#123A7A] to-primary p-5 text-white shadow-lg sm:rounded-3xl sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-3.5 sm:items-center sm:gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-accent text-primary sm:h-16 sm:w-16"><Store className="h-7 w-7 sm:h-8 sm:w-8" /></span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                <h1 className="break-words text-xl font-extrabold leading-tight tracking-tight sm:text-3xl">{seller.store_name}</h1>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-bold capitalize text-emerald-300 ring-1 ring-emerald-400/40"><CheckCircle2 className="h-3 w-3" />{seller.status || 'Active'}</span>
              </div>
              <p className="mt-1 break-words text-sm text-white/75">{seller.store_description || 'No store description provided.'}</p>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch lg:shrink-0">
            <div className="rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/10 sm:px-5">
              <p className="text-[10px] font-bold uppercase tracking-widest text-accent">Merchant ID</p>
              <p className="break-all font-mono text-base font-bold">#AVG-SLR-{seller.id}</p>
            </div>
            <button
              type="button"
              onClick={openEdit}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-3 text-sm font-extrabold text-primary shadow-lg shadow-accent/20 hover:bg-accent/90 cursor-pointer"
            >
              <Pencil className="h-4 w-4" /> Edit profile
            </button>
          </div>
        </div>
      </section>

      {pending && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:rounded-3xl sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700"><Clock className="h-4 w-4" /></span>
              <div className="min-w-0">
                <h2 className="text-sm font-extrabold text-amber-900">Waiting for admin approval</h2>
                <p className="mt-0.5 text-xs text-amber-800/80">Sent {fmtDate(pending.created_at)}. Your profile stays as it is until this is approved.</p>
              </div>
            </div>
            <button type="button" disabled={cancelling} onClick={cancelRequest} className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50 cursor-pointer">
              {cancelling ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />} Cancel request
            </button>
          </div>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {Object.keys(pending.changes).map((k) => (
              <li key={k} className="min-w-0 rounded-xl bg-white/80 px-3 py-2 text-xs">
                <p className="font-bold uppercase tracking-wider text-primary/50">{LABELS[k] || k}</p>
                {k === 'gst_document' ? (
                  <div className="mt-1 flex flex-col gap-1">
                    {pending.previous?.[k] ? <DocLink url={pending.previous[k]} label="Current file" className="!text-xs !font-semibold" /> : <span className="text-primary/60">No file before</span>}
                    <DocLink url={pending.changes[k]} label="New file" className="!text-xs" />
                  </div>
                ) : (
                  <>
                    <p className="mt-0.5 break-words text-primary/60 line-through decoration-primary/30">{show(pending.previous?.[k])}</p>
                    <p className="break-words font-bold text-primary">{show(pending.changes[k])}</p>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {request?.status === 'rejected' && dismissedId !== request.id && (
        <section className="rounded-2xl border border-red-200 bg-red-50 p-4 sm:rounded-3xl sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600"><XCircle className="h-4 w-4" /></span>
              <div className="min-w-0">
                <h2 className="text-sm font-extrabold text-red-800">Your last change request was not approved</h2>
                {request.admin_note && <p className="mt-1 break-words text-sm text-red-900/80"><b>Reason:</b> {request.admin_note}</p>}
                <p className="mt-1 text-xs text-red-800/70">Reviewed {fmtDate(request.reviewed_at)}. You can edit your profile and send it again.</p>
              </div>
            </div>
            <button type="button" onClick={() => setDismissedId(request.id)} aria-label="Dismiss" className="shrink-0 rounded-lg p-1.5 text-red-600 hover:bg-red-100 cursor-pointer"><X className="h-4 w-4" /></button>
          </div>
        </section>
      )}

      <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
        <Card icon={User} title="Account & owner" onEdit={openEdit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Item k="Owner name" v={seller.owner_name} />
            <Item k="Phone" v={seller.phone} />
            <div className="sm:col-span-2"><Item k="Email" v={seller.email} wrap /></div>
          </div>
        </Card>

        <Card icon={Gift} title="Referral program">
          <p className="text-sm text-primary/60">Share your code with other merchants and grow the AVG network.</p>
          <div className="flex flex-col gap-3 rounded-2xl border border-accent/30 bg-accent/10 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-primary/70">Your referral code</p>
              <p className="mt-0.5 break-all font-mono text-lg font-extrabold tracking-wider text-primary">{seller.referral_code || 'Generating...'}</p>
            </div>
            <button onClick={handleCopyCode} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-extrabold text-primary hover:bg-accent/90 cursor-pointer">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? 'Copied' : 'Copy'}</button>
          </div>
        </Card>

        <Card icon={Building2} title="Tax & verification" onEdit={openEdit}>
          <div className="grid gap-4 sm:grid-cols-2"><Item k="GSTIN" v={seller.gst_number} mono /><Item k="PAN" v={seller.pan_number || 'N/A'} mono /></div>
          <div className="min-w-0 border-t border-primary-light pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-primary/45">GST certificate</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2">
              <DocLink url={seller.gst_document} />
              {pending?.changes?.gst_document && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800"><Clock className="h-3 w-3" /> New file awaiting approval</span>
              )}
            </div>
          </div>
        </Card>

        <Card icon={MapPin} title="Shipping & pickup location" onEdit={openEdit}>
          <Item k="Pickup address" v={seller.pickup_address} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3"><Item k="City" v={seller.city} /><Item k="State" v={seller.state} /><Item k="Pincode" v={seller.pincode} mono /></div>
          <div><p className="text-[11px] font-semibold uppercase tracking-wider text-primary/45">Fulfilment mode</p><span className="mt-1 inline-block rounded-lg bg-primary-soft px-3 py-1 text-xs font-bold text-primary/80">{seller.shipping_type === 'standard' ? 'AVG Logistics fulfilled' : 'Self ship / local express'}</span></div>
        </Card>

        <Card icon={Landmark} title="Bank settlement details" className="md:col-span-2" onEdit={openEdit}>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Item k="Account holder" v={seller.account_holder} />
            <Item k="Bank" v={seller.bank_name} />
            <Item k="IFSC" v={seller.ifsc_code} mono />
            <Item k="Account number" v={`•••• •••• ${seller.account_last4 || '****'}`} mono />
          </div>
        </Card>
      </div>

      <section className="flex flex-col gap-4 rounded-2xl border border-red-200 bg-red-50/60 p-4 sm:rounded-3xl sm:p-6 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0 space-y-1">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-red-700"><TriangleAlert className="h-4 w-4 shrink-0" /> Danger zone - delete account</h2>
          <p className="max-w-2xl text-sm text-primary/70">Permanently delete your seller account, store profile, products, payout logs and referral records. This cannot be undone.</p>
        </div>
        <button type="button" onClick={() => { setConfirmText(''); setShowDeleteModal(true) }} className="inline-flex w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-red-300 bg-white px-5 py-3 text-xs font-bold text-red-600 hover:bg-red-600 hover:text-white cursor-pointer md:w-auto"><Trash2 className="h-4 w-4" /> Delete account</button>
      </section>

      {/* edit profile */}
      <Modal
        open={editOpen}
        onClose={() => !saving && setEditOpen(false)}
        busy={saving}
        size="lg"
        icon={<Pencil className="h-4 w-4" />}
        title="Edit profile"
        subtitle="Changes are sent to AVG MART admin and go live once approved. Email and referral code cannot be changed."
        footer={
          <>
            <button type="button" disabled={saving} onClick={() => setEditOpen(false)} className="rounded-xl bg-primary-soft px-4 py-2.5 text-xs font-semibold text-primary/80 hover:bg-primary-light disabled:opacity-40 cursor-pointer">Cancel</button>
            <button type="button" disabled={saving} onClick={save} className="inline-flex items-center gap-2 rounded-xl bg-accent px-6 py-2.5 text-xs font-extrabold text-primary hover:bg-accent/90 disabled:opacity-50 cursor-pointer">
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}{saving ? 'Sending...' : 'Send for approval'}
            </button>
          </>
        }
      >
        {form && (
          <div className="space-y-4">
            <fieldset className="space-y-3 rounded-2xl border border-primary-light bg-cream p-4">
              <legend className="px-1 text-[11px] font-extrabold uppercase tracking-wider text-primary/60">Owner & store</legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Owner name *" error={E.owner_name}><input className={inputCls} value={form.owner_name} onChange={set('owner_name')} maxLength={100} /></Field>
                <Field label="Phone *" error={E.phone}><input className={`${inputCls} font-mono`} inputMode="numeric" value={form.phone} onChange={set('phone', digits(10))} placeholder="10-digit mobile" /></Field>
                <Field label="Email" hint="Your login email - cannot be changed."><input className={inputCls} value={seller.email || ''} disabled /></Field>
                <Field label="Store name *" error={E.store_name}><input className={inputCls} value={form.store_name} onChange={set('store_name')} maxLength={100} /></Field>
                <Field label="Store description" className="sm:col-span-2" hint={`${form.store_description.length}/1000`}>
                  <textarea rows={3} maxLength={1000} className={`${inputCls} resize-y`} value={form.store_description} onChange={set('store_description')} placeholder="What do you sell?" />
                </Field>
              </div>
            </fieldset>

            <fieldset className="space-y-3 rounded-2xl border border-primary-light bg-cream p-4">
              <legend className="px-1 text-[11px] font-extrabold uppercase tracking-wider text-primary/60">Pickup location</legend>
              <Field label="Pickup address *" error={E.pickup_address}>
                <textarea rows={2} className={`${inputCls} resize-y`} value={form.pickup_address} onChange={set('pickup_address')} />
              </Field>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Field label="City *" error={E.city}><input className={inputCls} value={form.city} onChange={set('city')} /></Field>
                <Field label="State *" error={E.state}><input className={inputCls} value={form.state} onChange={set('state')} /></Field>
                <Field label="Pincode *" error={E.pincode} className="col-span-2 sm:col-span-1"><input className={`${inputCls} font-mono tracking-wider`} inputMode="numeric" value={form.pincode} onChange={set('pincode', digits(6))} placeholder="560001" /></Field>
              </div>
              <p className="text-[11px] leading-relaxed text-primary/50">Couriers pick up from this address and delivery charges are worked out from this pincode. If you move, tell AVG Mart support so the courier pickup location is updated too.</p>
            </fieldset>

            <fieldset className="space-y-3 rounded-2xl border border-primary-light bg-cream p-4">
              <legend className="px-1 text-[11px] font-extrabold uppercase tracking-wider text-primary/60">Tax</legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="GSTIN" error={E.gst_number} hint="Optional"><input className={`${inputCls} font-mono uppercase tracking-wider`} value={form.gst_number} onChange={set('gst_number', upper(15))} placeholder="29ABCDE1234F1Z5" /></Field>
                <Field label="PAN *" error={E.pan_number}><input className={`${inputCls} font-mono uppercase tracking-wider`} value={form.pan_number} onChange={set('pan_number', upper(10))} placeholder="ABCDE1234F" /></Field>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-bold text-primary">GST certificate <span className="font-medium text-primary/40">(PDF, JPG or PNG, max 5 MB)</span></p>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-primary/20 bg-white px-3.5 py-3 transition hover:border-accent hover:bg-accent/5">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary-light text-primary">{gstFile ? <FileText className="h-5 w-5" /> : <Upload className="h-5 w-5" />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-primary">{gstFile ? gstFile.name : seller.gst_document || pending?.changes?.gst_document ? 'Upload a new certificate' : 'Upload your certificate'}</span>
                    <span className="block text-[11px] text-primary/50">{gstFile ? `${fmtSize(gstFile.size)} - will be checked by admin` : 'Tap to choose a file'}</span>
                  </span>
                  <input type="file" accept="application/pdf,image/jpeg,image/png" className="sr-only" onChange={pickGstFile} />
                </label>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  {seller.gst_document ? <DocLink url={seller.gst_document} label="View current file" className="!text-xs" /> : <span />}
                  {gstFile && <button type="button" onClick={() => setGstFile(null)} className="text-xs font-bold text-red-600 hover:underline cursor-pointer">Remove selected file</button>}
                </div>
              </div>
            </fieldset>

            <fieldset className="space-y-3 rounded-2xl border border-primary-light bg-cream p-4">
              <legend className="px-1 text-[11px] font-extrabold uppercase tracking-wider text-primary/60">Bank settlement</legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Account holder *" error={E.account_holder}><input className={inputCls} value={form.account_holder} onChange={set('account_holder')} /></Field>
                <Field label="Bank name *" error={E.bank_name}><input className={inputCls} value={form.bank_name} onChange={set('bank_name')} /></Field>
                <Field label="IFSC *" error={E.ifsc_code}><input className={`${inputCls} font-mono uppercase tracking-wider`} value={form.ifsc_code} onChange={set('ifsc_code', upper(11))} placeholder="SBIN0001234" /></Field>
                <Field label="Account number" error={E.account_number} hint={pending?.changes?.account_number ? 'A new account number is already pending - enter it again to keep it' : `Current: •••• ${seller.account_last4 || '****'} - leave empty to keep it`}>
                  <input className={`${inputCls} font-mono tracking-wider`} inputMode="numeric" value={form.account_number} onChange={set('account_number', digits(18))} placeholder="Enter only to change" autoComplete="off" />
                </Field>
              </div>
              {bankChanged && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-amber-800"><Lock className="h-3.5 w-3.5" /> Bank details changed - confirm it is you</p>
                  <Field label="Current password *" error={E.current_password}>
                    <input type="password" className={inputCls} value={form.current_password} onChange={set('current_password')} autoComplete="current-password" placeholder="Your login password" />
                  </Field>
                </div>
              )}
            </fieldset>
          </div>
        )}
      </Modal>

      {/* delete account */}
      <Modal open={showDeleteModal} onClose={() => !deleting && setShowDeleteModal(false)} size="sm" busy={deleting} title="Confirm account deletion" subtitle="All your merchant data will be permanently wiped."
        footer={<>
          <button type="button" disabled={deleting} onClick={() => setShowDeleteModal(false)} className="rounded-xl bg-primary-soft px-4 py-2.5 text-xs font-semibold text-primary/80 hover:bg-primary-light disabled:opacity-40 cursor-pointer">Cancel</button>
          <button type="button" disabled={deleting || confirmText !== 'DELETE'} onClick={handleDeleteAccount} className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-red-500 disabled:pointer-events-none disabled:opacity-40 cursor-pointer">{deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}{deleting ? 'Deleting...' : 'Permanently delete'}</button>
        </>}>
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-primary/70">Type <span className="font-mono font-bold text-red-600">DELETE</span> below to permanently delete <b className="text-primary">{seller.store_name}</b> and all its records.</p>
          <input autoFocus value={confirmText} onChange={(e) => setConfirmText(e.target.value)} disabled={deleting} placeholder="Type DELETE to confirm" className="w-full rounded-xl border border-primary-light bg-white px-4 py-2.5 font-mono text-sm font-bold text-primary placeholder:text-primary/45 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-100" />
        </div>
      </Modal>
    </div>
  )
}
export default SellerProfile
