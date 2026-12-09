import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Swiper, SwiperSlide } from 'swiper/react'
import { Autoplay, Pagination } from 'swiper/modules'
import 'swiper/css'
import 'swiper/css/pagination'
import { BASE } from '../utils/product'

const HeroBanner = () => {
  const [banners, setBanners] = useState([])
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    fetch(`${BASE}/api/banners`)
      .then((r) => r.json())
      .then((d) => { if (d.success && Array.isArray(d.banners)) setBanners(d.banners) })
      .catch((err) => console.error('Failed to load hero banners:', err))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="mx-auto max-w-7xl px-4 pt-4 md:px-8"><div className="aspect-[16/7] animate-pulse rounded-3xl bg-gray-200 md:aspect-[21/7]" /></div>
  if (!banners.length) return null

  return (
    <section className="mx-auto max-w-7xl px-4 pt-4 md:px-8">
      <Swiper
        modules={[Autoplay, Pagination]}
        spaceBetween={12}
        slidesPerView={1.06}
        breakpoints={{ 768: { slidesPerView: 2, spaceBetween: 16 } }}
        loop={banners.length > 2}
        autoplay={{ delay: 4000, disableOnInteraction: false, pauseOnMouseEnter: true }}
        pagination={{ clickable: true }}
        style={{ '--swiper-pagination-color': '#123815', paddingBottom: 28 }}
      >
        {banners.map((b) => (
          <SwiperSlide key={b.id}>
            <button onClick={() => navigate(b.product_id ? `/product/${b.product_id}` : '/allproducts')} className="block aspect-[16/8] w-full cursor-pointer overflow-hidden rounded-2xl bg-gray-100 md:aspect-[21/9] md:rounded-3xl">
              <img src={b.image_url} alt={b.title || 'Offer banner'} className="h-full w-full object-cover" />
            </button>
          </SwiperSlide>
        ))}
      </Swiper>
    </section>
  )
}
export default HeroBanner
