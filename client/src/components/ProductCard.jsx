import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2, Star } from 'lucide-react'
import { getPrices, inStock, mainImage, quickAdd, rupee } from '../utils/product'
import { productSub } from '../utils/catRoutes'

const Rating = ({ value, count }) => (
  <div className="mt-1.5 flex min-h-[16px] items-center gap-1">
    {value > 0 ? (
      <>
        <span className="flex" aria-label={`Rated ${value.toFixed(1)} out of 5`}>
          {[1, 2, 3, 4, 5].map((i) => (
            <Star key={i} className={`h-3 w-3 ${i <= Math.round(value) ? 'fill-accent text-accent' : 'fill-gray-200 text-gray-200'}`} />
          ))}
        </span>
        <span className="text-[11px] font-bold text-gray-700">{value.toFixed(1)}</span>
        {count > 0 && <span className="text-[11px] text-gray-400">({count})</span>}
      </>
    ) : (
      <span className="text-[10px] font-medium text-gray-400">No ratings yet</span>
    )}
  </div>
)

const ProductCard = ({ product, showSub = false }) => {
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  const { mrp, price, off, percent } = getPrices(product)
  const available = inStock(product)
  const rating = Number(product.average_rating ?? product.rating ?? 0)
  const reviewCount = Number(product.review_count ?? product.reviewCount ?? 0)
  const open = () => navigate(`/product/${product.id}`)

  const add = async (e) => {
    e.stopPropagation()
    setAdding(true)
    await quickAdd(product, navigate)
    setAdding(false)
  }

  return (
    <article onClick={open} className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-gray-200/70 bg-white p-2 transition duration-300 hover:-translate-y-1 hover:border-primary/20 hover:shadow-xl hover:shadow-primary/10">
      <div className="relative aspect-square overflow-hidden rounded-xl bg-cream">
        <img src={mainImage(product)} alt={product.name} loading="lazy" className={`h-full w-full object-contain p-3 mix-blend-multiply transition duration-500 group-hover:scale-105 ${available ? '' : 'opacity-40 grayscale'}`} />
        {percent > 0 && available && <span className="absolute left-0 top-2 rounded-r-full bg-primary px-2.5 py-1 text-[10px] font-extrabold text-white">{percent}% OFF</span>}
        {product.isFeatured && <span className="absolute bottom-2 left-2 rounded-md bg-white/90 px-1.5 py-0.5 text-[9px] font-extrabold text-primary ring-1 ring-accent">Bestseller</span>}
        <button type="button" disabled={!available || adding} onClick={add} aria-label={`Add ${product.name} to cart`}
          className="absolute bottom-2 right-2 flex h-8 min-w-[64px] cursor-pointer items-center justify-center rounded-lg border-[1.5px] border-primary bg-white px-3 text-xs font-black text-primary shadow-md transition hover:bg-primary hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:border-gray-200 disabled:bg-gray-100 disabled:text-gray-400">
          {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : 'ADD'}
        </button>
      </div>

      <div className="flex flex-1 flex-col px-1 pb-1 pt-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-lg bg-accent px-2.5 py-1 text-base font-semibold leading-tight">
            {rupee(price)}
          </span>
          {off > 0 && <span className="text-xs font-semibold text-gray-400 line-through">{rupee(mrp)}</span>}
        </div>

        <div className="mt-2.5 flex min-h-[16px] items-center gap-2">
          {off > 0 && <span className="shrink-0 text-[11px] font-extrabold text-green-700">{rupee(off)} OFF</span>}
          <span className="flex-1 border-t border-dashed border-gray-200" />
        </div>

        <h3 className="mt-1.5 line-clamp-2 min-h-[34px] text-[13px] font-semibold leading-[17px] text-gray-900">{product.name}</h3>
        <p className="mt-1 truncate text-[11px] font-medium capitalize text-gray-500">
          {[showSub && productSub(product), product.unit || '1 pack'].filter(Boolean).join(' · ')}
        </p>
        <Rating value={rating} count={reviewCount} />
        {!available && <p className="mt-1 text-[11px] font-bold text-rose-600">Out of stock</p>}
      </div>
    </article>
  )
}
export default ProductCard