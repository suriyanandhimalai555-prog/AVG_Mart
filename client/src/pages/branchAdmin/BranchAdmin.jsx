import React, { useState, useEffect, useMemo } from 'react'
import { User, Mail, Building2, MapPin, Key, Edit2, Plus, ArrowRight, Search, Shield } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Modal from '../../components/Modal'
import Pagination, { usePagination } from '../../components/Pagination'

const EMPTY = { name: '', email: '', branch: '', pincodes: '', password: '' }
const input = 'w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-lime-500 focus:outline-none focus:ring-2 focus:ring-lime-200'

const Field = ({ label, icon: I, children, top }) => (
  <label className="block space-y-1.5">
    <span className="text-xs font-semibold text-slate-700">{label} *</span>
    <div className="relative"><I className={`pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400 ${top ? 'top-3.5' : 'top-1/2 -translate-y-1/2'}`} />{children}</div>
  </label>
)

const BranchAdmin = () => {
  const [admins, setAdmins] = useState([])
  const [isLoadingRegistry, setIsLoadingRegistry] = useState(true)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState(EMPTY)
  const [query, setQuery] = useState('')
  const token = localStorage.getItem('token')
  const API = `${import.meta.env.VITE_APP_BASE_URL}/api/auth/admin/branch`

  const fetchBranchAdministrators = async () => {
    setIsLoadingRegistry(true)
    try {
      const response = await fetch(API, { headers: { Authorization: `Bearer ${token}` } })
      if (response.ok) setAdmins(await response.json())
      else toast.error('Failed to load branch admins.')
    } catch (err) {
      console.error(err)
      toast.error('Connection error while loading branch admins.')
    } finally {
      setIsLoadingRegistry(false)
    }
  }
  useEffect(() => { fetchBranchAdministrators() }, [])

  const handleInputChange = (e) => { const { name, value } = e.target; setFormData((p) => ({ ...p, [name]: value })) }
  const openCreate = () => { setFormData(EMPTY); setEditingId(null); setIsModalOpen(true) }
  const openEdit = (a) => { setFormData({ name: a.name, email: a.email, branch: a.branch, pincodes: a.pincodes, password: '' }); setEditingId(a.id); setIsModalOpen(true) }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.name || !formData.email || !formData.branch || !formData.pincodes || (!editingId && !formData.password)) {
      return toast.error('Please fill in all mandatory fields.')
    }
    setIsSubmitting(true)
    const toastId = toast.loading(editingId ? 'Saving changes...' : 'Creating branch admin and emailing credentials...')
    try {
      const body = { ...formData }
      if (editingId) delete body.password
      const response = await fetch(editingId ? `${API}/${editingId}` : API, {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body)
      })
      const result = await response.json()
      if (response.ok) {
        toast.success(editingId ? 'Branch admin updated.' : 'Branch admin created. Login details were emailed.', { id: toastId })
        setIsModalOpen(false); setFormData(EMPTY); setEditingId(null)
        fetchBranchAdministrators()
      } else {
        toast.error(result.message || 'Validation failed.', { id: toastId })
      }
    } catch (err) {
      console.error(err)
      toast.error('Network error. Please try again.', { id: toastId })
    } finally {
      setIsSubmitting(false)
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? admins.filter((a) => [a.name, a.email, a.branch, a.pincodes, a.nodeId].some((v) => String(v || '').toLowerCase().includes(q))) : admins
  }, [admins, query])
  const pg = usePagination(filtered, { size: 10, resetOn: [query] })
  const pinCount = admins.reduce((n, a) => n + String(a.pincodes || '').split(',').filter((x) => x.trim()).length, 0)

  return (
    <div className="min-h-screen space-y-6 text-slate-800">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-lime-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-300">People & Money</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Branch admins</h1>
            <p className="mt-2 text-sm text-slate-300">Create branch logins, assign each a hub and the pincodes it serves.</p>
            <button onClick={openCreate} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-lime-400 px-5 py-3 text-sm font-extrabold text-slate-900 shadow hover:bg-lime-300 cursor-pointer"><Plus className="h-4 w-4 stroke-[3]" /> Add branch admin</button>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:w-80">
            {[['Branch admins', admins.length, 'text-white'], ['Pincodes covered', pinCount, 'text-lime-300']].map(([l, v, c]) => (
              <div key={l} className="rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/10"><p className={`text-2xl font-extrabold leading-none ${c}`}>{v}</p><p className="mt-1.5 text-xs font-medium text-slate-300">{l}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, email, branch or pincode..." className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm placeholder:text-slate-400 focus:border-lime-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-lime-200" />
        </div>
      </section>

      {isLoadingRegistry ? (
        <div className="animate-pulse rounded-2xl border border-slate-200 bg-white py-24 text-center text-sm font-semibold text-lime-700">Loading branch admins...</div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border-2 border-dashed border-slate-300 bg-white p-14 text-center"><Shield className="mb-3 h-8 w-8 text-slate-300" /><p className="text-lg font-extrabold text-slate-900">{admins.length ? 'Nothing matches your search' : 'No branch admins yet'}</p></div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr><th className="px-5 py-3.5">ID</th><th className="px-5 py-3.5">Administrator</th><th className="px-5 py-3.5">Hub</th><th className="px-5 py-3.5">Coverage pincodes</th><th className="px-5 py-3.5 text-center">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pg.items.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-5 py-4 font-mono text-xs font-bold text-lime-700">{a.nodeId || `BR-${a.id}`}</td>
                    <td className="px-5 py-4"><p className="font-bold text-slate-900">{a.name}</p><p className="text-xs text-slate-500">{a.email}</p></td>
                    <td className="px-5 py-4 font-semibold text-slate-700">{a.branch}</td>
                    <td className="max-w-xs px-5 py-4"><div className="flex flex-wrap gap-1">{String(a.pincodes || '').split(',').filter((x) => x.trim()).slice(0, 6).map((p) => <span key={p} className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">{p.trim()}</span>)}{String(a.pincodes || '').split(',').filter((x) => x.trim()).length > 6 && <span className="text-[11px] font-semibold text-slate-500">+{String(a.pincodes).split(',').filter((x) => x.trim()).length - 6} more</span>}</div></td>
                    <td className="px-5 py-4 text-center"><button onClick={() => openEdit(a)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-lime-400 hover:bg-lime-400 hover:text-slate-900 cursor-pointer"><Edit2 className="h-3 w-3" /> Edit</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination pg={pg} label="branch admins" />
        </>
      )}

      <Modal open={isModalOpen} onClose={() => setIsModalOpen(false)} size="md" busy={isSubmitting}
        title={editingId ? 'Edit branch admin' : 'New branch admin'} subtitle={editingId ? 'Password cannot be changed here.' : 'Login details are emailed to the admin.'}
        footer={<>
          <button type="button" onClick={() => setIsModalOpen(false)} className="rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer">Cancel</button>
          <button type="submit" form="branch-form" disabled={isSubmitting} className="inline-flex items-center gap-2 rounded-xl bg-lime-400 px-5 py-2.5 text-xs font-extrabold text-slate-900 hover:bg-lime-300 disabled:opacity-50 cursor-pointer">{isSubmitting ? 'Saving...' : editingId ? 'Save changes' : 'Create admin'} {!isSubmitting && <ArrowRight className="h-3.5 w-3.5" />}</button>
        </>}>
        <form id="branch-form" onSubmit={handleSubmit} className="space-y-4">
          <Field label="Name" icon={User}><input name="name" value={formData.name} onChange={handleInputChange} placeholder="e.g. Ramesh Kumar" className={input} required /></Field>
          <Field label="Email" icon={Mail}><input type="email" name="email" value={formData.email} onChange={handleInputChange} placeholder="branch@yourstore.com" className={input} required /></Field>
          {!editingId && <Field label="Password" icon={Key}><input name="password" value={formData.password} onChange={handleInputChange} placeholder="Set a login password" className={`${input} font-mono`} required /></Field>}
          <Field label="Assigned branch" icon={Building2}><input name="branch" value={formData.branch} onChange={handleInputChange} placeholder="e.g. South Bengaluru Hub" className={input} required /></Field>
          <Field label="Serviceable pincodes" icon={MapPin} top><textarea name="pincodes" rows="3" value={formData.pincodes} onChange={handleInputChange} placeholder="Comma separated, e.g. 560001, 560011, 560078" className={`${input} resize-none font-mono`} required /></Field>
        </form>
      </Modal>
    </div>
  )
}
export default BranchAdmin
