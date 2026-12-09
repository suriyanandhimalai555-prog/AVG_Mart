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
      <div className="sticky top-0 z-30 flex w-full items-center justify-between border-b border-slate-200 bg-white px-4 py-3 shadow-sm lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <img src={Logo} alt="" className="h-8 w-8" />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-extrabold text-slate-900">{sellerData.storeName}</p>
            <p className="truncate text-[10px] text-slate-500">Seller Panel</p>
          </div>
        </div>
        <button onClick={() => setIsOpen(true)} aria-label="Open menu" className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-700 hover:bg-slate-100 cursor-pointer"><Menu className="h-5 w-5" /></button>
      </div>

      {isOpen && <div onClick={() => setIsOpen(false)} className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden" />}

      <aside className={`fixed inset-y-0 left-0 z-50 flex h-screen w-72 flex-col border-r border-slate-200 bg-white select-none transition-transform duration-300 ease-out lg:sticky lg:top-0 lg:z-auto lg:w-64 lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-lime-50 ring-1 ring-lime-200"><img src={Logo} alt="AVG Mart" className="h-8 w-8 object-contain" /></span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-extrabold text-slate-900" title={sellerData.storeName}>{sellerData.storeName}</p>
              {/* <p className="truncate text-[14px] text-slate-500">Seller Panel</p> */}
            </div>
          </div>
          <button onClick={() => setIsOpen(false)} aria-label="Close menu" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden cursor-pointer"><X className="h-4 w-4" /></button>
        </div>

        <div className="mx-3 flex items-center gap-2 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-lime-800 border-b border-slate-100"><Store className="h-3.5 w-3.5" /> Seller panel</div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          {SECTIONS.map((sec) => (
            <div key={sec.title} className="space-y-1">
              <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">{sec.title}</p>
              {sec.items.map((item) => (
                <NavLink key={item.path} to={item.path} onClick={() => setIsOpen(false)}
                  className={({ isActive }) => `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition ${isActive ? 'bg-lime-100 text-lime-900' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}>
                  {({ isActive }) => (
                    <>
                      {isActive && <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-lime-500" />}
                      <item.icon className={`h-[18px] w-[18px] ${isActive ? 'text-lime-700' : 'text-slate-400 group-hover:text-slate-600'}`} />
                      <span>{item.name}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-100 p-3">
          <button onClick={handleLogout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold text-slate-500 transition hover:bg-red-50 hover:text-red-600 cursor-pointer"><LogOut className="h-[18px] w-[18px]" /> Log out</button>
        </div>
      </aside>
    </>
  )
}

export default SellerSidebar
