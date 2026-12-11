import React, { useState } from 'react'
import { toast } from 'react-hot-toast'
import { Truck, Search, ArrowRight, CheckCircle2, AlertCircle, MapPin, Package, Zap } from 'lucide-react'

// Admin test page: pickup + drop pincode -> courier options and shipping cost (Shypfy).
// Calls POST /api/auth/admin/shipping/check
const API = `${import.meta.env.VITE_APP_BASE_URL}/api/auth`
const inr = (n) => (n === null || n === undefined ? '-' : `₹${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)

const Field = ({ label, hint, children }) => (
  <label className="block space-y-1.5">
    <span className="text-xs font-semibold text-primary/80">{label}</span>
    {children}
    {hint && <span className="block text-[11px] text-primary/45">{hint}</span>}
  </label>
)
const inputCls = 'w-full rounded-xl border border-primary-light bg-white px-3.5 py-2.5 text-sm text-primary placeholder:text-primary/45 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30'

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
    <div className="min-h-screen space-y-6 text-primary">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-[#123A7A] to-primary p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-accent text-primary"><Truck className="h-7 w-7" /></span>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Orders & Shipping</p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Shipping checker</h1>
            <p className="mt-1 text-sm text-white/75">Enter two pincodes to see if a courier serves the route and what it costs.</p>
          </div>
        </div>
      </section>

      <form onSubmit={check} className="space-y-6 rounded-3xl border border-primary-light bg-white p-5 shadow-sm sm:p-7">
        <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-[1fr_auto_1fr]">
          <Field label="Pickup pincode (seller)">
            <div className="relative"><MapPin className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600" /><input className={`${inputCls} pl-10 text-base font-mono tracking-widest`} inputMode="numeric" maxLength={6} placeholder="612604" value={f.pickup_pincode} onChange={digits('pickup_pincode')} /></div>
          </Field>
          <span className="mx-auto hidden h-10 w-10 items-center justify-center rounded-full bg-primary-soft text-primary/45 md:flex"><ArrowRight className="h-5 w-5" /></span>
          <Field label="Drop pincode (customer)">
            <div className="relative"><MapPin className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-rose-500" /><input className={`${inputCls} pl-10 text-base font-mono tracking-widest`} inputMode="numeric" maxLength={6} placeholder="562107" value={f.drop_pincode} onChange={digits('drop_pincode')} /></div>
          </Field>
        </div>

        <div className="rounded-2xl bg-cream p-4">
          <p className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary/60"><Package className="h-3.5 w-3.5" /> Parcel details</p>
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

        <button disabled={loading} className="inline-flex items-center gap-2 rounded-xl bg-accent px-7 py-3 text-sm font-extrabold text-primary shadow-lg shadow-accent/25 hover:bg-accent/90 disabled:opacity-60 cursor-pointer">
          <Search className="h-4 w-4 stroke-[2.5]" /> {loading ? 'Checking...' : 'Check availability'}
        </button>
      </form>

      {res && !res.serviceable && (
        <div className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50 p-5">
          <p className="flex items-start gap-3 text-sm text-rose-800"><AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" /><span><b>Not available: </b>{res.error || 'No courier serves this route.'}</span></p>
          {res.debug && (
            <details className="pl-8 text-xs text-primary/70">
              <summary className="cursor-pointer font-bold text-rose-700 hover:underline">Debug: what Shypfy returned (send this to your developer)</summary>
              <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-rose-100 bg-white p-3 text-primary/80">{JSON.stringify(res.debug, null, 2)}</pre>
            </details>
          )}
        </div>
      )}

      {res?.serviceable && (
        <section className="space-y-5 rounded-3xl border border-primary-light bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-xl bg-primary-soft px-3 py-1.5 font-mono text-sm font-bold text-primary">{res.pickup}</span>
              <ArrowRight className="h-4 w-4 text-primary/45" />
              <span className="rounded-xl bg-primary-soft px-3 py-1.5 font-mono text-sm font-bold text-primary">{res.drop}</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800"><CheckCircle2 className="h-3.5 w-3.5" /> Serviceable</span>
            </div>
            {best && (
              <div className="rounded-2xl bg-gradient-to-br from-accent/80 to-accent px-5 py-3 text-right shadow-md shadow-accent/20">
                <p className="flex items-center justify-end gap-1 text-[11px] font-bold uppercase tracking-wider text-primary"><Zap className="h-3 w-3" /> Cheapest delivery</p>
                <p className="text-3xl font-black text-primary">{inr(best.forward.total)}</p>
                <p className="text-xs font-semibold text-primary/80">{best.courier}{best.tat_min != null ? ` · ${best.tat_min}-${best.tat_max} days` : ''}</p>
              </div>
            )}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-primary-light">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="bg-cream text-left text-[11px] font-bold uppercase tracking-wider text-primary/60">
                  <th className="px-4 py-3">Courier</th><th className="px-3 py-3">Days</th><th className="px-3 py-3 text-right">Freight</th><th className="px-3 py-3 text-right">Fuel (FSC)</th>
                  {cod && <th className="px-3 py-3 text-right">COD</th>}
                  <th className="px-3 py-3 text-right">GST</th><th className="px-3 py-3 text-right">Delivery total</th><th className="px-3 py-3 text-right">Return pickup</th><th className="px-4 py-3 text-right">RTO</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-primary-soft">
                {opts.map((o, i) => (
                  <tr key={o.courier + i} className={i === 0 ? 'bg-accent/10' : 'hover:bg-cream'}>
                    <td className="px-4 py-3 font-bold text-primary">{o.courier}{i === 0 && <span className="ml-2 rounded bg-accent px-1.5 py-0.5 text-[10px] font-black uppercase text-primary">Cheapest</span>}</td>
                    <td className="px-3 py-3 text-primary/70">{o.tat_min != null ? `${o.tat_min}-${o.tat_max}` : '-'}</td>
                    <td className="px-3 py-3 text-right text-primary/70">{inr(o.forward.freight)}</td>
                    <td className="px-3 py-3 text-right text-primary/70">{inr(o.forward.fuel)}{o.forward.fuel_source === 'derived' && <span title="Worked out from the fuel % Shypfy returned" className="ml-0.5 text-accent">*</span>}</td>
                    {cod && <td className="px-3 py-3 text-right text-primary/70">{inr(o.forward.cod)}</td>}
                    <td className="px-3 py-3 text-right text-primary/70">{inr(o.forward.tax)}{o.forward.tax_source === 'derived' && <span title="Worked out from the GST % Shypfy returned" className="ml-0.5 text-accent">*</span>}</td>
                    <td className="px-3 py-3 text-right font-extrabold text-primary">{inr(o.forward.total)}</td>
                    <td className="px-3 py-3 text-right text-primary/70">{inr(o.reverse.total)}</td>
                    <td className="px-4 py-3 text-right text-primary/70">{inr(o.rto_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {best && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ['Freight', best.forward.freight],
                  ['Fuel surcharge (FSC)', best.forward.fuel],
                  ['GST', best.forward.tax],
                  ['Delivery total', best.forward.total, true],
                ].map(([label, value, strong]) => (
                  <div key={label} className={`min-w-0 rounded-2xl p-3.5 ${strong ? 'bg-accent/20 ring-1 ring-accent/40' : 'bg-cream'}`}>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-primary/55">{label}</p>
                    <p className={`mt-1 break-words font-extrabold ${strong ? 'text-lg text-primary' : 'text-base text-primary/80'}`}>{inr(value)}</p>
                  </div>
                ))}
              </div>
              {best.forward.total != null && (
                <p className="flex items-start gap-2 rounded-xl border border-accent/40 bg-accent/10 px-3.5 py-2.5 text-xs text-primary"><Zap className="mt-0.5 h-4 w-4 shrink-0" /> Customers are charged the rounded total: <b>₹{Math.round(best.forward.total)}</b> (Shypfy total {inr(best.forward.total)} rounded to the nearest rupee).</p>
              )}
              {best.forward.total_includes_tax === false && (
                <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> Shypfy's total does <b>not</b> include GST. The delivery charge shown to customers is before GST.</p>
              )}
              {best.forward.total_includes_tax === true && (
                <p className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> Shypfy's total already includes the GST shown above.</p>
              )}
              {(best.forward.fuel === null || best.forward.tax === null) && (
                <p className="flex items-start gap-2 rounded-xl border border-primary-light bg-primary-soft px-3.5 py-2.5 text-xs text-primary/70"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> Shypfy did not send {best.forward.fuel === null && best.forward.tax === null ? 'fuel surcharge or GST' : best.forward.fuel === null ? 'a fuel surcharge' : 'GST'} in this reply. Open the raw response below to see which fields it does send.</p>
              )}
            </div>
          )}

          <details className="rounded-2xl border border-primary-light bg-cream px-4 py-3 text-xs text-primary/70">
            <summary className="cursor-pointer font-bold text-primary">Raw Shypfy response (field names)</summary>
            {best?.forward?.found?.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {best.forward.found.map((f, i) => (
                  <span key={i} className="rounded-lg bg-white px-2 py-1 font-mono text-[11px] ring-1 ring-primary-light"><b className="text-primary">{f.as}</b> ← {f.field} = {String(f.value)}</span>
                ))}
              </div>
            )}
            <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-xl border border-primary-light bg-white p-3 text-primary/80">{JSON.stringify(res.raw_first ?? null, null, 2)}</pre>
          </details>

          <p className="text-xs leading-relaxed text-primary/60">Package: {res.input?.spec?.weight} g, {res.input?.spec?.length}×{res.input?.spec?.width}×{res.input?.spec?.height} cm · {res.input?.payment_type} · invoice ₹{res.input?.invoice_amount}. "Return pickup" is the cost to bring the parcel back from the customer. Estimates come from the Shypfy rate card.</p>
        </section>
      )}
    </div>
  )
}

export default ShippingChecker
