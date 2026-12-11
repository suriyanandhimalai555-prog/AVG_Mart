import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, UserPlus, FileCheck2, Store, MapPin, Landmark, PackagePlus, Truck, Wallet, Gift,
  ShieldCheck, Smartphone, LayoutDashboard, LogIn, ChevronDown, CheckCircle2, ClipboardList,
  Tags, IndianRupee, Ruler, ImagePlus, Rocket, BadgeCheck, ShoppingBasket, Laptop, Shirt, Sparkles,
  BellRing, PackageCheck,
} from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

/* ---- change these if your seller routes are named differently ---- */
const SELLER_SIGNUP = "/seller/signup";
const SELLER_LOGIN = "/seller/login";
const SELLER_DASHBOARD = "/seller/dashboard";

const TRUST = [
  { icon: Store, text: "5-step store setup" },
  { icon: Smartphone, text: "Website + mobile app" },
  { icon: Truck, text: "AVG Logistics delivery" },
  { icon: Wallet, text: "Daily payout tracking" },
];

const SELL_CATEGORIES = [
  { icon: ShoppingBasket, title: "Grocery", text: "Staples, fresh items and daily essentials." },
  { icon: Laptop, title: "Electronics", text: "Gadgets, accessories and appliances." },
  { icon: Shirt, title: "Clothing", text: "Men, women and kids fashion and footwear." },
  { icon: Sparkles, title: "And much more", text: "Home, beauty, lifestyle and other categories." },
];

const BENEFITS = [
  { icon: Smartphone, title: "Reach more buyers", text: "List once and sell to customers on the AVG MART website and app." },
  { icon: Truck, title: "Delivery handled", text: "Choose AVG Logistics fulfilment, or ship yourself for local orders." },
  { icon: Wallet, title: "Clear payouts", text: "Track your sales and daily payouts from your seller dashboard." },
  { icon: Gift, title: "Referral rewards", text: "Invite other merchants with your own referral code and grow together." },
];

const REGISTER_STEPS = [
  { icon: UserPlus, title: "Create your account", text: "Add your owner name, phone number, email and a password. Got a referral code? Enter it here (optional).", keep: "Phone, email, password" },
  { icon: FileCheck2, title: "Verify tax details", text: "Enter your 10-character PAN. GSTIN is optional, and you can upload your GST certificate if you have one.", keep: "PAN (GSTIN optional)" },
  { icon: Store, title: "Name your store", text: "Pick the store name buyers will see and add a short description of what you sell.", keep: "Store name and description" },
  { icon: MapPin, title: "Set your pickup address", text: "Tell us where couriers should collect orders: address, city, state and 6-digit pincode. Then choose AVG Logistics fulfilment or self ship.", keep: "Full pickup address" },
  { icon: Landmark, title: "Add bank details", text: "Add your account holder name, bank name, IFSC and account number so we know where to send your payouts.", keep: "Bank account and IFSC" },
];

const PRODUCT_STEPS = [
  { icon: Tags, title: "Choose a category", text: "Open Products in your dashboard and pick the category and sub category that fits your item." },
  { icon: ClipboardList, title: "Fill in the details", text: "Add the product name, brand and description. Each category suggests the specifications buyers look for, like size, colour or material." },
  { icon: IndianRupee, title: "Set price and GST", text: "Enter your MRP and selling price, then the GST rate and HSN code so invoices are correct." },
  { icon: Ruler, title: "Add package size", text: "Enter weight, length, width and height of the packed parcel. We use it to work out an accurate delivery charge for the buyer." },
  { icon: ImagePlus, title: "Upload photos", text: "Add clear, well-lit images of the product. Good photos get more orders." },
  { icon: Rocket, title: "Save and go live", text: "Save the product and it shows up in the store. You can edit price, stock and details any time." },
];

const AFTER = [
  { icon: LayoutDashboard, title: "Seller dashboard", text: "See sales, orders and stock in one place, on phone or desktop." },
  { icon: Truck, title: "Orders and shipping", text: "New orders appear in your dashboard. Pack them and hand them to the courier at your pickup address." },
  { icon: Wallet, title: "Daily payouts", text: "Check your day-by-day payouts and settlement history any time." },
  { icon: Gift, title: "Referral tree", text: "Share your referral code and see the merchants you have brought in." },
];

const CHECKLIST = [
  "PAN card number",
  "GSTIN (optional) and GST certificate",
  "Pickup address with pincode",
  "Bank account number and IFSC",
  "A mobile number and email you use",
  "Product photos and package weight/size",
];

const FAQS = [
  { q: "Do I need a GST number to start selling?", a: "No. GSTIN is optional at registration. Your PAN is required. If you do have a GSTIN, add it so your invoices show it." },
  { q: "Who delivers my orders?", a: "You choose at registration. With AVG Logistics fulfilment, couriers collect parcels from your pickup address. With self ship, you deliver local orders yourself." },
  { q: "How do I get paid?", a: "Payouts go to the bank account you add during registration. You can follow them day by day under Daily Payouts in your dashboard." },
  { q: "Can I change my store details later?", a: "Yes. Open Profile in your seller dashboard and tap Edit. Your email and referral code stay fixed, and changing bank details needs your password." },
  { q: "What if I move my pickup address?", a: "Update it in Profile, then contact AVG MART support so the courier pickup location is updated too." },
  { q: "Can I sell more than one kind of product?", a: "Yes. AVG MART covers grocery, electronics, clothing and more. Add products under any category that suits you." },
];

const NAV_PILLS = [
  ["register", "Register"],
  ["products", "Add products"],
  ["payouts", "Orders & payouts"],
  ["faq", "FAQ"],
];

const SectionHead = ({ eyebrow, title, highlight, text, light }) => (
  <div className="mx-auto max-w-2xl text-center">
    <span className={`inline-block rounded-full px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.2em] ${light ? "bg-white/10 text-accent" : "bg-accent/15 text-primary"}`}>{eyebrow}</span>
    <h2 className={`mt-3 text-2xl font-extrabold tracking-tight sm:text-4xl ${light ? "text-white" : "text-primary"}`}>
      {title} <span className="text-accent">{highlight}</span>
    </h2>
    {text && <p className={`mt-3 text-sm leading-relaxed sm:text-base ${light ? "text-white/70" : "text-primary/60"}`}>{text}</p>}
  </div>
);

const CtaButton = ({ isSeller, className = "" }) => (
  <Link
    to={isSeller ? SELLER_DASHBOARD : SELLER_SIGNUP}
    className={`group inline-flex items-center justify-between gap-4 rounded-full bg-accent py-1.5 pl-7 pr-1.5 text-sm font-extrabold text-primary shadow-lg shadow-accent/25 transition hover:brightness-105 ${className}`}
  >
    {isSeller ? "Go to seller dashboard" : "Register as a seller"}
    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-white transition group-hover:translate-x-0.5">
      <ArrowRight className="h-4 w-4" />
    </span>
  </Link>
);

/* decorative store preview shown in the hero (no real data) */
const HeroPreview = () => (
  <div className="relative mx-auto w-full max-w-md">
    <div className="absolute inset-0 -z-10 rotate-3 rounded-[32px] bg-accent/20 blur-xl" />
    <div className="rounded-[28px] bg-white p-4 text-primary shadow-2xl ring-1 ring-white/20 sm:p-5">
      <div className="flex items-center gap-3 border-b border-primary-soft pb-4">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-accent"><Store className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-extrabold">Your Store Name</p>
          <p className="text-[11px] font-semibold text-primary/50">Seller dashboard</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Live</span>
      </div>

      <div className="mt-4 space-y-2.5">
        {[
          { icon: PackageCheck, t: "Product published", s: "Visible in the AVG MART store", c: "bg-accent/20" },
          { icon: BellRing, t: "New order received", s: "Pack it and hand it to the courier", c: "bg-primary-light" },
          { icon: Wallet, t: "Payout on the way", s: "Sent to your bank account", c: "bg-emerald-50" },
        ].map(({ icon: Icon, t, s, c }) => (
          <div key={t} className="flex items-center gap-3 rounded-2xl bg-cream p-3">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${c}`}><Icon className="h-4 w-4" /></span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-extrabold">{t}</p>
              <p className="truncate text-[11px] text-primary/55">{s}</p>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-center text-[10px] font-semibold uppercase tracking-widest text-primary/35">Illustration</p>
    </div>

    <span className="absolute -left-3 -top-4 hidden items-center gap-2 rounded-2xl bg-accent px-3.5 py-2 text-xs font-extrabold text-primary shadow-lg sm:flex"><Rocket className="h-4 w-4" /> Go live fast</span>
    <span className="absolute -bottom-4 -right-2 hidden items-center gap-2 rounded-2xl bg-white px-3.5 py-2 text-xs font-extrabold text-primary shadow-lg sm:flex"><ShieldCheck className="h-4 w-4 text-emerald-600" /> Secure payouts</span>
  </div>
);

const SellOnAvgMart = () => {
  const [openFaq, setOpenFaq] = useState(0);
  const isSeller = !!localStorage.getItem("token") && localStorage.getItem("userRole") === "seller";

  useEffect(() => { window.scrollTo({ top: 0 }); }, []);

  const jump = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="min-h-screen bg-cream text-primary">
      <Navbar />

      <main>
        {/* HERO */}
        <section className="px-2 pt-3 md:px-3">
          <div className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-primary via-[#123A7A] to-primary px-5 py-12 text-white md:rounded-[36px] md:px-10 md:py-20 lg:px-16">
            <div className="pointer-events-none absolute -right-28 -top-28 -z-10 h-96 w-96 rounded-full bg-accent/25 blur-[110px]" />
            <div className="pointer-events-none absolute -bottom-32 -left-24 -z-10 h-80 w-80 rounded-full bg-white/10 blur-[100px]" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07]"
              style={{ backgroundImage: "radial-gradient(#fff 1px, transparent 1px)", backgroundSize: "22px 22px" }}
            />

            <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="text-center lg:text-left">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest text-accent ring-1 ring-white/15">
                  <Store className="h-3.5 w-3.5" /> Sell on AVG MART
                </span>
                <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
                  Turn your products into <span className="text-accent">online sales.</span>
                </h1>
                <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-white/75 sm:text-lg lg:mx-0">
                  Open your store in five short steps, add your products and start selling to customers across AVG MART. Here is exactly how it works.
                </p>

                <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center lg:justify-start">
                  <CtaButton isSeller={isSeller} />
                  {!isSeller && (
                    <Link to={SELLER_LOGIN} className="inline-flex items-center justify-center gap-2 rounded-full border border-white/25 px-7 py-3.5 text-sm font-bold text-white transition hover:bg-white/10">
                      <LogIn className="h-4 w-4" /> Seller login
                    </Link>
                  )}
                </div>
                <p className="mt-4 text-xs text-white/55">Already selling? Log in to manage your store.</p>

                <div className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:max-w-xl">
                  {TRUST.map(({ icon: Icon, text }) => (
                    <div key={text} className="flex items-center gap-2 rounded-xl bg-white/[0.07] px-3 py-2.5 text-left ring-1 ring-white/10">
                      <Icon className="h-4 w-4 shrink-0 text-accent" />
                      <span className="text-[11px] font-bold leading-tight text-white/85">{text}</span>
                    </div>
                  ))}
                </div>
              </div>

              <HeroPreview />
            </div>
          </div>
        </section>

        {/* quick jump pills */}
        <div className="sticky top-0 z-30 mt-4 hidden justify-center px-4 md:flex">
          <nav className="flex items-center gap-1 rounded-full bg-white/90 p-1.5 shadow-lg ring-1 ring-primary-light backdrop-blur">
            {NAV_PILLS.map(([id, label]) => (
              <button key={id} type="button" onClick={() => jump(id)} className="cursor-pointer rounded-full px-4 py-2 text-xs font-bold text-primary/70 transition hover:bg-primary hover:text-white">
                {label}
              </button>
            ))}
          </nav>
        </div>

        {/* WHAT YOU CAN SELL */}
        <section className="mx-auto max-w-7xl px-4 py-14 md:py-20">
          <SectionHead eyebrow="What you can sell" title="One store," highlight="many categories" text="From daily groceries to gadgets and fashion, list what you already sell." />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SELL_CATEGORIES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="group rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-primary-light/60 transition hover:-translate-y-1 hover:shadow-xl">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-accent transition group-hover:scale-105 group-hover:bg-accent group-hover:text-primary"><Icon className="h-7 w-7" /></span>
                <h3 className="mt-5 text-lg font-extrabold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-primary/60">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* BENEFITS */}
        <section className="bg-primary px-4 py-14 text-white md:py-20">
          <div className="mx-auto max-w-7xl">
            <SectionHead light eyebrow="Why AVG MART" title="Everything you need to" highlight="sell online" />
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {BENEFITS.map(({ icon: Icon, title, text }) => (
                <div key={title} className="rounded-3xl bg-white/[0.06] p-6 ring-1 ring-white/10 transition hover:bg-white/10">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-primary"><Icon className="h-5 w-5" /></span>
                  <h3 className="mt-4 text-base font-extrabold">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/65">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* REGISTRATION STEPS */}
        <section id="register" className="scroll-mt-20 px-4 py-14 md:py-20">
          <div className="mx-auto max-w-4xl">
            <SectionHead eyebrow="Step 1" title="Register your store in" highlight="5 steps" text="It takes a few minutes. Keep these details handy and you will be done quickly." />

            <ol className="relative mt-12 space-y-5">
              <span aria-hidden="true" className="absolute bottom-6 left-[21px] top-6 w-0.5 rounded-full bg-gradient-to-b from-accent via-accent/40 to-accent/10 sm:left-[27px]" />
              {REGISTER_STEPS.map(({ icon: Icon, title, text, keep }, i) => (
                <li key={title} className="relative flex gap-4 sm:gap-6">
                  <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-black text-white ring-4 ring-cream sm:h-14 sm:w-14 sm:text-base">{i + 1}</span>
                  <div className="min-w-0 flex-1 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-primary-light/60 transition hover:shadow-lg sm:p-6">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/20"><Icon className="h-5 w-5" /></span>
                      <h3 className="text-base font-extrabold sm:text-lg">{title}</h3>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-primary/65">{text}</p>
                    <p className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary-soft px-3 py-1.5 text-[11px] font-bold text-primary/75">
                      <BadgeCheck className="h-3.5 w-3.5 text-accent" /> Keep ready: {keep}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-10 rounded-3xl border border-accent/30 bg-accent/10 p-5 sm:p-7">
              <h3 className="flex items-center gap-2 text-sm font-extrabold sm:text-base"><ShieldCheck className="h-5 w-5 text-primary" /> Quick checklist before you start</h3>
              <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {CHECKLIST.map((c) => (
                  <li key={c} className="flex items-start gap-2.5 rounded-xl bg-white/70 px-3.5 py-2.5 text-sm font-medium text-primary/80"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{c}</li>
                ))}
              </ul>
              <div className="mt-6 flex justify-center">
                <CtaButton isSeller={isSeller} className="w-full justify-between sm:w-auto" />
              </div>
            </div>
          </div>
        </section>

        {/* ADD PRODUCTS */}
        <section id="products" className="scroll-mt-20 bg-white px-4 py-14 md:py-20">
          <div className="mx-auto max-w-7xl">
            <SectionHead eyebrow="Step 2" title="Add your products in" highlight="6 easy steps" text="After registering you land on your seller dashboard. Open Products and add your first item." />
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {PRODUCT_STEPS.map(({ icon: Icon, title, text }, i) => (
                <div key={title} className="group relative overflow-hidden rounded-3xl bg-cream p-6 ring-1 ring-primary-light/70 transition hover:-translate-y-1 hover:shadow-xl">
                  <span className="pointer-events-none absolute -right-1 -top-3 text-7xl font-black text-primary/[0.06]">{String(i + 1).padStart(2, "0")}</span>
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-accent transition group-hover:bg-accent group-hover:text-primary"><Icon className="h-5 w-5" /></span>
                  <h3 className="mt-5 text-base font-extrabold">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-primary/60">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* AFTER YOU GO LIVE */}
        <section id="payouts" className="scroll-mt-20 mx-auto max-w-7xl px-4 py-14 md:py-20">
          <SectionHead eyebrow="Step 3" title="Manage orders and" highlight="get paid" text="Everything after your first sale happens inside your seller dashboard." />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {AFTER.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-primary-light/60 transition hover:shadow-lg">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/20"><Icon className="h-5 w-5" /></span>
                <h3 className="mt-4 text-base font-extrabold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-primary/60">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 mx-auto max-w-3xl px-4 pb-14 md:pb-20">
          <SectionHead eyebrow="FAQ" title="Questions" highlight="sellers ask" />
          <div className="mt-10 space-y-3">
            {FAQS.map(({ q, a }, i) => {
              const open = openFaq === i;
              return (
                <div key={q} className={`overflow-hidden rounded-2xl bg-white shadow-sm ring-1 transition ${open ? "ring-accent/60" : "ring-primary-light/60"}`}>
                  <button type="button" onClick={() => setOpenFaq(open ? null : i)} aria-expanded={open} className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold sm:text-base">
                    {q}
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition ${open ? "bg-accent text-primary" : "bg-primary-soft text-primary"}`}>
                      <ChevronDown className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} />
                    </span>
                  </button>
                  {open && <p className="px-5 pb-5 text-sm leading-relaxed text-primary/65">{a}</p>}
                </div>
              );
            })}
          </div>
        </section>

        {/* FINAL CTA */}
        <section className="px-2 pb-6 md:px-3">
          <div className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-primary via-[#123A7A] to-primary px-5 py-14 text-center text-white md:rounded-[36px] md:py-20">
            <div className="pointer-events-none absolute -left-24 -bottom-24 -z-10 h-80 w-80 rounded-full bg-accent/25 blur-[100px]" />
            <div className="pointer-events-none absolute -right-20 -top-20 -z-10 h-72 w-72 rounded-full bg-white/10 blur-[90px]" />
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-accent text-primary"><PackagePlus className="h-8 w-8" /></span>
            <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-5xl">Ready to start <span className="text-accent">selling?</span></h2>
            <p className="mx-auto mt-4 max-w-xl text-sm text-white/70 sm:text-base">Create your seller account now, or log in if you already have one.</p>
            <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <CtaButton isSeller={isSeller} />
              {!isSeller && (
                <Link to={SELLER_LOGIN} className="inline-flex items-center justify-center gap-2 rounded-full border border-white/25 px-7 py-3.5 text-sm font-bold transition hover:bg-white/10">
                  <LogIn className="h-4 w-4" /> Seller login
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default SellOnAvgMart;
