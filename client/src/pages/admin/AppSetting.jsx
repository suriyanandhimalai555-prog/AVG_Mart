import React, { useState, useEffect, useCallback } from 'react'
import { Smartphone, RefreshCw, User, Store, ShieldAlert } from 'lucide-react'
import toast from 'react-hot-toast'

const input = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-lime-500 focus:outline-none focus:ring-2 focus:ring-lime-200'
const Field = ({ label, hint, children }) => (
  <label className="block space-y-1.5"><span className="text-xs font-semibold text-slate-700">{label}</span>{children}{hint && <span className="block text-[11px] text-slate-400">{hint}</span>}</label>
)

const AppSetting = () => {
  const [activeTab, setActiveTab] = useState('user')
  const [formData, setFormData] = useState({ androidCurrent: '2.0.0', androidMinimum: '2.0.0', iosCurrent: '1.0.0', iosMinimum: '1.0.0', releaseNotes: '', forceUpdate: true })
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const fetchSettings = useCallback(async (appType) => {
    setLoading(true)
    try {
      const response = await fetch(`${import.meta.env.VITE_APP_BASE_URL}/api/settings?appType=${appType}`)
      const result = await response.json()
      if (result.success && result.data) {
        setFormData({
          androidCurrent: result.data.androidCurrent || '',
          androidMinimum: result.data.androidMinimum || '',
          iosCurrent: result.data.iosCurrent || '',
          iosMinimum: result.data.iosMinimum || '',
          releaseNotes: result.data.releaseNotes || '',
          forceUpdate: result.data.forceUpdate ?? true
        })
      }
    } catch (error) {
      console.error('Failed to load settings:', error)
      toast.error('Failed to load initial settings')
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => { fetchSettings(activeTab) }, [activeTab, fetchSettings])

  const handleChange = (e) => { const { name, value } = e.target; setFormData((p) => ({ ...p, [name]: value })) }
  const handleToggle = () => setFormData((p) => ({ ...p, forceUpdate: !p.forceUpdate }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const response = await fetch(`${import.meta.env.VITE_APP_BASE_URL}/api/settings`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...formData, appType: activeTab })
      })
      const result = await response.json()
      if (result.success) toast.success(`${activeTab.toUpperCase()} app settings saved!`)
      else toast.error(result.message || 'Failed to save settings')
    } catch (error) {
      toast.error('Error connecting to backend server')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen space-y-6 text-slate-800">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-lime-400/20 blur-3xl" />
        <div className="relative">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-300">Store</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">App settings</h1>
          <p className="mt-2 max-w-xl text-sm text-slate-300">Set the latest and minimum app versions, and whether outdated builds are forced to update.</p>
        </div>
      </section>

      <div className="inline-flex rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
        {[['user', 'User app', User], ['seller', 'Seller app', Store]].map(([k, l, I]) => (
          <button key={k} type="button" onClick={() => setActiveTab(k)} className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold cursor-pointer ${activeTab === k ? 'bg-lime-400 text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}><I className="h-4 w-4" />{l}</button>
        ))}
      </div>

      <div className="relative space-y-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        {loading && <div className="absolute inset-0 z-10 flex items-center justify-center rounded-3xl bg-white/70 text-sm font-semibold text-lime-700 backdrop-blur-sm"><RefreshCw className="mr-2 h-5 w-5 animate-spin" />Loading {activeTab} app settings...</div>}

        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-100 text-lime-700"><Smartphone className="h-6 w-6" /></span>
          <div><h2 className="text-lg font-extrabold capitalize text-slate-900">{activeTab} app versions</h2><p className="text-xs text-slate-500">Controls which Android and iOS builds are accepted for the {activeTab} app.</p></div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="Android - current version"><input name="androidCurrent" value={formData.androidCurrent} onChange={handleChange} placeholder="e.g. 2.0.0" className={input} /></Field>
            <Field label="Android - minimum version" hint="Older builds must update"><input name="androidMinimum" value={formData.androidMinimum} onChange={handleChange} placeholder="e.g. 2.0.0" className={input} /></Field>
            <Field label="iOS - current version"><input name="iosCurrent" value={formData.iosCurrent} onChange={handleChange} placeholder="e.g. 1.0.0" className={input} /></Field>
            <Field label="iOS - minimum version" hint="Older builds must update"><input name="iosMinimum" value={formData.iosMinimum} onChange={handleChange} placeholder="e.g. 1.0.0" className={input} /></Field>
          </div>
          <Field label="Release notes (optional)"><textarea name="releaseNotes" rows={4} value={formData.releaseNotes} onChange={handleChange} placeholder="What changed in this version..." className={`${input} resize-y`} /></Field>

          <div className="flex flex-col gap-4 border-t border-slate-100 pt-5 md:flex-row md:items-center md:justify-between">
            <button type="button" role="switch" aria-checked={formData.forceUpdate} onClick={handleToggle} className={`flex items-center gap-3 rounded-2xl border p-3 text-left cursor-pointer ${formData.forceUpdate ? 'border-lime-300 bg-lime-50' : 'border-slate-200 bg-slate-50'}`}>
              <span className={`relative inline-flex h-7 w-12 shrink-0 rounded-full p-0.5 transition-colors ${formData.forceUpdate ? 'bg-lime-500' : 'bg-slate-300'}`}><span className={`inline-block h-6 w-6 rounded-full bg-white shadow transition ${formData.forceUpdate ? 'translate-x-5' : 'translate-x-0'}`} /></span>
              <span><span className="flex items-center gap-1.5 text-sm font-bold text-slate-900"><ShieldAlert className="h-4 w-4 text-lime-600" />Force update</span><span className="text-xs text-slate-500">{formData.forceUpdate ? 'ON - outdated builds are blocked at launch.' : 'OFF - users can skip updating.'}</span></span>
            </button>
            <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-lime-400 px-8 py-3 text-sm font-extrabold text-slate-900 shadow-sm hover:bg-lime-300 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer">{saving && <RefreshCw className="h-4 w-4 animate-spin" />}{saving ? 'Saving...' : `Save ${activeTab} settings`}</button>
          </div>
        </form>
      </div>
    </div>
  )
}
export default AppSetting
