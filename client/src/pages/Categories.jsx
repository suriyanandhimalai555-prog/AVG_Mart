import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, X, LayoutGrid, ChevronRight } from 'lucide-react'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import useCategoryTree from '../hooks/useCategoryTree'
import { catUrl } from '../utils/catRoutes'
import { categoryStyle } from '../utils/categoryStyle'
import { sortByPopularity } from '../utils/sortCategories'

// One category tile: photo if the category has one, otherwise its coloured icon
const Tile = ({ category, index, onClick }) => {
  const [broken, setBroken] = useState(false)
  const { Icon, tile, icon } = categoryStyle(category.name, index)
  return (
    <button onClick={onClick} className="group min-w-0 cursor-pointer text-center">
      <span className={`flex aspect-square items-center justify-center overflow-hidden rounded-2xl ring-1 ring-black/5 transition group-active:scale-95 md:rounded-3xl md:group-hover:-translate-y-0.5 md:group-hover:shadow-md ${tile}`}>
        {category.image_url && !broken ? (
          <img src={category.image_url} alt="" loading="lazy" onError={() => setBroken(true)} className="h-full w-full object-cover mix-blend-multiply transition duration-300 group-hover:scale-110" />
        ) : (
          <Icon strokeWidth={1.5} className={`h-1/2 w-1/2 transition duration-300 group-hover:scale-110 ${icon}`} />
        )}
      </span>
      <span className="mt-2 line-clamp-2 break-words text-[11px] font-semibold capitalize leading-tight text-gray-900 md:text-sm">{category.name}</span>
    </button>
  )
}

const Categories = () => {
  const navigate = useNavigate()
  const { tree: rawTree, loading } = useCategoryTree()
  const tree = useMemo(() => sortByPopularity(rawTree), [rawTree]) // most bought first
  const [q, setQ] = useState('')

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? tree.filter((c) => String(c.name || '').toLowerCase().includes(s)) : tree
  }, [tree, q])

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      {/* bottom padding keeps the last row clear of the mobile bottom bar */}
      <main className="mx-auto max-w-7xl px-4 pb-28 pt-5 md:px-8 md:pb-12 md:pt-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-black text-gray-900 md:text-3xl">All Categories</h1>
            {!loading && <p className="mt-0.5 text-xs font-medium text-gray-500 md:text-sm">{tree.length} categories, best sellers first</p>}
          </div>
          <button onClick={() => navigate('/allproducts')} className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-primary/20 bg-primary-soft px-3.5 py-2 text-xs font-bold text-primary hover:bg-primary hover:text-white md:text-sm">
            <LayoutGrid className="h-4 w-4" /> All products <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="relative mb-5 md:max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search categories"
            className="w-full rounded-2xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-10 text-sm font-medium text-gray-900 placeholder:text-gray-400 focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent/30"
          />
          {q && (
            <button onClick={() => setQ('')} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-gray-400 hover:bg-gray-200">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 md:grid-cols-6 md:gap-x-5 lg:grid-cols-8">
            {Array.from({ length: 18 }).map((_, i) => (
              <div key={i}>
                <div className="aspect-square animate-pulse rounded-2xl bg-gray-200" />
                <div className="mx-auto mt-2 h-2.5 w-3/4 animate-pulse rounded-full bg-gray-200" />
              </div>
            ))}
          </div>
        ) : list.length === 0 ? (
          <div className="rounded-3xl border-2 border-dashed border-gray-200 px-6 py-14 text-center">
            <p className="text-base font-extrabold text-gray-900">No category found</p>
            <p className="mt-1 text-sm text-gray-500">Try a different word, or browse all products.</p>
            <button onClick={() => navigate('/allproducts')} className="mt-4 cursor-pointer rounded-full bg-primary px-5 py-2.5 text-xs font-bold text-white hover:opacity-90">Browse all products</button>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 md:grid-cols-6 md:gap-x-5 md:gap-y-7 lg:grid-cols-8">
            {list.map((c, i) => <Tile key={c.id || c.name} category={c} index={i} onClick={() => navigate(catUrl(c))} />)}
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
export default Categories
