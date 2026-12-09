import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import ProductCard from './ProductCard'
import useProducts from '../hooks/useProducts'
import { catUrl } from '../utils/catRoutes'

const FIRST = 3 // category rows shown first
const STEP = 2  // rows added each time you scroll down

const Rail = ({ name, items }) => {
  const navigate = useNavigate()
  const ref = useRef(null)
  const scroll = (dir) => ref.current?.scrollBy({ left: dir * 600, behavior: 'smooth' })
  const arrow = 'absolute top-[38%] z-10 hidden h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white text-primary opacity-0 shadow-lg ring-1 ring-black/5 transition hover:bg-primary hover:text-white group-hover/rail:opacity-100 md:flex'

  return (
    <div className="animate-[railIn_.4s_ease-out]">
      <style>{`@keyframes railIn { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }`}</style>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-black font-semibold capitalize text-gray-900 md:text-2xl">{name}</h2>
        <button onClick={() => navigate(catUrl(name))} className="inline-flex cursor-pointer items-center text-xs font-bold text-primary md:text-sm">See All <ChevronRight className="h-4 w-4" /></button>
      </div>
      <div className="group/rail relative">
        <button onClick={() => scroll(-1)} aria-label="Scroll left" className={`${arrow} -left-4`}><ChevronLeft className="h-5 w-5" /></button>
        <div ref={ref} className="flex gap-3 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {items.slice(0, 14).map((p) => <div key={p.id} className="w-[160px] shrink-0 md:w-[200px]"><ProductCard product={p} /></div>)}
        </div>
        <button onClick={() => scroll(1)} aria-label="Scroll right" className={`${arrow} -right-4`}><ChevronRight className="h-5 w-5" /></button>
      </div>
    </div>
  )
}

const RailSkeleton = () => (
  <div>
    <div className="mb-3 h-6 w-40 animate-pulse rounded-lg bg-white" />
    <div className="flex gap-3 overflow-hidden">{[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="h-72 w-[160px] shrink-0 animate-pulse rounded-2xl bg-white md:w-[200px]" />)}</div>
  </div>
)

const ShowcaseProduct = () => {
  const { products, loading } = useProducts()
  const [count, setCount] = useState(FIRST)
  const end = useRef(null)

  const groups = useMemo(() => {
    const map = {}
    products.forEach((p) => { (map[p.category || 'General'] ||= []).push(p) })
    return Object.entries(map)
  }, [products])

  const hasMore = count < groups.length

  // when the bottom marker comes near the screen, show the next category rows
  useEffect(() => {
    const node = end.current
    if (loading || !hasMore || !node) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setCount((c) => c + STEP)
    }, { rootMargin: '500px 0px' })
    observer.observe(node)
    return () => observer.disconnect()
  }, [loading, hasMore, count])

  return (
    <section className="mx-auto max-w-7xl space-y-8 px-4 py-6 md:px-8">
      {loading
        ? <div className="flex gap-3 overflow-hidden">{[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="h-72 w-48 shrink-0 animate-pulse rounded-2xl bg-white" />)}</div>
        : groups.slice(0, count).map(([name, items]) => <Rail key={name} name={name} items={items} />)}

      {!loading && hasMore && (
        <>
          <RailSkeleton />
          <div ref={end} className="h-4" aria-hidden="true" />
        </>
      )}
    </section>
  )
}
export default ShowcaseProduct