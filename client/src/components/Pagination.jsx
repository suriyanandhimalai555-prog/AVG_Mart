import React, { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'

// Client-side pagination.
//   const pg = usePagination(rows, { size: 10, resetOn: [search, status] })
//   pg.items  -> rows for the current page
//   <Pagination pg={pg} />
export const usePagination = (rows, { size = 10, resetOn = [] } = {}) => {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(size)
  const total = rows.length
  const pages = Math.max(1, Math.ceil(total / pageSize))

  // go back to page 1 when a filter / search changes
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setPage(1) }, [...resetOn, pageSize])
  // never sit past the last page (e.g. after a delete)
  useEffect(() => { if (page > pages) setPage(pages) }, [page, pages])

  const items = useMemo(() => rows.slice((page - 1) * pageSize, page * pageSize), [rows, page, pageSize])
  return { items, page, setPage, pageSize, setPageSize, total, pages, from: total ? (page - 1) * pageSize + 1 : 0, to: Math.min(page * pageSize, total) }
}

const pageList = (page, pages) => {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1)
  const set = new Set([1, 2, pages - 1, pages, page - 1, page, page + 1])
  const list = [...set].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b)
  const out = []
  list.forEach((n, i) => {
    if (i && n - list[i - 1] > 1) out.push('…' + n)
    out.push(n)
  })
  return out
}

const Pagination = ({ pg, sizes = [10, 20, 50], label = 'items' }) => {
  if (!pg || pg.total === 0) return null
  const btn = 'inline-flex h-9 min-w-[2.25rem] items-center justify-center rounded-lg border px-2 text-xs font-bold transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40'
  return (
    <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:flex-row">
      <div className="flex items-center gap-3 text-xs text-slate-500">
        <span>Showing <b className="text-slate-800">{pg.from}–{pg.to}</b> of <b className="text-slate-800">{pg.total}</b> {label}</span>
        <label className="flex items-center gap-1.5">
          <span className="hidden sm:inline">Per page</span>
          <select value={pg.pageSize} onChange={(e) => pg.setPageSize(Number(e.target.value))} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 focus:border-lime-500 focus:outline-none cursor-pointer">
            {sizes.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
      </div>
      {pg.pages > 1 && (
        <nav className="flex items-center gap-1" aria-label="Pagination">
          <button className={`${btn} border-slate-200 bg-white text-slate-600 hover:bg-slate-50`} disabled={pg.page === 1} onClick={() => pg.setPage(1)} aria-label="First page"><ChevronsLeft className="h-4 w-4" /></button>
          <button className={`${btn} border-slate-200 bg-white text-slate-600 hover:bg-slate-50`} disabled={pg.page === 1} onClick={() => pg.setPage(pg.page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
          {pageList(pg.page, pg.pages).map((n) =>
            typeof n === 'string'
              ? <span key={n} className="px-1 text-slate-400">…</span>
              : <button key={n} onClick={() => pg.setPage(n)} aria-current={n === pg.page ? 'page' : undefined} className={`${btn} ${n === pg.page ? 'border-lime-400 bg-lime-400 text-slate-900' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>{n}</button>
          )}
          <button className={`${btn} border-slate-200 bg-white text-slate-600 hover:bg-slate-50`} disabled={pg.page === pg.pages} onClick={() => pg.setPage(pg.page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
          <button className={`${btn} border-slate-200 bg-white text-slate-600 hover:bg-slate-50`} disabled={pg.page === pg.pages} onClick={() => pg.setPage(pg.pages)} aria-label="Last page"><ChevronsRight className="h-4 w-4" /></button>
        </nav>
      )}
    </div>
  )
}

export default Pagination
