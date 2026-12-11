import React, { useState, useEffect } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, PlusCircle, ShoppingBag, LogOut, ShieldAlert, Menu, X, ShieldCheck,
  CassetteTape, Boxes, Users, Megaphone, CreditCard, Undo2, Truck, Image as ImageIcon, Tags, UserCog
} from 'lucide-react'
import { toast } from 'react-hot-toast'
import Logo from '../../assets/logo.png'

const icon = (I) => <I className="h-[18px] w-[18px]" />

const SECTIONS = [
  {
    title: 'Overview',
    items: [{ name: 'Dashboard', path: '/admin/dashboard', icon: icon(LayoutDashboard) }]
  },
  {
    title: 'Catalog',
    items: [
      { name: 'Categories', path: '/admin/categories', icon: icon(Tags) },
      { name: 'Products', path: '/admin/products', icon: icon(PlusCircle) },
      // { name: 'Stock Requests', path: '/admin/stock-request', icon: icon(Boxes) }
    ]
  },
  {
    title: 'Orders & Shipping',
    items: [
      { name: 'Customer Orders', path: '/admin/orders', icon: icon(ShoppingBag) },
      { name: 'Shipping Checker', path: '/admin/shipping-checker', icon: icon(Truck) },
      { name: 'Returns & Refunds', path: '/admin/returns', icon: icon(Undo2) }
    ]
  },
  {
    title: 'People & Money',
    items: [
      // { name: 'Branch Admins', path: '/admin/create-branch-admin', icon: icon(ShieldCheck) },
      { name: 'Sellers', path: '/admin/sellers-list', icon: icon(Users) },
      { name: 'Seller Payout', path: '/admin/seller-payout', icon: icon(CreditCard) },
      { name: 'Profile Requests', path: '/admin/profile-requests', icon: icon(UserCog) },
      // { name: 'Marketing', path: '/admin/marketers-list', icon: icon(Megaphone) }
    ]
  },
  {
    title: 'Store',
    items: [
      { name: 'App Banner', path: '/admin/app-banner', icon: icon(ImageIcon) },
      { name: 'App Settings', path: '/admin/app-settings', icon: icon(ShieldAlert) }
    ]
  }
]

const Sidebar = () => {
  const [isOpen, setIsOpen] = useState(false)
  const navigate = useNavigate()
  const [pendingRequests, setPendingRequests] = useState(0)

  // little badge on "Profile Requests" showing how many are waiting
  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const res = await fetch(`${import.meta.env.VITE_APP_BASE_URL}/api/seller/profile-requests/pending-count`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
        })
        const data = await res.json()
        if (alive && res.ok) setPendingRequests(data.count || 0)
      } catch { /* badge is optional */ }
    }
    load()
    const timer = setInterval(load, 60000)
    window.addEventListener('avg:profile-requests-changed', load)
    return () => { alive = false; clearInterval(timer); window.removeEventListener('avg:profile-requests-changed', load) }
  }, [])

  const handleLogout = () => {
    const id = toast.loading('Signing out...')
    localStorage.removeItem('token')
    setTimeout(() => {
      toast.success('Logged out successfully.', { id })
      navigate('/')
    }, 600)
  }

  return (
    <>
      {/* mobile top bar */}
      <div className="sticky top-0 z-30 flex w-full items-center justify-between border-b border-primary-light bg-white px-4 py-3 shadow-sm lg:hidden">
        <div className="flex items-center gap-2.5">
          <img src={Logo} alt="" className="h-8 w-8" />
          <span className="text-sm font-extrabold tracking-tight text-primary">AVG Mart <span className="text-accent">Admin</span></span>
        </div>
        <button onClick={() => setIsOpen(true)} className="rounded-xl border border-primary-light bg-cream p-2 text-primary/80 hover:bg-primary-light cursor-pointer" aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {isOpen && <div onClick={() => setIsOpen(false)} className="fixed inset-0 z-40 bg-primary/40 backdrop-blur-sm lg:hidden" />}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-72 max-w-[85vw] flex-col border-r border-primary-light bg-white select-none transition-transform duration-300 ease-out lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-64 lg:max-w-none lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        {/* brand */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-primary-soft px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/10 ring-1 ring-accent/30">
              <img src={Logo} alt="AVG Mart" className="h-8 w-8" />
            </span>
            <div className="leading-tight">
              <p className="text-base font-extrabold tracking-tight text-primary">AVG <span className="text-accent">MART</span></p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary/45">Super Admin</p>
            </div>
          </div>
          <button onClick={() => setIsOpen(false)} className="rounded-lg p-1.5 text-primary/45 hover:bg-primary-light hover:text-primary/80 lg:hidden cursor-pointer" aria-label="Close menu">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* links */}
        <nav className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-4 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          {SECTIONS.map((sec) => (
            <div key={sec.title} className="space-y-1">
              <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-primary/45">{sec.title}</p>
              {sec.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsOpen(false)}
                  className={({ isActive }) =>
                    `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition ${
                      isActive
                        ? 'bg-accent/20 text-primary'
                        : 'text-primary/70 hover:bg-primary-light hover:text-primary'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-accent" />}
                      <span className={isActive ? 'text-accent' : 'text-primary/45 group-hover:text-primary/70'}>{item.icon}</span>
                      <span>{item.name}</span>
                      {item.path === '/admin/profile-requests' && pendingRequests > 0 && (
                        <span className="ml-auto rounded-full bg-accent px-2 py-0.5 text-[10px] font-extrabold text-primary">{pendingRequests > 99 ? '99+' : pendingRequests}</span>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-primary-soft p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button onClick={handleLogout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold text-primary/60 transition hover:bg-red-50 hover:text-red-600 cursor-pointer">
            <LogOut className="h-[18px] w-[18px]" /> Log out
          </button>
        </div>
      </aside>
    </>
  )
}

export default Sidebar
