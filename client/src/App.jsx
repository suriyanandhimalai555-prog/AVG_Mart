import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import ScrollToTop from './components/ScrollToTop'

import Home from './pages/Home'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Cart from './pages/Cart'
import ProductDetailView from './pages/ProductDetailView'
import AllProducts from './pages/AllProducts'

// DYNAMIC GENERIC HANDLER REPLACEMENT
import CategoryViewPage from './pages/CategoryViewPage'

import About from './pages/About'
import MyOrders from './pages/MyOrders'
import OrderStatusDetail from './pages/OrderStatusDetail'
import Profile from './pages/Profile'

// Admin Panel Imports
import Sidebar from './pages/admin/Sidebar'
import Dashboard from './pages/admin/Dashboard'
import AddProducts from './pages/admin/AddProducts'
import CustomerOrders from './pages/admin/CustomerOrders'
import AddCategory from './pages/admin/AddCategory'
import RequestStockBranch from './pages/admin/RequestStockBranch'
import SellerList from './pages/admin/SellerList'
import MarketersList from './pages/admin/MarketersList'
import AppSettings from './pages/admin/AppSetting'
import AppBanner from './pages/admin/AppBanner'
import SellerPayout from './pages/admin/SellerPayout'
import AdminReturns from './pages/admin/AdminReturns'
import ProfileRequests from './pages/admin/ProfileRequests'

// Route Protection Guards
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoutes'
import Checkout from './pages/Checkout'

// Branch Admin Imports
import BranchSidebar from './pages/branchAdmin/BranchSidebar'
import BranchAdmin from './pages/branchAdmin/BranchAdmin'
import BranchOrders from './pages/branchAdmin/BranchOrders'
import BranchAdminDashboard from './pages/branchAdmin/BranchAdminDashboard'
import Stock from './pages/branchAdmin/Stock'
import RequestStock from './pages/branchAdmin/RequestStock'
import BranchProfile from './pages/branchAdmin/BranchProfile'

// Seller Imports
import SellerLogin from './pages/seller/SellerLogin'
import SellerRegister from './pages/seller/SellerRegister'
import SellerSidebar from './pages/seller/SellerSidebar'
import SellerDashboard from './pages/seller/SellerDashboard'
import SellerProfile from './pages/seller/SellerProfile'
import SellerCategory from './pages/seller/SellerCategory'
import SellerProduct from './pages/seller/SellerProduct'
import SellerForgotPassword from './pages/seller/SellerForgotPassword'
import SellerReferralTree from './pages/seller/SellerReferralTree'
import SellerDailyPayouts from './pages/seller/SellerDailyPayouts'
import SellerReturns from './pages/seller/SellerReturns'

// Marketer Imports
import MarketLogin from './pages/marketing/MarketLogin'
import MarketSignup from './pages/marketing/MarketSignup'
import MarketDashboard from './pages/marketing/MarketDashboard'


import TempNavigation from './components/TempNavigation'
import { EcommerceLoader } from './components/EcommerceLoader'
import NotFound from './pages/NotFound'
import TermsCondition from './pages/Terms&condition'
import PrivacyPolicy from './pages/PrivacyPolicy'
import ShippingPolicy from './pages/ShippingPolicy'
import SellOnAvgMart from "./pages/SellOnAvgMart";
import ForgotPassword from './pages/ForgotPassword'
import ShippingChecker from './pages/admin/ShippingChecker'
import Categories from './pages/Categories'

const App = () => {
  return (
    <div className=" selection:bg-lime-accent selection:text-royal-dark">
      <ScrollToTop />

      <Routes>
        {/* PUBLIC UNPROTECTED ASSETS ROUTING MATRIX */}
        <Route path="/" element={<Home />} />
        <Route path="/allproducts" element={<AllProducts />} />

        {/* --- THE MASTER DYNAMIC CATEGORY ROUTE --- */}
        <Route path="/products/:categoryName" element={<CategoryViewPage />} />
        <Route path="/categories" element={<Categories />} />

        <Route path="/product/:id" element={<ProductDetailView />} />
        <Route path="/about" element={<About />} />

        <Route path="/temp-navigation" element={<TempNavigation />} />
        <Route path="terms-and-conditions" element={<TermsCondition />} />
        <Route path="privacy-policy" element={<PrivacyPolicy />} />
        <Route path="shipping-policy" element={<ShippingPolicy />} />
        <Route path="/sell" element={<SellOnAvgMart />} />
        <Route path="/seller/forgot-password" element={<SellerForgotPassword />} />
        <Route path="/products/:categoryName" element={<CategoryViewPage />} />
        <Route path="/products/:categoryName/:subName" element={<CategoryViewPage />} />

        <Route path="loader" element={<EcommerceLoader />} />

        {/* AUTH BLOCKING ENTRY CHANNELS */}
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/seller/login" element={<SellerLogin />} />
          <Route path="/seller/signup" element={<SellerRegister />} />
          <Route path="/marketing/login" element={<MarketLogin />} />
          <Route path="/marketing/signup" element={<MarketSignup />} />
        </Route>

        {/* SECURED SELLER */}
        <Route element={<ProtectedRoute requiredRole="seller" />}>
          <Route
            path="/seller/*"
            element={
              <div className="flex min-h-screen flex-col bg-slate-100 text-slate-800 antialiased lg:flex-row">
                <SellerSidebar />
                <main className="min-w-0 flex-1 overflow-x-hidden p-3 sm:p-5 lg:p-6">
                  <Routes>
                    <Route index element={<Navigate to="dashboard" replace />} />
                    <Route path="dashboard" element={<SellerDashboard />} />
                    <Route path="categories" element={<SellerCategory />} />
                    <Route path="products" element={<SellerProduct />} />
                    <Route path="profile" element={<SellerProfile />} />
                    <Route path="referral-tree" element={<SellerReferralTree />} />
                    <Route path="payouts" element={<SellerDailyPayouts />} />
                    <Route path="returns" element={<SellerReturns />} />
                  </Routes>
                </main>
              </div>
            }
          />
        </Route>

        {/* SECURED MARKETER */}
        <Route element={<ProtectedRoute requiredRole="marketer" />}>
          <Route
            path="/marketing/*"
            element={
              <Routes>
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<MarketDashboard />} />
              </Routes>
            }
          />
        </Route>

        {/* SECURED CLIENT */}
        <Route element={<ProtectedRoute />}>
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/orders" element={<MyOrders />} />
          <Route path="/orders/track/:id" element={<OrderStatusDetail />} />
          <Route path="/profile" element={<Profile />} />
        </Route>

        {/* SUPER ADMIN */}
        <Route element={<ProtectedRoute requiredRole="admin" />}>
          <Route
            path="/admin/*"
            element={
              <div className="flex min-h-screen flex-col bg-slate-100 text-slate-800 antialiased lg:flex-row">
                <Sidebar />
                <main className="min-w-0 flex-1 overflow-x-hidden p-3 sm:p-5 lg:p-6">
                  <Routes>
                    <Route index element={<Navigate to="dashboard" replace />} />
                    <Route path="dashboard" element={<Dashboard />} />
                    <Route path="categories" element={<AddCategory />} />
                    <Route path="products" element={<AddProducts />} />
                    <Route path="category" element={<AddCategory />} />
                    <Route path="orders" element={<CustomerOrders />} />
                    <Route path="create-branch-admin" element={<BranchAdmin />} />
                    <Route path="stock-request" element={<RequestStockBranch />} />
                    <Route path="sellers-list" element={<SellerList />} />
                    <Route path="marketers-list" element={<MarketersList />} />
                    <Route path="app-settings" element={<AppSettings />} />
                    <Route path="app-banner" element={<AppBanner />} />
                    <Route path="seller-payout" element={<SellerPayout />} />
                    <Route path="returns" element={<AdminReturns />} />
                    <Route path="shipping-checker" element={<ShippingChecker />} />
                    <Route path="/profile-requests" element={<ProfileRequests />} />
                  </Routes>
                </main>
              </div>
            }
          />
        </Route>

        {/* BRANCH ADMIN */}
        <Route element={<ProtectedRoute requiredRole="branch_admin" />}>
          <Route
            path="/branch-admin/*"
            element={
              <div className="flex flex-col lg:flex-row bg-[#071640] min-h-screen text-white antialiased">
                <BranchSidebar />
                <div className="flex-1 overflow-x-hidden bg-white/[0.02] backdrop-blur-md p-6 lg:p-10">
                  <Routes>
                    <Route index element={<Navigate to="dashboard" replace />} />
                    <Route path="dashboard" element={<BranchAdminDashboard />} />
                    <Route path="stock" element={<Stock />} />
                    <Route path="orders" element={<BranchOrders />} />
                    <Route path="request-stock" element={<RequestStock />} />
                    <Route path="profile" element={<BranchProfile />} />
                  </Routes>
                </div>
              </div>
            }
          />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  )
}

export default App