import React from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import ProductListing from '../components/ProductListing'
import useProducts from '../hooks/useProducts'
import { norm } from '../utils/catRoutes'

const AllProducts = () => {
  const [params, setParams] = useSearchParams()
  const { products, loading } = useProducts()
  const search = params.get('search') || ''
  const category = params.get('category') || ''
  const categories = [...new Set(products.map((p) => p.category).filter(Boolean))]
  const shown = category && norm(category) !== 'all' ? products.filter((p) => norm(p.category) === norm(category)) : products

  const pick = (c) => {
    const next = new URLSearchParams(params)
    if (c) next.set('category', c); else next.delete('category')
    setParams(next)
  }
  const pill = (on) => `shrink-0 cursor-pointer rounded-full px-4 py-2 text-xs font-bold capitalize ${on ? 'bg-primary text-white' : 'bg-white text-gray-700 ring-1 ring-black/5 hover:ring-primary'}`

  return (
    <div className="min-h-screen bg-cream md:pb-0">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-5 md:px-8">
        <nav className="text-xs font-semibold text-gray-500"><Link to="/" className="hover:text-primary">Home</Link> / <span className="text-primary">Shop</span></nav>
        <h1 className="mt-1 text-3xl font-black font-semibold tracking-tight text-gray-900 md:text-5xl">{search ? `Results for “${search}”` : 'All Products'}</h1>
        <div className="my-4 flex gap-2 overflow-x-auto p-0.5 [scrollbar-width:none]">
          <button onClick={() => pick('')} className={pill(!category)}>All</button>
          {categories.map((c) => <button key={c} onClick={() => pick(c)} className={pill(norm(c) === norm(category))}>{c}</button>)}
        </div>
        <ProductListing key={category} products={shown} loading={loading} initialSearch={search} />
      </main>
      <Footer />
    </div>
  )
}
export default AllProducts
