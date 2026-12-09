import React from 'react';
import { Mail } from 'lucide-react';
import Navbar from './Navbar';
import Footer from './Footer';
import PageHero from './PageHero';

const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

const LegalLayout = ({ crumb, title, highlight, subtitle, intro, sections, help, children }) => (
    <div className="min-h-screen bg-cream text-gray-900">
        <Navbar />
        <PageHero crumb={crumb} title={title} highlight={highlight} subtitle={subtitle} />

        <main className="relative z-10 mx-auto -mt-16 grid max-w-6xl gap-5 px-4 pb-12 lg:grid-cols-[260px_1fr]">
            <aside className="hidden self-start rounded-3xl bg-white p-4 shadow-lg lg:sticky lg:top-24 lg:block">
                <p className="px-3 pb-2 text-[11px] font-bold uppercase tracking-widest text-gray-400">On this page</p>
                {sections.map((s, i) => (
                    <button key={s.title} onClick={() => scrollTo(`section-${i}`)} className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-bold text-primary hover:bg-primary-soft">
                        <span className="text-accent">{String(i + 1).padStart(2, '0')}</span>
                        {s.title}
                    </button>
                ))}
            </aside>

            <div className="space-y-4">
                <div className="rounded-3xl border-l-4 border-accent bg-white p-6 text-sm font-medium leading-relaxed text-gray-600 shadow-lg sm:p-8">
                    {intro}
                </div>

                {children}

                {sections.map((s, i) => (
                    <section key={s.title} id={`section-${i}`} className="scroll-mt-24 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
                        <h2 className="flex items-center gap-4 text-base font-extrabold text-primary sm:text-lg">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary text-sm text-accent">{i + 1}</span>
                            {s.title}
                        </h2>
                        <ul className="mt-4 space-y-3">
                            {s.points.map((point, j) => (
                                <li key={j} className="flex gap-3 text-sm leading-relaxed text-gray-600">
                                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                                    <span>{point}</span>
                                </li>
                            ))}
                        </ul>
                    </section>
                ))}

                <div className="flex flex-col items-start justify-between gap-4 rounded-3xl bg-primary p-6 text-white sm:flex-row sm:items-center sm:p-8">
                    <div>
                        <h3 className="text-lg font-extrabold">{help.title}</h3>
                        <p className="mt-1 text-sm text-white/65">{help.text}</p>
                    </div>
                    <a href={`mailto:${help.email}`} className="flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-extrabold text-primary hover:brightness-95">
                        <Mail className="h-4 w-4" /> {help.button}
                    </a>
                </div>
            </div>
        </main>

        <Footer />
    </div>
);

export default LegalLayout;
