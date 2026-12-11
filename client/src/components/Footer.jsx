import React, { useState } from "react";
import { Link } from "react-router-dom";
import { FaArrowUp, FaGooglePlay } from "react-icons/fa";
import { ArrowUpRight, ChevronDown, Store } from "lucide-react";
import Logo from "../assets/logo.png";

const PLAY_URL = "https://play.google.com/store/apps/details?id=com.avg.avgmart&pcampaignid=web_share";

const LINKS = [
  {
    title: "Company",
    items: [
      ["About Us", "/about"],
      ["All Products", "/allproducts"],
      ["Terms & Conditions", "/terms-and-conditions"],
      ["Privacy Policy", "/privacy-policy"],
    ],
  },
  {
    title: "Support",
    items: [
      ["My Orders", "/orders"],
      ["Cart", "/cart"],
      ["Profile", "/profile"],
      ["Shipping Policy", "/shipping-policy"],
    ],
  },
  {
    title: "Sell with us",
    items: [
      ["Sell on AVG MART", "/sell"],
      ["Register as seller", "/seller/signup"],
      ["Seller login", "/seller/login"],
    ],
  },
];

const Footer = () => {
  const isLoggedIn = !!localStorage.getItem("token");
  const [openGroup, setOpenGroup] = useState(null);

  return (
    <footer className="bg-cream px-2 pt-8 pb-20 md:px-3 md:pb-3 md:pt-10">
      <div className="relative isolate overflow-hidden rounded-[28px] bg-primary px-5 pt-9 text-white md:rounded-[36px] md:px-8 md:pt-16 lg:px-16">
        <div className="pointer-events-none absolute -right-32 -top-32 -z-10 h-96 w-96 rounded-full bg-accent/25 blur-[110px]" />
        <p aria-hidden="true" className="pointer-events-none absolute -bottom-[2vw] left-0 -z-10 w-full select-none whitespace-nowrap text-center text-[16vw] font-black leading-none tracking-tighter text-white/[0.05]">
          AVG MART
        </p>

        <div className="mx-auto max-w-7xl">
          {/* Headline + CTA */}
          <div className="flex flex-col items-center gap-6 border-b border-white/10 pb-8 text-center md:flex-row md:flex-wrap md:items-end md:justify-between md:gap-8 md:pb-14 md:text-left">
            <h2 className="text-3xl font-extrabold leading-[1.15] tracking-tight md:text-4xl lg:text-6xl">
              Shop your <span className="text-accent">needs</span>
              <br />
              with AVG MART.
            </h2>
            <Link to={isLoggedIn ? "/allproducts" : "/signup"} className="group flex w-full items-center justify-between gap-5 rounded-full bg-white py-1.5 pl-6 pr-1.5 text-sm font-bold text-primary md:w-auto md:py-2 md:pl-7 md:pr-2">
              {isLoggedIn ? "Start shopping" : "Create your account"}
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent transition group-hover:rotate-45">
                <ArrowUpRight className="h-5 w-5" />
              </span>
            </Link>
          </div>

          <div className="flex flex-col gap-6 py-8 md:grid md:grid-cols-2 md:gap-10 md:py-14 lg:grid-cols-[1fr_1.7fr_1fr]">
            {/* Brand */}
            <div className="order-4 flex flex-col items-center text-center md:order-none md:items-start md:text-left">
              <Link to="/" className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white p-2 md:h-14 md:w-14 md:p-2.5">
                  <img src={Logo} alt="" className="h-full w-full object-contain" />
                </span>
                <span className="text-xl font-black tracking-tight md:text-2xl">AVG <span className="text-accent">MART</span></span>
              </Link>
              <p className="mt-3 max-w-sm text-xs leading-relaxed text-white/60 md:mt-5 md:text-sm">
                Your one-stop destination for fresh items, essential groceries, electronics and daily lifestyle needs.
              </p>
            </div>

            {/* Links: tap to open on mobile */}
            <div className="order-3 md:order-none md:col-span-2 md:grid md:grid-cols-3 md:gap-6 lg:col-span-1">
              {LINKS.map((group) => {
                const open = openGroup === group.title;
                return (
                  <div key={group.title} className="border-b border-white/10 md:border-0">
                    <button
                      type="button"
                      onClick={() => setOpenGroup(open ? null : group.title)}
                      aria-expanded={open}
                      className="flex w-full items-center justify-between py-4 text-xs font-bold uppercase tracking-[0.2em] text-white/70 md:hidden"
                    >
                      {group.title}
                      <ChevronDown className={`h-4 w-4 text-accent transition ${open ? "rotate-180" : ""}`} />
                    </button>
                    <h3 className="mb-5 hidden text-xs font-bold uppercase tracking-[0.2em] text-white/40 md:block">{group.title}</h3>
                    <ul className={`${open ? "grid" : "hidden"} grid-cols-2 gap-x-4 gap-y-3.5 pb-5 md:block md:space-y-3.5 md:pb-0`}>
                      {group.items.map(([name, path]) => (
                        <li key={path}>
                          <Link to={path} className="text-sm font-semibold text-white/85 transition hover:text-accent">{name}</Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>

            {/* Seller CTA + App download */}
            <div className="order-1 space-y-4 md:order-none md:col-span-2 lg:col-span-1">
              {/* <div className="rounded-3xl border border-accent/30 bg-accent/10 p-5 text-center md:p-6 md:text-left">
                <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary md:mx-0"><Store className="h-5 w-5" /></span>
                <h3 className="mt-3 text-lg font-extrabold md:text-xl">Sell your <span className="text-accent">products</span></h3>
                <p className="mt-1 text-xs leading-relaxed text-white/65 md:mt-2 md:text-sm">Open your store on AVG MART in a few simple steps.</p>
                <div className="mt-4 flex flex-col gap-2.5 sm:flex-row md:flex-wrap">
                  <Link to="/seller/signup" className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-extrabold text-primary transition hover:brightness-95">
                    Register as seller
                  </Link>
                  <Link to="/sell" className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/20 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-white/10">
                    How it works <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </div>
                <p className="mt-3 text-xs text-white/55">
                  Already a seller? <Link to="/seller/login" className="font-bold text-accent hover:underline">Seller login</Link>
                </p>
              </div> */}

              <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-5 text-center md:p-6 md:text-left">
                <h3 className="text-lg font-extrabold md:text-xl">Download our <span className="text-accent">app</span></h3>
                <p className="mt-1 text-xs leading-relaxed text-white/60 md:mt-2 md:text-sm">Shop groceries and essentials right from your phone.</p>
                <a
                  href={PLAY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 flex w-full items-center justify-center gap-3 rounded-2xl bg-accent px-6 py-3 text-primary transition hover:brightness-95 md:mt-5 md:inline-flex md:w-auto"
                >
                  <FaGooglePlay className="text-2xl" />
                  <span className="text-left leading-tight">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider">Get it on</span>
                    <span className="block text-base font-extrabold">Google Play</span>
                  </span>
                </a>
              </div>
            </div>
          </div>

          {/* Bottom bar */}
          <div className="flex flex-col-reverse items-center gap-4 border-t border-white/10 py-6 text-center text-xs text-white/55 md:flex-row md:flex-wrap md:justify-between md:py-7">
            <div className="flex flex-col items-center gap-3 md:flex-row md:flex-wrap md:gap-8">
              <p>© {new Date().getFullYear()} AVG MART. All rights reserved.</p>
              <Link to="/privacy-policy" className="hidden hover:text-white md:block">Privacy Policy</Link>
              <Link to="/terms-and-conditions" className="hidden hover:text-white md:block">Terms & Conditions</Link>
              <Link to="/sell" className="hidden hover:text-white md:block">Sell on AVG MART</Link>
            </div>
            <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="flex cursor-pointer items-center gap-3 rounded-full border border-white/15 py-1.5 pl-5 pr-1.5 font-bold hover:bg-white/10">
              Back to top
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10"><FaArrowUp /></span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
