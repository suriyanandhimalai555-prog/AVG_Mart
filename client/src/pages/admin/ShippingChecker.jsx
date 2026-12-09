import React, { useState } from 'react'
import { toast } from 'react-hot-toast'
import { Truck, Search, ArrowRight, CheckCircle2, AlertCircle, MapPin, Package, Zap } from 'lucide-react'

// Admin test page: pickup + drop pincode -> courier options and shipping cost (Shypfy).
// Calls POST /api/auth/admin/shipping/check
const API = `${import.meta.env.VITE_APP_BASE_URL}/api/auth`
const inr = (n) => (n === null || n === undefined ? '-' : `₹${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)

const Field = ({ label, hint, children }) => (
  <label className="block space-y-1.5">
    <span className="text-xs font-semibold text-slate-700">{label}</span>
    {children}
    {hint && <span className="block text-[11px] text-slate-400">{hint}</span>}
  </label>
)
const inputCls = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-lime-500 focus:outline-none focus:ring-2 focus:ring-lime-200'

const ShippingChecker = () => {
  const [f, setF] = useState({ pickup_pincode: '', drop_pincode: '', payment_type: 'Prepaid', invoice_amount: '500', weight_grams: '500', length_cm: '10', width_cm: '10', height_cm: '10' })
  const [loading, setLoading] = useState(false)
  const [res, setRes] = useState(null)

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const digits = (k) => (e) => setF({ ...f, [k]: e.target.value.replace(/\D/g, '') })

  const check = async (e) => {
    e.preventDefault()
    if (!/^\d{6}$/.test(f.pickup_pincode) || !/^\d{6}$/.test(f.drop_pincode)) return toast.error('Enter valid 6-digit pickup and drop pincodes.')
    setLoading(true)
    setRes(null)
    try {
      const r = await fetch(`${API}/admin/shipping/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify(f)
      })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(data.message || 'Check failed')
      setRes(data)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  const opts = [...(res?.options || [])].sort((a, b) => (a.forward.total ?? 1e9) - (b.forward.total ?? 1e9))
  const best = res?.cheapest_forward
  const cod = res?.input?.payment_type === 'COD'

  return (
    <div className="min-h-screen space-y-6 text-slate-800">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-lime-400/20 blur-3xl" />
        <div className="relative flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-lime-400 text-slate-900"><Truck className="h-7 w-7" /></span>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-300">Orders & Shipping</p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Shipping checker</h1>
            <p className="mt-1 text-sm text-slate-300">Enter two pincodes to see if a courier serves the route and what it costs.</p>
          </div>
        </div>
      </section>

      <form onSubmit={check} className="space-y-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-[1fr_auto_1fr]">
          <Field label="Pickup pincode (seller)">
            <div className="relative"><MapPin className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600" /><input className={`${inputCls} pl-10 text-base font-mono tracking-widest`} inputMode="numeric" maxLength={6} placeholder="612604" value={f.pickup_pincode} onChange={digits('pickup_pincode')} /></div>
          </Field>
          <span className="mx-auto hidden h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400 md:flex"><ArrowRight className="h-5 w-5" /></span>
          <Field label="Drop pincode (customer)">
            <div className="relative"><MapPin className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-rose-500" /><input className={`${inputCls} pl-10 text-base font-mono tracking-widest`} inputMode="numeric" maxLength={6} placeholder="562107" value={f.drop_pincode} onChange={digits('drop_pincode')} /></div>
          </Field>
        </div>

        <div className="rounded-2xl bg-slate-50 p-4">
          <p className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500"><Package className="h-3.5 w-3.5" /> Parcel details</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Field label="Payment">
              <select className={`${inputCls} cursor-pointer`} value={f.payment_type} onChange={set('payment_type')}><option>Prepaid</option><option>COD</option></select>
            </Field>
            <Field label="Invoice ₹"><input className={inputCls} value={f.invoice_amount} onChange={digits('invoice_amount')} /></Field>
            <Field label="Weight (g)"><input className={inputCls} value={f.weight_grams} onChange={digits('weight_grams')} /></Field>
            <Field label="Length (cm)"><input className={inputCls} value={f.length_cm} onChange={digits('length_cm')} /></Field>
            <Field label="Width (cm)"><input className={inputCls} value={f.width_cm} onChange={digits('width_cm')} /></Field>
            <Field label="Height (cm)"><input className={inputCls} value={f.height_cm} onChange={digits('height_cm')} /></Field>
          </div>
        </div>

        <button disabled={loading} className="inline-flex items-center gap-2 rounded-xl bg-lime-400 px-7 py-3 text-sm font-extrabold text-slate-900 shadow-lg shadow-lime-400/25 hover:bg-lime-300 disabled:opacity-60 cursor-pointer">
          <Search className="h-4 w-4 stroke-[2.5]" /> {loading ? 'Checking...' : 'Check availability'}
        </button>
      </form>

      {res && !res.serviceable && (
        <div className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50 p-5">
          <p className="flex items-start gap-3 text-sm text-rose-800"><AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" /><span><b>Not available: </b>{res.error || 'No courier serves this route.'}</span></p>
          {res.debug && (
            <details className="pl-8 text-xs text-slate-600">
              <summary className="cursor-pointer font-bold text-rose-700 hover:underline">Debug: what Shypfy returned (send this to your developer)</summary>
              <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-rose-100 bg-white p-3 text-slate-700">{JSON.stringify(res.debug, null, 2)}</pre>
            </details>
          )}
        </div>
      )}

      {res?.serviceable && (
        <section className="space-y-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-xl bg-slate-100 px-3 py-1.5 font-mono text-sm font-bold text-slate-800">{res.pickup}</span>
              <ArrowRight className="h-4 w-4 text-slate-400" />
              <span className="rounded-xl bg-slate-100 px-3 py-1.5 font-mono text-sm font-bold text-slate-800">{res.drop}</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-lime-100 px-3 py-1 text-xs font-bold text-lime-800"><CheckCircle2 className="h-3.5 w-3.5" /> Serviceable</span>
            </div>
            {best && (
              <div className="rounded-2xl bg-gradient-to-br from-lime-300 to-lime-400 px-5 py-3 text-right shadow-md shadow-lime-400/20">
                <p className="flex items-center justify-end gap-1 text-[11px] font-bold uppercase tracking-wider text-lime-900"><Zap className="h-3 w-3" /> Cheapest delivery</p>
                <p className="text-3xl font-black text-slate-900">{inr(best.forward.total)}</p>
                <p className="text-xs font-semibold text-lime-950/80">{best.courier}{best.tat_min != null ? ` · ${best.tat_min}-${best.tat_max} days` : ''}</p>
              </div>
            )}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Courier</th><th className="px-3 py-3">Days</th><th className="px-3 py-3 text-right">Freight</th><th className="px-3 py-3 text-right">Fuel</th>
                  {cod && <th className="px-3 py-3 text-right">COD</th>}
                  <th className="px-3 py-3 text-right">Tax</th><th className="px-3 py-3 text-right">Delivery total</th><th className="px-3 py-3 text-right">Return pickup</th><th className="px-4 py-3 text-right">RTO</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {opts.map((o, i) => (
                  <tr key={o.courier + i} className={i === 0 ? 'bg-lime-50' : 'hover:bg-slate-50'}>
                    <td className="px-4 py-3 font-bold text-slate-900">{o.courier}{i === 0 && <span className="ml-2 rounded bg-lime-400 px-1.5 py-0.5 text-[10px] font-black uppercase text-slate-900">Cheapest</span>}</td>
                    <td className="px-3 py-3 text-slate-600">{o.tat_min != null ? `${o.tat_min}-${o.tat_max}` : '-'}</td>
                    <td className="px-3 py-3 text-right text-slate-600">{inr(o.forward.freight)}</td>
                    <td className="px-3 py-3 text-right text-slate-600">{inr(o.forward.fuel)}</td>
                    {cod && <td className="px-3 py-3 text-right text-slate-600">{inr(o.forward.cod)}</td>}
                    <td className="px-3 py-3 text-right text-slate-600">{inr(o.forward.tax)}</td>
                    <td className="px-3 py-3 text-right font-extrabold text-slate-900">{inr(o.forward.total)}</td>
                    <td className="px-3 py-3 text-right text-slate-600">{inr(o.reverse.total)}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{inr(o.rto_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-xs leading-relaxed text-slate-500">Package: {res.input?.spec?.weight} g, {res.input?.spec?.length}×{res.input?.spec?.width}×{res.input?.spec?.height} cm · {res.input?.payment_type} · invoice ₹{res.input?.invoice_amount}. "Return pickup" is the cost to bring the parcel back from the customer. Estimates come from the Shypfy rate card.</p>
        </section>
      )}
    </div>
  )
}

export default ShippingChecker
