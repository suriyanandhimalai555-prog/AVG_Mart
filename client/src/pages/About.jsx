import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Check, ShoppingBasket, ShieldCheck, Truck, RotateCcw, Smartphone, Zap } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import PageHero from "../components/PageHero";

const FEATURES = [
  { icon: ShoppingBasket, title: "Everything in one place", text: "Fresh items, essential groceries, electronics and daily lifestyle needs in a single cart." },
  { icon: ShieldCheck, title: "Secure payments", text: "Pay by UPI, cards, net banking or wallets through encrypted payment gateways." },
  { icon: Truck, title: "Doorstep delivery", text: "Your order comes straight to your address, with shipment tracking from our courier partners." },
];

const PROMISES = [
  { icon: RotateCcw, title: "14 days", text: "Return or replacement window" },
  { icon: ShieldCheck, title: "Encrypted", text: "SSL/TLS protected checkout" },
  { icon: Zap, title: "Easy", text: "Quick sign in with Google" },
  { icon: Smartphone, title: "On the go", text: "Android app on Google Play" },
];

const About = () => (
  <div className="min-h-screen bg-cream text-gray-900">
    <Navbar />
    <PageHero crumb="About Us" title="About AVG" highlight="MART" subtitle="Your one-stop destination for daily needs." />

    <main className="relative z-10 mx-auto -mt-16 max-w-6xl space-y-14 px-4 pb-14">
      <div className="grid gap-5 md:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, text }, i) => (
          <div key={title} className="group relative overflow-hidden rounded-3xl bg-white p-7 shadow-lg transition hover:-translate-y-1.5 hover:shadow-xl">
            <span aria-hidden="true" className="absolute -right-2 -top-6 text-8xl font-black text-primary/[0.05]">{i + 1}</span>
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-accent transition group-hover:bg-accent group-hover:text-primary">
              <Icon className="h-6 w-6" />
            </span>
            <h3 className="mt-5 text-lg font-extrabold text-primary">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-gray-500">{text}</p>
          </div>
        ))}
      </div>

      <div className="grid items-center gap-8 lg:grid-cols-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Our story</p>
          <h2 className="mt-3 text-3xl font-black leading-tight tracking-tight text-primary md:text-5xl">
            Daily shopping, made <span className="text-accent">simple.</span>
          </h2>
        </div>
        <div>
          <p className="text-sm leading-relaxed text-gray-600">
            AVG MART was built to make everyday shopping easy. Find what your home needs, add it to your cart, pay securely and track your order until it reaches your door.
          </p>
          <ul className="mt-5 space-y-3">
            {["Clear prices, with offers shown upfront", "Order tracking from your account", "Support whenever you need help"].map((item) => (
              <li key={item} className="flex items-center gap-3 text-sm font-semibold text-primary">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent"><Check className="h-3.5 w-3.5" /></span>
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="relative isolate overflow-hidden rounded-[36px] bg-primary p-8 text-white md:p-12">
        <div className="pointer-events-none absolute -right-20 -top-20 -z-10 h-72 w-72 rounded-full bg-accent/25 blur-[90px]" />
        <div className="grid grid-cols-2 gap-8 lg:grid-cols-4">
          {PROMISES.map(({ icon: Icon, title, text }) => (
            <div key={title}>
              <Icon className="h-6 w-6 text-accent" />
              <p className="mt-3 text-2xl font-black md:text-3xl">{title}</p>
              <p className="mt-1 text-xs text-white/65">{text}</p>
            </div>
          ))}
        </div>
        <Link to="/allproducts" className="group mt-10 inline-flex items-center gap-5 rounded-full bg-white py-2 pl-7 pr-2 text-sm font-bold text-primary">
          Start shopping
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent transition group-hover:rotate-45"><ArrowUpRight className="h-5 w-5" /></span>
        </Link>
      </div>
    </main>

    <Footer />
  </div>
);

export default About;
