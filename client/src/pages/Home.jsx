import React from 'react'
import Navbar from '../components/Navbar'
import HeroBanner from '../components/HeroBanner'
import CategoryShowcase from '../components/CategoryShowcase'
import ShowcaseProduct from '../components/ShowcaseProduct'
import Footer from '../components/Footer'

const Home = () => (
  <div className="min-h-screen bg-cream pb- md:pb-0">
    <Navbar />
    <HeroBanner />
    <CategoryShowcase />
    <ShowcaseProduct />
    <Footer />
  </div>
)
export default Home
