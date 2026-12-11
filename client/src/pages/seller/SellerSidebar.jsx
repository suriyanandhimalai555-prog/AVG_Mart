import React, { useState, useEffect } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { LayoutDashboard, Package, Tags, Wallet, LogOut, Store, Menu, X, UserRound, Network } from 'lucide-react'
import { toast } from 'react-hot-toast'
import Logo from '../../assets/logo.png'

const SECTIONS = [
  { title: 'Overview', items: [{ name: 'Dashboard', path: '/seller/dashboard', icon: LayoutDashboard }] },
  { title: 'Catalog', items: [
    { name: 'Categories', path: '/seller/categories', icon: Tags },
    { name: 'My Products', path: '/seller/products', icon: Package }
  ] },
  { title: 'Money', items: [{ name: 'Daily Payouts', path: '/seller/payouts', icon: Wallet }] },
  { title: 'Account', items: [
    { name: 'Referral Network', path: '/seller/referral-tree', icon: Network },
    { name: 'Profile', path: '/seller/profile', icon: UserRound }
  ] }
]

const SellerSidebar = () => {
  const [isOpen, setIsOpen] = useState(false)
  const [sellerData, setSellerData] = useState({ storeName: '', email: '' })
  const navigate = useNavigate()

  useEffect(() => {
    setSellerData({
      storeName: localStorage.getItem('userName') || 'Seller Store',
      email: localStorage.getItem('userEmail') || 'seller@avgmart.com'
    })
  }, [])

  // the profile page fires this after the store name is edited
  useEffect(() => {
    const onUpdate = (e) => {
      const name = e.detail?.storeName
      if (name) setSellerData((d) => ({ ...d, storeName: name }))
    }
    window.addEventListener('avg:seller-updated', onUpdate)
    return () => window.removeEventListener('avg:seller-updated', onUpdate)
  }, [])

  const handleLogout = () => {
    const id = toast.loading('Signing out...')
    localStorage.removeItem('token')
    localStorage.removeItem('userRole')
    localStorage.removeItem('userName')
    localStorage.removeItem('userEmail')
    setTimeout(() => {
      toast.success('Logged out successfully.', { id })
      navigate('/seller/login')
    }, 600)
  }

  return (
    <>
      <div className="sticky top-0 z-30 flex w-full items-center justify-between border-b border-primary-light bg-white px-4 py-3 shadow-sm lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <img src={Logo} alt="" className="h-8 w-8" />
          <div className="min-w-0 leading-tight">
            <p className="text-sm font-extrabold tracking-tight text-primary">AVG <span className="text-accent">MART</span> <span className="text-[10px] font-bold uppercase tracking-wider text-primary/60">Seller Panel</span></p>
            <p className="truncate text-[11px] font-semibold text-primary/70">{sellerData.storeName}</p>
          </div>
        </div>
        <button onClick={() => setIsOpen(true)} aria-label="Open menu" className="rounded-xl border border-primary-light bg-cream p-2 text-primary/80 hover:bg-primary-light cursor-pointer"><Menu className="h-5 w-5" /></button>
      </div>

      {isOpen && <div onClick={() => setIsOpen(false)} className="fixed inset-0 z-40 bg-primary/40 backdrop-blur-sm lg:hidden" />}

      <aside className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-72 max-w-[85vw] flex-col border-r border-primary-light bg-white select-none transition-transform duration-300 ease-out lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-64 lg:max-w-none lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        {/* brand: logo + AVG MART / Seller Panel / store name */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-primary-soft px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent/10 ring-1 ring-accent/30">
              <img src={Logo} alt="AVG Mart" className="h-9 w-9 object-contain" />
            </span>
            <div className="min-w-0 leading-tight">
              <p className="text-base font-extrabold tracking-tight text-primary">AVG <span className="text-accent">MART</span></p>
              <p className="mt-0.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.16em] text-primary/60">
                <Store className="h-3 w-3 shrink-0" /> Seller Panel
              </p>
              <p className="mt-1 truncate text-xs font-semibold text-primary/80" title={sellerData.storeName}>{sellerData.storeName}</p>
            </div>
          </div>
          <button onClick={() => setIsOpen(false)} aria-label="Close menu" className="rounded-lg p-1.5 text-primary/45 hover:bg-primary-soft hover:text-primary/80 lg:hidden cursor-pointer"><X className="h-4 w-4" /></button>
        </div>

        <nav className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-4 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          {SECTIONS.map((sec) => (
            <div key={sec.title} className="space-y-1">
              <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-primary/45">{sec.title}</p>
              {sec.items.map((item) => (
                <NavLink key={item.path} to={item.path} onClick={() => setIsOpen(false)}
                  className={({ isActive }) => `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition ${isActive ? 'bg-accent/15 text-primary' : 'text-primary/70 hover:bg-primary-soft hover:text-primary'}`}>
                  {({ isActive }) => (
                    <>
                      {isActive && <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-accent" />}
                      <item.icon className={`h-[18px] w-[18px] ${isActive ? 'text-accent' : 'text-primary/45 group-hover:text-primary/70'}`} />
                      <span>{item.name}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-primary-soft p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button onClick={handleLogout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold text-primary/60 transition hover:bg-red-50 hover:text-red-600 cursor-pointer"><LogOut className="h-[18px] w-[18px]" /> Log out</button>
        </div>
      </aside>
    </>
  )
}

export default SellerSidebar
