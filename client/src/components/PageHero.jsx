import React from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronRight } from 'lucide-react'

const STEPS = ['Cart', 'Checkout', 'Done']

const PageHero = ({ crumb, title, highlight, subtitle, step, width = 'max-w-6xl', children }) => (
  <section className="relative isolate overflow-hidden bg-primary pb-24 pt-8 text-white">
    <div className="pointer-events-none absolute -right-16 -top-28 -z-10 h-72 w-72 rounded-full border-[44px] border-accent/15" />
    <div className="pointer-events-none absolute -bottom-24 left-1/3 -z-10 h-56 w-56 rounded-full bg-accent/20 blur-3xl" />

    <div className={`${width} mx-auto flex flex-col gap-5 px-4 md:flex-row md:items-end md:justify-between`}>
      <div className="min-w-0">
        <nav className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-white/60">
          <Link to="/" className="hover:text-white">Home</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="truncate text-accent">{crumb}</span>
        </nav>
        <h1 className="text-3xl font-black tracking-tight md:text-5xl">{title} <span className="text-accent">{highlight}</span></h1>
        {subtitle && <p className="mt-2 text-sm text-white/70">{subtitle}</p>}
      </div>

      {step && (
        <ol className="flex items-center gap-2">
          {STEPS.map((label, i) => (
            <li key={label} className="flex items-center gap-2">
              {i > 0 && <span className={`h-0.5 w-6 sm:w-10 ${i < step ? 'bg-accent' : 'bg-white/20'}`} />}
              <span className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-black ${i < step ? 'bg-accent text-primary' : 'border border-white/30 text-white/60'}`}>
                {i + 1 < step ? <Check className="h-4 w-4" /> : i + 1}
              </span>
              <span className="hidden text-xs font-bold sm:block">{label}</span>
            </li>
          ))}
        </ol>
      )}
      {children}
    </div>
  </section>
)
export default PageHero
