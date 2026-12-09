import React, { useState, useEffect, useMemo } from 'react'
import { Layers, Search, Package, Info, CornerDownRight } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { splitAttributes } from '../../utils/variants'
import Pagination, { usePagination } from '../../components/Pagination'

const API_CAT_URL = `${import.meta.env.VITE_APP_BASE_URL}/api/categories`

const Chip = ({ tone = 'gray', children }) => {
  const tones = { gray: 'bg-slate-100 text-slate-700 ring-slate-200', lime: 'bg-lime-50 text-lime-800 ring-lime-200', blue: 'bg-sky-50 text-sky-800 ring-sky-200', amber: 'bg-amber-50 text-amber-800 ring-amber-200' }
  return <span className={`inline-flex rounded-lg px-2 py-0.5 text-[11px] font-semibold ring-1 ${tones[tone]}`}>{children}</span>
}
const Group = ({ label, items, tone }) => items.length === 0 ? null : (
  <div className="flex flex-wrap items-center gap-1.5">
    <span className="w-14 shrink-0 text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</span>
    {items.map((x) => <Chip key={x} tone={tone}>{x}</Chip>)}
  </div>
)

// Categories are managed by the admin. Sellers browse them to see what each category asks for.
const SellerCategory = () => {
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(API_CAT_URL)
        if (!res.ok) throw new Error('Could not load categories.')
        const data = await res.json()
        setCategories(Array.isArray(data) ? data : data.categories || [])
      } catch (err) {
        toast.error(err.message || 'Network error while loading categories.')
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  const isMain = (c) => c.parent_id === null || c.parent_id === undefined
  const subsOf = useMemo(() => {
    const m = {}
    categories.filter((c) => !isMain(c)).forEach((c) => { (m[String(c.parent_id)] ||= []).push(c) })
    return m
  }, [categories])
  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return categories.filter(isMain).filter((c) => !q || c.name.toLowerCase().includes(q) || (subsOf[String(c.id)] || []).some((x) => x.name.toLowerCase().includes(q)))
  }, [categories, subsOf, query])
  const pg = usePagination(list, { size: 12, resetOn: [query] })

  return (
    <div className="space-y-6 text-slate-800">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-lime-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-300">Catalog</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Product categories</h1>
            <p className="mt-2 text-sm text-slate-300">Pick a category (and a sub category if it has one) when you add a product. Here is what each one asks for.</p>
          </div>
          <div className="rounded-2xl bg-white/10 px-5 py-3 ring-1 ring-white/10"><p className="text-2xl font-extrabold leading-none text-lime-300">{categories.filter(isMain).length}</p><p className="mt-1.5 text-xs text-slate-300">Categories</p></div>
        </div>
      </section>

      <div className="flex items-start gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-800"><Info className="mt-0.5 h-4 w-4 shrink-0" /><span>Categories are managed by the AVG Mart admin. Need one that is not listed? Contact the admin and it will appear here.</span></div>

      <div className="relative rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <Search className="absolute left-7 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search category or sub category..." className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm placeholder:text-slate-400 focus:border-lime-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-lime-200" />
      </div>

      {loading ? (
        <div className="animate-pulse rounded-2xl border border-slate-200 bg-white py-24 text-center text-sm font-semibold text-lime-700">Loading categories...</div>
      ) : list.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border-2 border-dashed border-slate-300 bg-white p-14 text-center"><Layers className="mb-3 h-10 w-10 text-slate-300" /><p className="text-lg font-extrabold text-slate-900">{categories.filter(isMain).length === 0 ? 'No categories yet' : 'No category matches your search'}</p></div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {pg.items.map((c) => {
              const g = splitAttributes(c.attributes || [])
              const none = g.colors.length + g.sizes.length + g.packs.length + g.specs.length === 0
              const n = Number(c.product_count ?? 0)
              return (
                <div key={c.id || c.name} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-lime-400 hover:shadow-md">
                  <div className="flex items-center gap-3">
                    <img src={c.image_url || c.imageUrl} alt={c.name} className="h-12 w-12 shrink-0 rounded-xl border border-slate-200 bg-slate-50 object-cover" />
                    <div className="min-w-0"><h3 className="truncate text-sm font-bold capitalize text-slate-900">{c.name}</h3><p className="flex items-center gap-1 text-[11px] text-slate-500"><Package className="h-3 w-3" /> {n} product{n === 1 ? '' : 's'}</p></div>
                  </div>
                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    <Group label="Colours" items={g.colors} tone="lime" />
                    <Group label="Sizes" items={g.sizes} tone="blue" />
                    <Group label="Packs" items={g.packs} tone="amber" />
                    <Group label="Details" items={g.specs} tone="gray" />
                    {none && <p className="text-[11px] italic text-slate-400">No extra details needed for this category.</p>}
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                    {(subsOf[String(c.id)] || []).length === 0 ? (
                      <p className="text-center text-[11px] text-slate-400">No sub categories - add products straight to <b className="capitalize text-slate-600">{c.name}</b>.</p>
                    ) : (
                      <>
                        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Sub categories</p>
                        <div className="flex flex-wrap gap-1.5">
                          {subsOf[String(c.id)].map((sc) => (
                            <span key={sc.id} className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[11px] font-semibold capitalize text-slate-700 ring-1 ring-slate-200"><CornerDownRight className="h-3 w-3 text-slate-300" />{sc.name}</span>
                          ))}
                        </div>
                        <p className="mt-1.5 text-[10px] text-slate-400">Sub category is optional when you add a product.</p>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
          <Pagination pg={pg} sizes={[12, 24, 48]} label="categories" />
        </>
      )}
    </div>
  )
}
export default SellerCategory
