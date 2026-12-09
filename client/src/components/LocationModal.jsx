import React, { useState } from 'react'
import { MapPin, X, Navigation, Check, AlertCircle, RefreshCw } from 'lucide-react'

const POPULAR_CITIES = ['Bengaluru', 'Mumbai', 'Delhi NCR', 'Chennai', 'Hyderabad', 'Kolkata', 'Pune', 'Ahmedabad']

const LocationModal = ({ open, onClose, current, loading, blocked, onGps, onPick }) => {
  const [city, setCity] = useState('')
  if (!open) return null
  const apply = (name) => { if (name.trim()) { onPick(name.trim()); setCity('') } }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="relative w-full max-w-md space-y-5 rounded-3xl border border-gray-100 bg-white p-6 text-left shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-lime-50"><MapPin className="h-4 w-4 text-lime-700" /></div>
            <h3 className="text-sm font-black uppercase tracking-wide text-gray-900">Select delivery location</h3>
          </div>
          <button onClick={onClose} className="rounded-xl p-1.5 text-gray-400 hover:bg-gray-100 hover:text-black cursor-pointer"><X className="h-4 w-4" /></button>
        </div>

        {blocked ? (
          <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-800"><AlertCircle className="h-4 w-4 text-amber-600" /> Location permission blocked</div>
            <p className="text-[11px] font-medium leading-relaxed text-amber-900">Allow Location for this site in your browser settings (the icon next to the address bar), then re-check.</p>
            <button onClick={onGps} className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 py-2.5 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Re-check permission
            </button>
          </div>
        ) : (
          <button onClick={onGps} disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs font-black uppercase tracking-wider text-gray-900 shadow-md transition active:scale-[.98] disabled:opacity-50 cursor-pointer" style={{ backgroundColor: '#A5CE00' }}>
            <Navigation className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> {loading ? 'Detecting location...' : 'Use current GPS location'}
          </button>
        )}

        <div className="flex items-center gap-2"><div className="h-px flex-1 bg-gray-100" /><span className="text-[10px] font-black uppercase text-gray-400">or enter city</span><div className="h-px flex-1 bg-gray-100" /></div>

        <div className="flex gap-2">
          <input value={city} onChange={(e) => setCity(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && apply(city)} placeholder="City or pincode..." className="flex-1 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-xs font-bold text-gray-900 outline-none focus:border-gray-400 focus:bg-white" />
          <button onClick={() => apply(city)} disabled={!city.trim()} className="rounded-2xl bg-gray-900 px-4 py-2.5 text-xs font-extrabold uppercase text-white hover:bg-black disabled:opacity-50 cursor-pointer">Apply</button>
        </div>

        <div className="space-y-2">
          <span className="block text-[10px] font-black uppercase tracking-wider text-gray-400">Popular hubs</span>
          <div className="flex flex-wrap gap-1.5">
            {POPULAR_CITIES.map((c) => {
              const on = current.toLowerCase().includes(c.toLowerCase())
              return (
                <button key={c} onClick={() => onPick(c)} className={`flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${on ? 'border-lime-300 bg-lime-50 font-extrabold text-lime-800' : 'border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100'}`}>
                  {on && <Check className="h-3 w-3" />}{c}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
export default LocationModal
