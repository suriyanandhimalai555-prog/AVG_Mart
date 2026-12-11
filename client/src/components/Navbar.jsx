import React, { useState, useEffect, useRef, useMemo } from 'react'
import {
    Search, ShoppingBag, User, LogOut, ChevronDown, Zap,
    Home, Package, MapPin, X, Navigation, Check, AlertCircle, RefreshCw, ChevronRight, ChevronLeft, Grid, Menu, LayoutGrid
} from 'lucide-react'
import Logo from "../assets/logo.png"
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import useCategoryTree from '../hooks/useCategoryTree'
import { catUrl, norm } from '../utils/catRoutes'
import { categoryStyle } from '../utils/categoryStyle'
import { sortByPopularity } from '../utils/sortCategories'
import SearchBar from './SearchBar'

const POPULAR_CITIES = [
    "Bengaluru", "Mumbai", "Delhi NCR", "Chennai", "Hyderabad", "Kolkata", "Pune", "Ahmedabad"
];

const Navbar = () => {
    const [cartCount, setCartCount] = useState(0)
    const { tree: rawCategories, loading: isCategoriesLoading } = useCategoryTree()
    const categories = useMemo(() => sortByPopularity(rawCategories), [rawCategories]) // best sellers first
    const [isCartLoading, setIsCartLoading] = useState(true)
    const [navSearchQuery, setNavSearchQuery] = useState('')
    const [selectedCategory, setSelectedCategory] = useState(null)
    const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false)

    const [isMobileMenuSheetOpen, setIsMobileMenuSheetOpen] = useState(false)

    const [userLocationText, setUserLocationText] = useState('Select Location')
    const [isLocationLoading, setIsLocationLoading] = useState(false)
    const [isLocationModalOpen, setIsLocationModalOpen] = useState(false)
    const [manualCityInput, setManualCityInput] = useState('')
    const [isPermissionBlocked, setIsPermissionBlocked] = useState(false)

    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);

    const scrollContainerRef = useRef(null);

    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const isLoggedIn = !!localStorage.getItem("token");
    const userName = localStorage.getItem("userName") || "User";

    const checkScrollPosition = () => {
        if (scrollContainerRef.current) {
            const { scrollLeft, scrollWidth, clientWidth } = scrollContainerRef.current;
            setCanScrollLeft(scrollLeft > 2);
            setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 2);
        }
    };

    useEffect(() => {
        checkScrollPosition();
        window.addEventListener('resize', checkScrollPosition);
        return () => window.removeEventListener('resize', checkScrollPosition);
    }, [categories, isCategoriesLoading]);

    useEffect(() => {
        const path = location.pathname;
        const queryParamSearch = searchParams.get('search');
        const queryParamCategory = searchParams.get('category');

        setNavSearchQuery(queryParamSearch || '');

        if (path.startsWith('/products/')) {
            const rawCategory = path.split('/')[2] || '';
            setSelectedCategory(decodeURIComponent(rawCategory));
        } else if (queryParamCategory) {
            setSelectedCategory(queryParamCategory);
        } else if (path === '/allproducts') {
            setSelectedCategory('All');
        } else {
            setSelectedCategory(null);
        }
    }, [location.pathname, searchParams]);

    useEffect(() => {
        const box = scrollContainerRef.current;
        const active = box?.querySelector('[data-active="true"]');
        if (!box || !active) return;
        const left = active.offsetLeft - box.clientWidth / 2 + active.offsetWidth / 2;
        box.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
    }, [selectedCategory, categories]);

    useEffect(() => {
        const savedLocation = localStorage.getItem("userDeliveryLocation");
        if (savedLocation) {
            setUserLocationText(savedLocation);
        }

        if (navigator.permissions && navigator.permissions.query) {
            navigator.permissions.query({ name: 'geolocation' }).then((permissionStatus) => {
                if (permissionStatus.state === 'denied') {
                    setIsPermissionBlocked(true);
                }
                permissionStatus.onchange = () => {
                    if (permissionStatus.state === 'granted') {
                        setIsPermissionBlocked(false);
                        requestLiveLocation(false);
                    } else if (permissionStatus.state === 'denied') {
                        setIsPermissionBlocked(true);
                    }
                };
            }).catch(() => { });
        }
    }, []);

    useEffect(() => {
        if (!isLocationModalOpen) return;
        const onKey = (e) => { if (e.key === 'Escape') setIsLocationModalOpen(false); };
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', onKey);
        return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
    }, [isLocationModalOpen]);

    const requestLiveLocation = (silentMode = false) => {
        setIsLocationLoading(true);
        if ("geolocation" in navigator) {
            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    const { latitude, longitude } = position.coords;
                    setIsPermissionBlocked(false);
                    try {
                        const res = await fetch(
                            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`
                        );
                        if (res.ok) {
                            const data = await res.json();
                            const addr = data.address || {};

                            const street = addr.road || addr.pedestrian || addr.street || addr.suburb || addr.neighbourhood || addr.residential || '';
                            const city = addr.city || addr.town || addr.village || addr.county || addr.state_district || '';
                            const pincode = addr.postcode || '';

                            let formattedAddress = '';
                            if (street && pincode) {
                                formattedAddress = `${street} - ${pincode}`;
                            } else if (street && city) {
                                formattedAddress = `${street}, ${city}`;
                            } else if (city && pincode) {
                                formattedAddress = `${city} - ${pincode}`;
                            } else {
                                formattedAddress = city || 'Nearby Delivery Hub';
                            }

                            setUserLocationText(formattedAddress);
                            localStorage.setItem("userDeliveryLocation", formattedAddress);
                            if (!silentMode) toast.success(`Delivering to ${formattedAddress}`);
                            setIsLocationModalOpen(false);
                        } else {
                            if (!silentMode) toast.error("Could not fetch detailed street address.");
                        }
                    } catch (err) {
                        console.error("Nominatim Reverse Geocoding failure:", err);
                        if (!silentMode) toast.error("Network error resolving location details.");
                    } finally {
                        setIsLocationLoading(false);
                    }
                },
                (error) => {
                    console.warn("Geolocation permission blocked or unavailable:", error.message);
                    setIsLocationLoading(false);
                    if (error.code === error.PERMISSION_DENIED) {
                        setIsPermissionBlocked(true);
                    }
                },
                { timeout: 10000, enableHighAccuracy: true }
            );
        } else {
            setIsLocationLoading(false);
            if (!silentMode) toast.error("Geolocation is not supported by your browser.");
        }
    };

    const handleSelectManualLocation = (cityName) => {
        if (!cityName.trim()) return;
        const formattedCity = cityName.trim();
        setUserLocationText(formattedCity);
        localStorage.setItem("userDeliveryLocation", formattedCity);
        toast.success(`Location set to ${formattedCity}`);
        setManualCityInput('');
        setIsLocationModalOpen(false);
    };

    useEffect(() => {
        if (!isLoggedIn) {
            setCartCount(0);
            setIsCartLoading(false);
            return;
        }

        const fetchNavbarCartCount = async () => {
            try {
                const res = await fetch(`${import.meta.env.VITE_APP_BASE_URL}/api/auth/cart`, {
                    headers: { "Authorization": `Bearer ${localStorage.getItem("token")}` }
                });
                if (res.ok) {
                    const data = await res.json();
                    const totalItems = data.reduce((acc, item) => acc + (item.quantity || 0), 0);
                    setCartCount(totalItems);
                }
            } catch (err) {
                console.error("Failed synchronizing cart badge:", err);
            } finally {
                setIsCartLoading(false);
            }
        };

        fetchNavbarCartCount();
        const intervalId = setInterval(fetchNavbarCartCount, 30000);
        window.addEventListener('cart:updated', fetchNavbarCartCount);
        return () => {
            clearInterval(intervalId);
            window.removeEventListener('cart:updated', fetchNavbarCartCount);
        };
    }, [isLoggedIn]);

    const handleLogout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("userRole");
        localStorage.removeItem("userName");
        setIsProfileMenuOpen(false);
        setIsMobileMenuSheetOpen(false);
        toast.success(`Goodbye. Session ended.`);
        navigate("/");
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        const params = new URLSearchParams();
        if (navSearchQuery.trim()) {
            params.set('search', navSearchQuery.trim());
        }
        navigate(`/allproducts?${params.toString()}`);
    };

    const handleCategorySelect = (cat) => {
        navigate(cat ? catUrl(cat) : '/allproducts');
    };

    const handleNextCategoryScroll = () => {
        if (scrollContainerRef.current) {
            scrollContainerRef.current.scrollBy({ left: 240, behavior: 'smooth' });
        }
    };

    const handlePrevCategoryScroll = () => {
        if (scrollContainerRef.current) {
            scrollContainerRef.current.scrollBy({ left: -240, behavior: 'smooth' });
        }
    };

    return (
        <>
            <header className="sticky top-0 z-40 bg-primary text-white shadow-md">
    <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-2.5 px-3 py-2.5 md:flex-nowrap md:gap-5 md:px-8 md:py-3">
        {/* LOGO + NAME (name now shows on mobile too) */}
        <button onClick={() => navigate("/")} className="flex shrink-0 cursor-pointer items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white p-1 md:h-10 md:w-10">
                <img src={Logo} alt="AVG Mart" className="h-full w-full object-contain" />
            </span>
            <span className="text-left leading-none">
                <span className="block text-base font-black tracking-tight md:text-xl">AVG <span className="text-accent">MART</span></span>
                <span className="hidden text-[9px] font-bold uppercase tracking-widest text-white/60 sm:block">Express Store</span>
            </span>
        </button>

        {/* LOCATION: right side on mobile, after the logo on desktop */}
        <button onClick={() => setIsLocationModalOpen(true)} className="ml-auto flex min-w-0 cursor-pointer items-center gap-1.5 text-left md:ml-0 md:gap-2 md:border-l md:border-white/15 md:pl-5">
            <MapPin className="h-5 w-5 shrink-0 text-accent" />
            <span className="min-w-0 leading-tight">
                <span className="block text-[9px] font-bold uppercase tracking-wider text-white/60">Delivering to</span>
                <span className="flex items-center gap-1 text-xs font-extrabold">
                    <span className="max-w-[95px] truncate sm:max-w-[150px]">{isLocationLoading ? "Locating..." : userLocationText}</span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                </span>
            </span>
        </button>

        {/* SEARCH with suggestions */}
        <SearchBar categories={categories} />

        {/* ACCOUNT + CART (desktop only; mobile uses the bottom Menu) */}
        <div className="hidden shrink-0 items-center gap-2 md:flex">
            <div className="relative">
                {isLoggedIn ? (
                    <button onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)} className="flex cursor-pointer items-center gap-2 rounded-2xl p-1 hover:bg-white/10 md:pr-3">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-xs font-black uppercase text-primary">{userName.charAt(0)}</span>
                        <span className="hidden max-w-[90px] truncate text-xs font-bold lg:block">{userName}</span>
                        <ChevronDown className="h-3.5 w-3.5" />
                    </button>
                ) : (
                    <button onClick={() => navigate("/login")} className="flex cursor-pointer items-center gap-1.5 rounded-2xl border border-white/25 px-3 py-2 text-xs font-bold hover:bg-white/10">
                        <User className="h-4 w-4" /> Login
                    </button>
                )}

                {isLoggedIn && isProfileMenuOpen && (
                    <>
                        <div className="fixed inset-0 z-40" onClick={() => setIsProfileMenuOpen(false)} />
                        <div className="absolute right-0 z-50 mt-2 w-52 rounded-2xl bg-white py-2 text-gray-900 shadow-xl ring-1 ring-black/5">
                            <div className="border-b border-gray-100 px-4 py-2">
                                <p className="text-[10px] font-black uppercase text-gray-400">Signed in as</p>
                                <p className="truncate text-xs font-extrabold">{userName}</p>
                            </div>
                            <button onClick={() => { setIsProfileMenuOpen(false); navigate("/profile"); }} className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2 text-left text-xs font-bold text-gray-700 hover:bg-gray-50">
                                <User className="h-4 w-4 text-gray-400" /> Profile Dashboard
                            </button>
                            <button onClick={() => { setIsProfileMenuOpen(false); navigate("/orders"); }} className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2 text-left text-xs font-bold text-gray-700 hover:bg-gray-50">
                                <Package className="h-4 w-4 text-gray-400" /> My Orders
                            </button>
                            <div className="my-1 border-t border-gray-100" />
                            <button onClick={handleLogout} className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2 text-left text-xs font-bold text-rose-600 hover:bg-rose-50">
                                <LogOut className="h-4 w-4" /> Logout Session
                            </button>
                        </div>
                    </>
                )}
            </div>

            <button onClick={() => navigate("/cart")} className="relative flex cursor-pointer items-center gap-2 rounded-2xl bg-accent px-4 py-2.5 text-xs font-black text-gray-900 hover:opacity-90">
                <ShoppingBag className="h-4 w-4" /> Cart
                {isCartLoading ? (
                    <span className="h-4 w-4 animate-pulse rounded-full bg-primary/30" />
                ) : cartCount > 0 ? (
                    <span className="min-w-[20px] rounded-full bg-primary px-1.5 py-0.5 text-center text-[10px] text-white">{cartCount}</span>
                ) : null}
            </button>
        </div>
    </div>
</header>

            {/* CATEGORY BAR: best sellers first, one-line labels, scrolls away with the page */}
            <div className="border-b border-gray-200/70 bg-white shadow-[0_1px_0_rgba(0,0,0,0.02)]">
                <div className="relative mx-auto max-w-7xl">
                    {/* soft fades show that the row can be scrolled */}
                    <div className={`pointer-events-none absolute inset-y-0 left-0 z-[5] w-8 bg-gradient-to-r from-white to-transparent transition-opacity md:w-14 ${canScrollLeft ? 'opacity-100' : 'opacity-0'}`} />
                    <div className={`pointer-events-none absolute inset-y-0 right-0 z-[5] w-8 bg-gradient-to-l from-white to-transparent transition-opacity md:w-14 ${canScrollRight ? 'opacity-100' : 'opacity-0'}`} />

                    {canScrollLeft && (
                        <button onClick={handlePrevCategoryScroll} aria-label="Previous categories" className="absolute left-2 top-1/2 z-10 hidden h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white text-primary shadow-md ring-1 ring-black/10 transition hover:bg-primary hover:text-white md:flex">
                            <ChevronLeft className="h-4 w-4" />
                        </button>
                    )}

                    <div
                        ref={scrollContainerRef}
                        onScroll={checkScrollPosition}
                        className="flex items-start gap-0.5 overflow-x-auto scroll-smooth px-2 md:gap-1.5 md:px-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    >
                        {[{ id: 'all', name: 'All' }, ...categories].map((cat, index) => {
                            const isAll = cat.id === 'all';
                            const isSelected = isAll
                                ? selectedCategory === 'All'
                                : !!selectedCategory && [cat.name, cat.slug || cat.name].some((v) => norm(v) === norm(selectedCategory));
                            const style = categoryStyle(cat.name, index);
                            const Icon = isAll ? LayoutGrid : style.Icon;
                            return (
                                <button
                                    key={cat.id || cat.name}
                                    type="button"
                                    data-active={isSelected}
                                    aria-current={isSelected ? 'page' : undefined}
                                    title={cat.name}
                                    onClick={() => handleCategorySelect(isAll ? null : cat)}
                                    className="group relative flex w-[76px] shrink-0 cursor-pointer flex-col items-center gap-1.5 px-1 pb-3 pt-3 md:w-[92px]"
                                >
                                    <span
                                        className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br shadow-sm ring-1 transition duration-300 md:h-[52px] md:w-[52px] ${style.tile} ${isSelected ? 'scale-105 shadow-md ring-2 ring-primary ring-offset-2' : 'ring-black/5 group-hover:-translate-y-0.5 group-hover:shadow-md'}`}
                                    >
                                        <Icon strokeWidth={1.75} className={`h-6 w-6 transition duration-300 group-hover:scale-110 ${style.icon}`} />
                                    </span>
                                    {/* one line only; a long name is cut with ... */}
                                    <span className={`block w-full min-w-0 truncate whitespace-nowrap text-center text-[11px] capitalize leading-none transition-colors md:text-xs ${isSelected ? 'font-black text-primary' : 'font-semibold text-gray-600 group-hover:text-gray-900'}`}>
                                        {cat.name}
                                    </span>
                                    <span className={`absolute bottom-0 left-1/2 h-[3px] -translate-x-1/2 rounded-full bg-accent transition-all duration-300 ${isSelected ? 'w-8 opacity-100' : 'w-0 opacity-0 group-hover:w-4 group-hover:opacity-60'}`} />
                                </button>
                            );
                        })}
                        {isCategoriesLoading && Array.from({ length: 8 }).map((_, i) => (
                            <div key={i} className="flex w-[76px] shrink-0 flex-col items-center gap-2 px-1 pb-3 pt-3 md:w-[92px]">
                                <div className="h-12 w-12 animate-pulse rounded-2xl bg-gray-100 md:h-[52px] md:w-[52px]" />
                                <div className="h-2 w-12 animate-pulse rounded-full bg-gray-100" />
                            </div>
                        ))}
                    </div>

                    {canScrollRight && (
                        <button onClick={handleNextCategoryScroll} aria-label="More categories" className="absolute right-2 top-1/2 z-10 hidden h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white text-primary shadow-md ring-1 ring-black/10 transition hover:bg-primary hover:text-white md:flex">
                            <ChevronRight className="h-4 w-4" />
                        </button>
                    )}
                </div>
            </div>

            {/* NATIVE APP BOTTOM NAVIGATION BAR (MOBILE ONLY) - EXPLORE REMOVED */}
            <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-lg border-t border-gray-200/80 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] px-2 py-1.5">
                <div className="grid grid-cols-4 items-center text-center">

                    {/* HOME */}
                    <button
                        onClick={() => navigate('/')}
                        className={`flex flex-col items-center justify-center py-1 gap-1 transition-colors ${location.pathname === '/' ? 'text-gray-900 font-extrabold' : 'text-gray-400 font-medium'
                            }`}
                    >
                        <div className={`p-1 rounded-xl ${location.pathname === '/' ? 'bg-gray-100' : ''}`}>
                            <Home className="w-5 h-5" style={{ color: location.pathname === '/' ? 'var(--color-primary)' : 'currentColor' }} />
                        </div>
                        <span className="text-[10px] leading-none">Home</span>
                    </button>

                    {/* CATEGORIES */}
                    <button
                        onClick={() => navigate('/categories')}
                        className={`flex flex-col items-center justify-center py-1 gap-1 transition-colors ${location.pathname === '/categories' || location.pathname.startsWith('/products') ? 'text-gray-900 font-extrabold' : 'text-gray-400 font-medium'
                            }`}
                    >
                        <div className={`p-1 rounded-xl ${location.pathname === '/categories' || location.pathname.startsWith('/products') ? 'bg-gray-100' : ''}`}>
                            <Grid className="w-5 h-5" style={{ color: location.pathname === '/categories' || location.pathname.startsWith('/products') ? 'var(--color-primary)' : 'currentColor' }} />
                        </div>
                        <span className="text-[10px] leading-none">Categories</span>
                    </button>

                    {/* CART WITH BADGE */}
                    <button
                        onClick={() => navigate('/cart')}
                        className={`flex flex-col items-center justify-center py-1 gap-1 relative transition-colors ${location.pathname === '/cart' ? 'text-gray-900 font-extrabold' : 'text-gray-400 font-medium'
                            }`}
                    >
                        <div className={`p-1 rounded-xl relative ${location.pathname === '/cart' ? 'bg-gray-100' : ''}`}>
                            <ShoppingBag className="w-5 h-5" style={{ color: location.pathname === '/cart' ? 'var(--color-primary)' : 'currentColor' }} />
                            {cartCount > 0 && (
                                <span className="absolute -top-1 -right-1 bg-primary text-white text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center border border-white">
                                    {cartCount}
                                </span>
                            )}
                        </div>
                        <span className="text-[10px] leading-none">Cart</span>
                    </button>

                    {/* MENU SHEET TRIGGER */}
                    <button
                        onClick={() => setIsMobileMenuSheetOpen(true)}
                        className={`flex flex-col items-center justify-center py-1 gap-1 transition-colors ${isMobileMenuSheetOpen ? 'text-gray-900 font-extrabold' : 'text-gray-400 font-medium'
                            }`}
                    >
                        <div className={`p-1 rounded-xl ${isMobileMenuSheetOpen ? 'bg-gray-100' : ''}`}>
                            <Menu className="w-5 h-5 text-gray-600" />
                        </div>
                        <span className="text-[10px] leading-none">Menu</span>
                    </button>
                </div>
            </nav>

            {/* MOBILE MENU MODAL SHEET */}
            {isMobileMenuSheetOpen && (
                <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60 backdrop-blur-xs md:hidden animate-fadeIn">
                    <div className="bg-white rounded-t-3xl p-6 space-y-4 shadow-2xl border-t border-gray-100 animate-slideUp">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full bg-gray-900 text-white font-black text-sm flex items-center justify-center uppercase">
                                    {isLoggedIn ? userName.charAt(0) : <User className="w-4 h-4" />}
                                </div>
                                <div className="flex flex-col">
                                    <span className="text-xs font-black text-gray-900">{isLoggedIn ? userName : "Welcome Guest"}</span>
                                    <span className="text-[10px] font-bold text-gray-400 uppercase">AVG Mart Express</span>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsMobileMenuSheetOpen(false)}
                                className="p-1.5 rounded-xl bg-gray-100 text-gray-500"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="space-y-1 py-1">
                            <button
                                onClick={() => { setIsMobileMenuSheetOpen(false); navigate("/orders"); }}
                                className="w-full flex items-center justify-between p-3 rounded-2xl bg-gray-50 hover:bg-gray-100 font-extrabold text-xs text-gray-800 transition-colors"
                            >
                                <div className="flex items-center gap-3">
                                    <Package className="w-4 h-4 text-primary" />
                                    <span>My Orders</span>
                                </div>
                                <ChevronRight className="w-4 h-4 text-gray-400" />
                            </button>

                            <button
                                onClick={() => { setIsMobileMenuSheetOpen(false); navigate("/profile"); }}
                                className="w-full flex items-center justify-between p-3 rounded-2xl bg-gray-50 hover:bg-gray-100 font-extrabold text-xs text-gray-800 transition-colors"
                            >
                                <div className="flex items-center gap-3">
                                    <User className="w-4 h-4 text-primary" />
                                    <span>My Account & Details</span>
                                </div>
                                <ChevronRight className="w-4 h-4 text-gray-400" />
                            </button>
                        </div>

                        {isLoggedIn ? (
                            <button
                                onClick={handleLogout}
                                className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-rose-50 text-rose-600 font-black text-xs transition-colors"
                            >
                                <LogOut className="w-4 h-4" />
                                <span>Logout Account</span>
                            </button>
                        ) : (
                            <button
                                onClick={() => { setIsMobileMenuSheetOpen(false); navigate("/login"); }}
                                className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-gray-900 text-white font-black text-xs shadow-sm"
                            >
                                <User className="w-4 h-4 text-white" />
                                <span>Login to Account</span>
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* LOCATION SELECTOR: bottom sheet on phones, centred card from sm up */}
            {isLocationModalOpen && (
                <div
                    className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
                    onClick={() => setIsLocationModalOpen(false)}
                    role="dialog"
                    aria-modal="true"
                    aria-label="Select delivery location"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="relative flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-gray-100 bg-white text-left shadow-2xl animate-slideUp sm:max-h-[90dvh] sm:rounded-3xl sm:animate-fadeIn"
                    >
                        {/* grab handle (phones) */}
                        <span className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-gray-200 sm:hidden" />

                        {/* header stays visible while the body scrolls */}
                        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-100 px-5 pb-3 pt-3 sm:pt-5">
                            <div className="flex min-w-0 items-center gap-2">
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-cream">
                                    <MapPin className="h-4 w-4 text-primary" />
                                </div>
                                <h3 className="truncate text-sm font-black uppercase tracking-wide text-gray-900">Select Delivery Location</h3>
                            </div>
                            <button
                                onClick={() => setIsLocationModalOpen(false)}
                                aria-label="Close"
                                className="shrink-0 cursor-pointer rounded-xl p-2 text-gray-400 hover:bg-gray-100 hover:text-black"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        {/* scrolling body */}
                        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-4">
                            {isPermissionBlocked ? (
                                <div className="space-y-2 rounded-2xl border border-amber-200/80 bg-amber-50 p-4 text-left">
                                    <div className="flex items-center gap-2 text-xs font-extrabold text-amber-800">
                                        <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
                                        <span>Location Permission Blocked</span>
                                    </div>
                                    <p className="text-[11px] font-medium leading-relaxed text-amber-900">
                                        Your browser has blocked location access for this site. To unblock:
                                    </p>
                                    <ol className="list-decimal space-y-1 pl-4 text-[11px] font-medium text-amber-900">
                                        <li>Tap the <strong>Settings icon</strong> next to the URL address bar.</li>
                                        <li>Set <strong>Location</strong> permission to <strong>Allow</strong>.</li>
                                        <li>Tap below to refresh.</li>
                                    </ol>
                                    <button
                                        onClick={() => requestLiveLocation(false)}
                                        className="mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-600 py-3 text-xs font-bold text-white transition-colors hover:bg-amber-700"
                                    >
                                        <RefreshCw className={`h-3.5 w-3.5 ${isLocationLoading ? 'animate-spin' : ''}`} />
                                        <span>Re-check Permission</span>
                                    </button>
                                </div>
                            ) : (
                                <button
                                    onClick={() => requestLiveLocation(false)}
                                    disabled={isLocationLoading}
                                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3.5 text-xs font-black uppercase tracking-wider text-white shadow-md transition-all active:scale-[0.98] disabled:opacity-50"
                                >
                                    <Navigation className={`h-4 w-4 ${isLocationLoading ? 'animate-spin' : ''}`} />
                                    <span>{isLocationLoading ? 'Detecting Location...' : 'Use Current GPS Location'}</span>
                                </button>
                            )}

                            <div className="flex items-center gap-2">
                                <div className="h-px flex-1 bg-gray-100" />
                                <span className="text-[10px] font-black uppercase text-gray-400">Or search city</span>
                                <div className="h-px flex-1 bg-gray-100" />
                            </div>

                            <form
                                className="flex gap-2"
                                onSubmit={(e) => { e.preventDefault(); handleSelectManualLocation(manualCityInput); }}
                            >
                                {/* text-base on phones stops iOS zooming the page when the field is focused */}
                                <input
                                    type="text"
                                    value={manualCityInput}
                                    onChange={(e) => setManualCityInput(e.target.value)}
                                    placeholder="Enter City or Pincode..."
                                    enterKeyHint="done"
                                    autoComplete="off"
                                    className="min-w-0 flex-1 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-base font-bold text-gray-900 outline-none focus:border-gray-400 focus:bg-white sm:py-2.5 sm:text-xs"
                                />
                                <button
                                    type="submit"
                                    disabled={!manualCityInput.trim()}
                                    className="shrink-0 cursor-pointer rounded-2xl bg-gray-900 px-4 py-3 text-xs font-extrabold uppercase text-white hover:bg-black disabled:opacity-50 sm:py-2.5"
                                >
                                    Apply
                                </button>
                            </form>

                            <div className="space-y-2">
                                <span className="block text-[10px] font-black uppercase tracking-wider text-gray-400">Popular Hubs</span>
                                <div className="flex flex-wrap gap-2">
                                    {POPULAR_CITIES.map((city) => {
                                        const isCurrent = userLocationText.toLowerCase().includes(city.toLowerCase());
                                        return (
                                            <button
                                                key={city}
                                                onClick={() => handleSelectManualLocation(city)}
                                                className={`flex cursor-pointer items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold transition-all ${isCurrent
                                                    ? 'border-primary bg-cream font-extrabold text-primary'
                                                    : 'border-gray-200/80 bg-gray-50 text-gray-700 hover:bg-gray-100'
                                                    }`}
                                            >
                                                {isCurrent && <Check className="h-3 w-3 text-primary" />}
                                                <span>{city}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {/* keeps the content clear of the phone's home bar */}
                        <div className="h-[env(safe-area-inset-bottom)] shrink-0" />
                    </div>
                </div>
            )}
        </>
    )
}
export default Navbar;
