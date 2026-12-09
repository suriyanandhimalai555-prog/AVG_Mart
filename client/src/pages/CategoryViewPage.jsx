import React from 'react'
import { Link, useParams } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import CatImage from '../components/CatImage'
import ProductListing from '../components/ProductListing'
import useProducts from '../hooks/useProducts'
import useCategoryTree from '../hooks/useCategoryTree'
import { catUrl, findMain, findSub, inMain, inSub, norm } from '../utils/catRoutes'

const RailItem = ({ to, active, image, name }) => (
  <Link to={to} className={`flex shrink-0 flex-col items-center gap-1 border-b-4 px-1.5 py-2 text-center md:flex-row md:gap-3 md:border-b-0 md:border-l-4 md:px-3 md:text-left ${active ? 'border-primary bg-cream text-primary' : 'border-transparent text-gray-600 hover:bg-gray-50'}`}>
    <CatImage src={image} name={name} rounded="rounded-xl" className="h-12 w-12 shrink-0 bg-cream" />
    <span className="line-clamp-2 w-16 text-[10px] font-bold capitalize leading-tight md:w-auto md:text-sm">{name}</span>
  </Link>
)

const CategoryViewPage = () => {
  const { categoryName, subName } = useParams()
  const { products, loading } = useProducts()
  const { tree, loading: treeLoading } = useCategoryTree()

  const main = findMain(tree, categoryName)
  const sub = subName ? findSub(main, subName) : null
  const inCategory = products.filter((p) => (main ? inMain(p, main) : norm(p.category) === norm(categoryName)))
  const shown = !subName ? inCategory : inCategory.filter((p) => inSub(p, sub || { name: subName }))
  const title = sub?.name || subName?.replace(/-/g, ' ') || main?.name || categoryName.replace(/-/g, ' ')
  const subs = main?.subCategories || []

  return (
    <div className="min-h-screen bg-cream pb-20 md:pb-0">
      <Navbar />
      <main className="mx-auto max-w-7xl px-3 py-4 md:px-8">
        <nav className="mb-3 text-xs font-semibold capitalize text-gray-500">
          <Link to="/" className="hover:text-primary">Home</Link> / <Link to={catUrl(main || categoryName)} className="hover:text-primary">{main?.name || categoryName.replace(/-/g, ' ')}</Link>
          {subName && <> / <span className="text-primary">{title}</span></>}
        </nav>

        <div className={subs.length ? 'md:grid md:grid-cols-[230px_1fr] md:items-start md:gap-5' : ''}>
          {subs.length > 0 && (
            <aside className="mb-3 flex overflow-x-auto rounded-2xl bg-white ring-1 ring-black/5 [scrollbar-width:none] md:sticky md:top-36 md:mb-0 md:max-h-[calc(100vh-10rem)] md:flex-col md:overflow-y-auto md:py-2">
              <RailItem to={catUrl(main)} active={!subName} image={main.image_url} name="All" />
              {subs.map((s) => <RailItem key={s.id} to={catUrl(main, s)} active={sub?.id === s.id} image={s.image_url} name={s.name} />)}
            </aside>
          )}
          <section className="min-w-0">
            <h1 className="mb-3 text-2xl font-black capitalize tracking-tight text-gray-900 md:text-3xl">{title}</h1>
            <ProductListing key={`${categoryName}/${subName || ''}`} layout={subs.length ? 'chips' : 'sidebar'} products={shown} loading={loading || treeLoading} />
          </section>
        </div>
      </main>
      <Footer />
    </div>
  )
}
export default CategoryViewPage
