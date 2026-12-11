import React, { useState, useEffect } from 'react'
import { User, Building2, Store, MapPin, Landmark, CheckCircle2, Loader2, Gift, Copy, Check, Trash2, TriangleAlert } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Modal from '../../components/Modal'

const Item = ({ k, v, mono, wrap }) => (
  <div className="min-w-0"><p className="text-[11px] font-semibold uppercase tracking-wider text-primary/45">{k}</p><p className={`mt-1 text-sm font-semibold text-primary ${mono ? 'font-mono uppercase' : ''} ${wrap ? 'break-all' : ''}`}>{v || '-'}</p></div>
)
const Card = ({ icon: I, title, children, className = '' }) => (
  <section className={`space-y-4 rounded-3xl border border-primary-light bg-white p-6 shadow-sm ${className}`}>
    <h2 className="flex items-center gap-2 border-b border-primary-soft pb-3 text-sm font-extrabold text-primary"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/20 text-primary"><I className="h-4 w-4" /></span>{title}</h2>
    {children}
  </section>
)

const SellerProfile = () => {
  const [seller, setSeller] = useState(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => { fetchProfile() }, [])

  const fetchProfile = async () => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${import.meta.env.VITE_APP_BASE_URL}/api/seller/profile`, { headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Failed to fetch profile')
      setSeller(data.seller)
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

  const handleDeleteAccount = async () => {
    if (confirmText !== 'DELETE') return toast.error('Please type DELETE to confirm account deletion.')
    setDeleting(true)
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${import.meta.env.VITE_APP_BASE_URL}/api/seller/profile`, { method: 'DELETE', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } })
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

  return (
    <div className="space-y-6 text-primary rounded-2xl bg-cream p-6 shadow-sm sm:p-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-[#123A7A] to-primary p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-accent text-primary"><Store className="h-8 w-8" /></span>
            <div>
              <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{seller.store_name}</h1><span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-bold capitalize text-emerald-300 ring-1 ring-emerald-400/40"><CheckCircle2 className="h-3 w-3" />{seller.status || 'Active'}</span></div>
              <p className="mt-1 text-sm text-white/75">{seller.store_description || 'No store description provided.'}</p>
            </div>
          </div>
          <div className="rounded-2xl bg-white/10 px-5 py-3 ring-1 ring-white/10"><p className="text-[10px] font-bold uppercase tracking-widest text-accent">Merchant ID</p><p className="font-mono text-base font-bold">#AVG-SLR-{seller.id}</p></div>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <Card icon={User} title="Account & owner">
          <div className="grid gap-4 sm:grid-cols-2"><Item k="Owner name" v={seller.owner_name} /><Item k="Phone" v={seller.phone} /><div className="sm:col-span-2"><Item k="Email" v={seller.email} wrap /></div></div>
        </Card>

        <Card icon={Gift} title="Referral program">
          <p className="text-sm text-primary/60">Share your code with other merchants and grow the AVG network.</p>
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-accent/30 bg-accent/10 p-3.5">
            <div><p className="text-[11px] font-semibold uppercase tracking-wider text-primary/70">Your referral code</p><p className="mt-0.5 font-mono text-lg font-extrabold tracking-wider text-primary">{seller.referral_code || 'Generating...'}</p></div>
            <button onClick={handleCopyCode} className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-extrabold text-primary hover:bg-accent/90 cursor-pointer">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? 'Copied' : 'Copy'}</button>
          </div>
        </Card>

        <Card icon={Building2} title="Tax & verification">
          <div className="grid gap-4 sm:grid-cols-2"><Item k="GSTIN" v={seller.gst_number} mono /><Item k="PAN" v={seller.pan_number || 'N/A'} mono /></div>
        </Card>

        <Card icon={MapPin} title="Shipping & pickup location">
          <Item k="Pickup address" v={seller.pickup_address} />
          <div className="grid grid-cols-3 gap-3"><Item k="City" v={seller.city} /><Item k="State" v={seller.state} /><Item k="Pincode" v={seller.pincode} /></div>
          <div><p className="text-[11px] font-semibold uppercase tracking-wider text-primary/45">Fulfilment mode</p><span className="mt-1 inline-block rounded-lg bg-primary-soft px-3 py-1 text-xs font-bold text-primary/80">{seller.shipping_type === 'standard' ? 'AVG Logistics fulfilled' : 'Self ship / local express'}</span></div>
        </Card>

        <Card icon={Landmark} title="Bank settlement details" className="md:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Item k="Account holder" v={seller.account_holder} /><Item k="Bank" v={seller.bank_name} /><Item k="IFSC" v={seller.ifsc_code} mono /><Item k="Account number" v={`•••• •••• ${seller.account_number ? seller.account_number.slice(-4) : '****'}`} mono /></div>
        </Card>
      </div>

      <section className="flex flex-col gap-4 rounded-3xl border border-red-200 bg-red-50/60 p-6 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-red-700"><TriangleAlert className="h-4 w-4" /> Danger zone - delete account</h2>
          <p className="max-w-2xl text-sm text-primary/70">Permanently delete your seller account, store profile, products, payout logs and referral records. This cannot be undone.</p>
        </div>
        <button type="button" onClick={() => { setConfirmText(''); setShowDeleteModal(true) }} className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-red-300 bg-white px-5 py-3 text-xs font-bold text-red-600 hover:bg-red-600 hover:text-white cursor-pointer"><Trash2 className="h-4 w-4" /> Delete account</button>
      </section>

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
