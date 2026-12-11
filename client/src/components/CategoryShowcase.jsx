import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import useCategoryTree from '../hooks/useCategoryTree'
import { catUrl } from '../utils/catRoutes'
import { categoryStyle } from '../utils/categoryStyle'
import { sortByPopularity } from '../utils/sortCategories'

// 2 rows, columns flow sideways. The part-visible last column tells people they can swipe.
const RAIL = 'grid snap-x snap-mandatory grid-flow-col grid-rows-2 gap-x-3 gap-y-4 overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden auto-cols-[20%] sm:auto-cols-[17%] md:auto-cols-[14%] lg:auto-cols-[11.4%] xl:auto-cols-[10.4%]'

const GAP = 12 // = gap-x-3

// Reading order, like a book: the first screen shows the best sellers left to right on the top row,
// then the next best on the bottom row. Swiping right moves on to the next block of two rows.
//   perRow = how many tiles fit across the screen
const place = (i, perRow) => {
  const size = perRow * 2
  const page = Math.floor(i / size)
  const j = i % size
  return { gridRow: j < perRow ? 1 : 2, gridColumn: page * perRow + (j % perRow) + 1 }
}

const Tile = ({ category, index, onClick, style }) => {
  const [broken, setBroken] = useState(false)
  const { Icon, tile, icon } = categoryStyle(category.name, index)
  return (
    <button onClick={onClick} style={style} className="group min-w-0 cursor-pointer snap-start self-start text-center">
      <span className={`flex aspect-square items-center justify-center overflow-hidden rounded-2xl md:rounded-xl ${tile}`}>
        {category.image_url && !broken
          ? <img src={category.image_url} alt="" loading="lazy" onError={() => setBroken(true)} className="h-full w-full object-cover mix-blend-multiply transition duration-300 group-hover:scale-110" />
          : <Icon strokeWidth={1.5} className={`h-1/2 w-1/2 transition duration-300 group-hover:scale-110 ${icon}`} />}
      </span>
      <span className="mt-2 line-clamp-2 text-[11px] font-semibold capitalize leading-tight text-gray-900 md:text-sm">{category.name}</span>
    </button>
  )
}

const CategoryShowcase = () => {
  const navigate = useNavigate()
  const { tree: rawTree, loading } = useCategoryTree()
  const tree = useMemo(() => sortByPopularity(rawTree), [rawTree]) // most bought first
  const ref = useRef(null)
  const [edge, setEdge] = useState({ left: false, right: false })
  const [perRow, setPerRow] = useState(5)

  // how many tiles fit in one row at this screen size (the next column stays half visible as a swipe hint)
  const measure = () => {
    const el = ref.current
    const first = el?.firstElementChild
    if (!el || !first) return
    const w = first.getBoundingClientRect().width
    if (w > 0) setPerRow(Math.max(1, Math.floor((el.clientWidth + GAP) / (w + GAP))))
  }

  const update = () => {
    const el = ref.current
    if (el) setEdge({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 })
  }
  useLayoutEffect(() => {
    const onResize = () => { measure(); update() }
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [tree, loading])

  const scroll = (dir) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' })
  const arrow = 'absolute top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white shadow-lg ring-1 ring-black/10 hover:bg-primary hover:text-white md:flex'

  if (!loading && tree.length === 0) return null

  return (
    <section className="mx-auto max-w-7xl px-4 py-5 md:px-8">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-black font-semibold text-gray-900 md:text-2xl">Shop by Category</h2>
        <button onClick={() => navigate('/allproducts')} className="inline-flex cursor-pointer items-center text-xs font-bold text-primary md:text-sm">See All <ChevronRight className="h-4 w-4" /></button>
      </div>
      <div className="relative">
        {edge.left && <button onClick={() => scroll(-1)} aria-label="Previous categories" className={`${arrow} -left-4`}><ChevronLeft className="h-5 w-5" /></button>}
        <div ref={ref} onScroll={update} className={RAIL}>
          {loading
            ? Array.from({ length: 20 }).map((_, i) => <div key={i} className="aspect-square animate-pulse rounded-2xl bg-gray-200" />)
            : tree.map((c, i) => <Tile key={c.id} category={c} index={i} style={place(i, perRow)} onClick={() => navigate(catUrl(c))} />)}
        </div>
        {edge.right && <button onClick={() => scroll(1)} aria-label="More categories" className={`${arrow} -right-4`}><ChevronRight className="h-5 w-5" /></button>}
      </div>
    </section>
  )
}
export default CategoryShowcase
