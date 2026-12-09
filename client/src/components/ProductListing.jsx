import React, { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, PackageSearch, X } from 'lucide-react'
import ProductCard from './ProductCard'
import { getPrices, inStock } from '../utils/product'
import { norm, productSub } from '../utils/catRoutes'

const BUCKETS = [
  { id: 'u100', label: 'Under ₹100', test: (n) => n < 100 },
  { id: '100-299', label: '₹100 to ₹299', test: (n) => n >= 100 && n < 300 },
  { id: '300-999', label: '₹300 to ₹999', test: (n) => n >= 300 && n < 1000 },
  { id: '1000', label: '₹1000 & above', test: (n) => n >= 1000 },
]
const EMPTY = { bucket: null, stock: false, deals: false }

const Toggle = ({ label, count, on, onClick }) => (
  <button type="button" role="switch" aria-checked={on} onClick={onClick} className="flex w-full cursor-pointer items-center justify-between py-1.5 text-xs font-semibold text-gray-800">
    <span>{label} <span className="text-gray-400">{count}</span></span>
    <span className={`relative h-5 w-9 rounded-full transition ${on ? 'bg-primary' : 'bg-gray-200'}`}>
      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} />
    </span>
  </button>
)

const Filters = ({ products, filters, setFilters }) => {
  const set = (patch) => setFilters((f) => ({ ...f, ...patch }))
  const counts = BUCKETS.map((b) => products.filter((p) => b.test(getPrices(p).price)).length)
  const max = Math.max(1, ...counts)
  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-[11px] font-bold text-gray-400">Price</p>
        {BUCKETS.map((b, i) => {
          const on = filters.bucket === b.id
          return (
            <button key={b.id} type="button" disabled={!counts[i]} onClick={() => set({ bucket: on ? null : b.id })}
              className={`grid w-full cursor-pointer grid-cols-[1fr_64px_24px] items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-semibold disabled:cursor-default disabled:opacity-40 ${on ? 'bg-primary text-white' : 'text-gray-800 hover:bg-gray-50'}`}>
              <span>{b.label}</span>
              <span className="h-1.5 rounded-full bg-gray-100"><span className="block h-full rounded-full bg-primary" style={{ width: `${(counts[i] / max) * 100}%` }} /></span>
              <span className="text-right text-[11px] text-gray-400">{counts[i]}</span>
            </button>
          )
        })}
      </div>
      <div className="border-t border-gray-100 pt-3">
        <p className="mb-1 text-[11px] font-bold text-gray-400">Availability</p>
        <Toggle label="In stock" count={products.filter(inStock).length} on={filters.stock} onClick={() => set({ stock: !filters.stock })} />
        <Toggle label="On offer" count={products.filter((p) => getPrices(p).off > 0).length} on={filters.deals} onClick={() => set({ deals: !filters.deals })} />
      </div>
    </div>
  )
}

// Filters + sort + grid + pagination for any list of products.
// layout="sidebar": filter card on the left. layout="chips": filter chips on top.
const ProductListing = ({ products, loading, layout = 'sidebar', showSub = false, initialSearch = '' }) => {
  const [search, setSearch] = useState(initialSearch)
  const [filters, setFilters] = useState(EMPTY)
  const [sortBy, setSortBy] = useState('featured')
  const [page, setPage] = useState(1)
  const [drawer, setDrawer] = useState(false)
  const size = 25

  useEffect(() => { setSearch(initialSearch) }, [initialSearch])
  useEffect(() => { setPage(1) }, [search, filters, sortBy, products.length])

  const list = useMemo(() => {
    const q = norm(search)
    const bucket = BUCKETS.find((b) => b.id === filters.bucket)
    return products
      .filter((p) => {
        const { price, off } = getPrices(p)
        if (bucket && !bucket.test(price)) return false
        if (filters.stock && !inStock(p)) return false
        if (filters.deals && !off) return false
        return !q || [p.name, p.description, p.category, productSub(p)].some((v) => norm(v || '').includes(q))
      })
      .sort((a, b) => {
        if (sortBy === 'low') return getPrices(a).price - getPrices(b).price
        if (sortBy === 'high') return getPrices(b).price - getPrices(a).price
        if (sortBy === 'discount') return getPrices(b).percent - getPrices(a).percent
        return (b.id || 0) - (a.id || 0)
      })
  }, [products, search, filters, sortBy])

  const pages = Math.max(1, Math.ceil(list.length / size))
  const current = Math.min(page, pages)
  const slice = list.slice((current - 1) * size, current * size)
  const active = (filters.bucket ? 1 : 0) + (filters.stock ? 1 : 0) + (filters.deals ? 1 : 0)
  const reset = () => { setSearch(''); setFilters(EMPTY); setSortBy('featured') }
  const goto = (n) => { setPage(n); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const chips = layout === 'chips'

  const chip = (on) => `shrink-0 cursor-pointer rounded-xl border px-3 py-2 text-xs font-bold transition ${on ? 'border-primary bg-primary text-white' : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400'}`
  const grid = `grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 ${chips ? 'lg:grid-cols-3 xl:grid-cols-4' : 'xl:grid-cols-4'}`

  return (
    <div className={chips ? '' : 'lg:grid lg:grid-cols-[250px_1fr] lg:items-start lg:gap-5'}>
      {!chips && (
        <aside className="sticky top-36 hidden rounded-3xl bg-white p-4 ring-1 ring-black/5 lg:block">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-black text-gray-900">Filters</h2>
            {active > 0 && <button onClick={reset} className="cursor-pointer text-[11px] font-bold text-primary">Clear all</button>}
          </div>
          <Filters products={products} filters={filters} setFilters={setFilters} />
        </aside>
      )}

      <div className="min-w-0 space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          <button onClick={() => setDrawer(true)} className={`${chip(false)} flex items-center gap-1.5 ${chips ? '' : 'lg:hidden'}`}>
            <SlidersHorizontal className="h-4 w-4" /> Filters {active > 0 && `(${active})`}
          </button>
          {chips && (
            <>
              <button onClick={() => setFilters((f) => ({ ...f, stock: !f.stock }))} className={chip(filters.stock)}>In stock</button>
              <button onClick={() => setFilters((f) => ({ ...f, deals: !f.deals }))} className={chip(filters.deals)}>On offer</button>
              <button onClick={() => setFilters((f) => ({ ...f, bucket: f.bucket === 'u100' ? null : 'u100' }))} className={chip(filters.bucket === 'u100')}>Under ₹100</button>
            </>
          )}
          <label className="ml-auto flex shrink-0 items-center gap-1 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-400">
            Sort by
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="cursor-pointer bg-transparent font-bold text-gray-900 outline-none">
              <option value="featured">Latest</option>
              <option value="low">Price: Low to High</option>
              <option value="high">Price: High to Low</option>
              <option value="discount">Biggest discount</option>
            </select>
          </label>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs font-semibold text-gray-500"><b className="text-gray-900">{list.length}</b> product{list.length === 1 ? '' : 's'}</p>
          <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 focus-within:border-primary sm:w-64">
            <Search className="h-4 w-4 text-gray-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search in this list" className="w-full bg-transparent text-xs font-medium outline-none" />
          </div>
        </div>

        {loading ? (
          <div className={grid}>{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-white" />)}</div>
        ) : slice.length === 0 ? (
          <div className="rounded-3xl bg-white p-12 text-center">
            <PackageSearch className="mx-auto h-10 w-10 text-gray-300" />
            <h3 className="mt-3 text-sm font-black text-gray-900">No products found</h3>
            <p className="mt-1 text-xs text-gray-500">Try a different search or remove some filters.</p>
            <button onClick={reset} className="mt-4 cursor-pointer rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-white">Reset filters</button>
          </div>
        ) : (
          <div className={grid}>{slice.map((p) => <ProductCard key={p.id} product={p} showSub={showSub} />)}</div>
        )}

        {pages > 1 && (
          <div className="flex items-center justify-between rounded-2xl bg-white px-3 py-2.5">
            <button disabled={current === 1} onClick={() => goto(current - 1)} className="flex cursor-pointer items-center gap-1 rounded-xl bg-gray-100 px-3 py-2 text-xs font-bold disabled:opacity-40"><ChevronLeft className="h-4 w-4" /> Previous</button>
            <span className="text-xs font-bold text-gray-600">Page {current} of {pages}</span>
            <button disabled={current === pages} onClick={() => goto(current + 1)} className="flex cursor-pointer items-center gap-1 rounded-xl bg-gray-100 px-3 py-2 text-xs font-bold disabled:opacity-40">Next <ChevronRight className="h-4 w-4" /></button>
          </div>
        )}
      </div>

      {drawer && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50 sm:items-center sm:justify-center" onClick={() => setDrawer(false)}>
          <div className="max-h-[85vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 sm:max-w-sm sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-black">Filters</h2>
              <button onClick={() => setDrawer(false)} aria-label="Close filters" className="cursor-pointer rounded-lg bg-gray-100 p-1.5"><X className="h-4 w-4" /></button>
            </div>
            <Filters products={products} filters={filters} setFilters={setFilters} />
            <div className="mt-5 flex gap-2">
              <button onClick={reset} className="flex-1 cursor-pointer rounded-xl bg-gray-100 py-3 text-xs font-bold">Reset</button>
              <button onClick={() => setDrawer(false)} className="flex-1 cursor-pointer rounded-xl bg-primary py-3 text-xs font-bold text-white">Show {list.length} items</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
export default ProductListing
