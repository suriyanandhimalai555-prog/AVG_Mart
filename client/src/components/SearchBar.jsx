import React, { useState, useEffect, useRef, useMemo, useDeferredValue } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { Search, X, Clock, ArrowUpRight, LayoutGrid } from "lucide-react";
import useProducts from "../hooks/useProducts";
import { getPrices, mainImage, rupee } from "../utils/product";
import { catUrl, productSub } from "../utils/catRoutes";

const RECENT_KEY = "recentSearches";
const readRecent = () => {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch { return []; }
};

const clean = (v) => String(v || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

// true when two words differ by one letter (handles small typos like "shmpoo")
const oneTypo = (a, b) => {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return [[1, 1], [1, 0], [0, 1]].some(([x, y]) => a.slice(i + x) === b.slice(i + y));
};

// higher score = more related. 0 = not related
const scoreWord = (word, name, group) => {
  const nameWords = name.split(" ");
  const groupWords = group.split(" ");
  if (nameWords.some((w) => w.startsWith(word))) return 10;
  if (word.length > 2 && name.includes(word)) return 6;
  if (groupWords.some((w) => w.startsWith(word))) return 4;
  if (word.length > 3 && [...nameWords, ...groupWords].some((w) => [w, w.slice(0, word.length), w.slice(0, word.length + 1)].some((part) => oneTypo(word, part)))) return 2;
  return 0;
};

const findMatches = (products, query) => {
  const q = clean(query);
  const words = q.split(" ");
  const ranked = products
    .map((product) => {
      const name = clean(product.name);
      const group = clean(`${product.category} ${productSub(product) || ""}`);
      const scores = words.map((w) => scoreWord(w, name, group));
      if (scores.includes(0)) return { product, score: 0 }; // every typed word must match
      const weak = scores.some((s) => s === 6 || s === 2); // middle-of-word or typo match
      return { product, weak, score: scores.reduce((a, b) => a + b, 0) + (name.startsWith(q) ? 20 : 0) };
    })
    .filter((m) => m.score > 0);

  // show loose matches only when there is no proper match
  const hasProper = ranked.some((m) => !m.weak);
  const matches = ranked
    .filter((m) => !hasProper || !m.weak)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((m) => m.product);

  const similar = matches.length > 0 && matches.length < 4
    ? products.filter((p) => p.category === matches[0].category && !matches.includes(p)).slice(0, 4 - matches.length)
    : [];

  return { matches, similar };
};

const Highlight = ({ text, query }) => {
  const words = clean(query).split(" ").filter(Boolean);
  if (!words.length) return text;
  const pattern = new RegExp(`(${words.join("|")})`, "gi");
  return text.split(pattern).map((part, i) =>
    words.includes(part.toLowerCase()) ? <mark key={i} className="bg-transparent font-black text-primary">{part}</mark> : part
  );
};

const Title = ({ children }) => (
  <p className="px-4 pb-1.5 pt-3 text-[10px] font-black uppercase tracking-widest text-gray-400">{children}</p>
);

// Mounted only while the box is open, so products load only when needed
const Suggestions = ({ query, categories, recent, active, itemsRef, onProduct, onTerm, onCategory, onClearRecent }) => {
  const { products, loading } = useProducts();
  const term = useDeferredValue(query.trim());
  const { matches, similar } = useMemo(
    () => (clean(term) ? findMatches(products || [], term) : { matches: [], similar: [] }),
    [products, term]
  );
  const list = [...matches, ...similar];
  itemsRef.current = list;

  const row = (product, index) => {
    const { mrp, price, off } = getPrices(product);
    return (
      <button
        key={product.id}
        type="button"
        onClick={() => onProduct(product)}
        style={{ animationDelay: `${index * 35}ms` }}
        className={`sg-row group flex w-full cursor-pointer items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-primary-soft ${active === index ? "bg-primary-soft" : ""}`}
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-gray-100 bg-white p-1">
          <img src={mainImage(product)} alt="" loading="lazy" className="h-full w-full object-contain" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-gray-800"><Highlight text={product.name || ""} query={term} /></span>
          <span className="block truncate text-[11px] capitalize text-gray-400">in {productSub(product) || product.category}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-sm font-black text-primary">{rupee(price)}</span>
          {off > 0 && <span className="block text-[10px] text-gray-400 line-through">{rupee(mrp)}</span>}
        </span>
        <ArrowUpRight className="hidden h-4 w-4 shrink-0 text-gray-300 group-hover:text-accent sm:block" />
      </button>
    );
  };

  const chips = (
    <div className="flex flex-wrap gap-2 px-4 pb-4 pt-1">
      {categories.slice(0, 8).map((c) => (
        <button key={c.id} type="button" onClick={() => onCategory(c)} className="flex cursor-pointer items-center gap-1.5 rounded-full border border-gray-200 px-3 py-1.5 text-xs font-bold capitalize text-primary hover:border-accent hover:bg-accent/10">
          <LayoutGrid className="h-3 w-3 text-accent" /> {c.name}
        </button>
      ))}
    </div>
  );

  if (!clean(term)) {
    return (
      <>
        {recent.length > 0 && (
          <>
            <div className="flex items-center justify-between pr-4">
              <Title>Recent searches</Title>
              <button type="button" onClick={onClearRecent} className="cursor-pointer pt-1.5 text-[11px] font-bold text-gray-400 hover:text-rose-600">Clear</button>
            </div>
            {recent.map((r) => (
              <button key={r} type="button" onClick={() => onTerm(r)} className="flex w-full cursor-pointer items-center gap-3 px-4 py-2 text-left text-sm font-medium text-gray-700 hover:bg-primary-soft">
                <Clock className="h-4 w-4 text-gray-300" /> {r}
              </button>
            ))}
          </>
        )}
        <Title>Shop by category</Title>
        {chips}
      </>
    );
  }

  if (loading) {
    return (
      <div className="space-y-3 p-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex animate-pulse items-center gap-3">
            <span className="h-12 w-12 rounded-xl bg-gray-100" />
            <span className="flex-1 space-y-2"><span className="block h-3 w-2/3 rounded bg-gray-100" /><span className="block h-2.5 w-1/3 rounded bg-gray-100" /></span>
          </div>
        ))}
      </div>
    );
  }

  if (!list.length) {
    return (
      <>
        <p className="px-4 pt-4 text-sm font-bold text-gray-800">No products found for "{term}"</p>
        <Title>Try these categories</Title>
        {chips}
      </>
    );
  }

  return (
    <>
      <Title>Products</Title>
      {matches.map((p, i) => row(p, i))}
      {similar.length > 0 && <Title>You may also like</Title>}
      {similar.map((p, i) => row(p, matches.length + i))}
      <button type="button" onClick={() => onTerm(term)} className="mt-1 flex w-full cursor-pointer items-center justify-center gap-2 border-t border-gray-100 py-3 text-xs font-black text-primary hover:bg-accent/10">
        <Search className="h-3.5 w-3.5 text-accent" /> See all results for "{term}"
      </button>
    </>
  );
};

const SearchBar = ({ categories = [] }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [recent, setRecent] = useState(readRecent);
  const boxRef = useRef(null);
  const inputRef = useRef(null);
  const itemsRef = useRef([]);

  useEffect(() => {
    setQuery(searchParams.get("search") || "");
    setOpen(false);
  }, [location.pathname, searchParams]);

  useEffect(() => {
    const outside = (e) => { if (!boxRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);

  const close = () => {
    setOpen(false);
    setActive(-1);
    inputRef.current?.blur();
  };

  const remember = (term) => {
    const next = [term, ...recent.filter((r) => r.toLowerCase() !== term.toLowerCase())].slice(0, 5);
    setRecent(next);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  };

  const search = (value) => {
    const term = value.trim();
    const params = new URLSearchParams();
    if (term) {
      params.set("search", term);
      remember(term);
    }
    setQuery(term);
    close();
    navigate(`/allproducts?${params.toString()}`);
  };

  const openProduct = (product) => {
    if (query.trim()) remember(query.trim());
    close();
    navigate(`/product/${product.id}`);
  };

  const handleKeyDown = (e) => {
    const count = itemsRef.current.length;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowDown" && count) { e.preventDefault(); setOpen(true); setActive((a) => (a + 1) % count); }
    else if (e.key === "ArrowUp" && count) { e.preventDefault(); setActive((a) => (a <= 0 ? count - 1 : a - 1)); }
    else if (e.key === "Enter" && open && itemsRef.current[active]) { e.preventDefault(); openProduct(itemsRef.current[active]); }
  };

  return (
    <div ref={boxRef} className="relative order-last w-full md:order-none md:w-auto md:flex-1">
      <style>{`
        @keyframes sg-drop { from { opacity: 0; transform: translateY(-8px) scale(.98); } to { opacity: 1; transform: none; } }
        @keyframes sg-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
        .sg-drop { animation: sg-drop .22s ease-out; }
        .sg-row { animation: sg-in .25s ease-out backwards; }
        @media (prefers-reduced-motion: reduce) { .sg-drop, .sg-row { animation: none; } }
      `}</style>

      <form onSubmit={(e) => { e.preventDefault(); search(query); }} className="flex w-full items-center rounded-2xl bg-white p-1 pl-3.5 focus-within:ring-4 focus-within:ring-accent/50">
        <Search className="h-4 w-4 shrink-0 text-gray-400" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(-1); }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          autoComplete="off"
          enterKeyHint="search"
          aria-label="Search products"
          placeholder="Search products, groceries & essentials..."
          className="min-w-0 flex-1 bg-transparent px-2.5 text-sm font-medium text-gray-900 placeholder-gray-400 outline-none"
        />
        {query && (
          <button type="button" onClick={() => { setQuery(""); setActive(-1); inputRef.current?.focus(); }} aria-label="Clear search" className="cursor-pointer p-1 text-gray-400">
            <X className="h-4 w-4" />
          </button>
        )}
        <button type="submit" aria-label="Search" className="cursor-pointer rounded-xl bg-accent px-3 py-2 text-xs font-black text-gray-900 hover:opacity-90 md:px-5">
          <Search className="h-4 w-4 md:hidden" />
          <span className="hidden md:inline">Search</span>
        </button>
      </form>

      {open && (
        <div className="sg-drop absolute left-0 right-0 top-full z-50 mt-2 max-h-[60vh] overflow-y-auto overscroll-contain rounded-2xl bg-white text-left shadow-2xl ring-1 ring-black/5 md:max-h-[70vh]">
          <Suggestions
            query={query}
            categories={categories}
            recent={recent}
            active={active}
            itemsRef={itemsRef}
            onProduct={openProduct}
            onTerm={search}
            onCategory={(c) => { close(); navigate(catUrl(c)); }}
            onClearRecent={() => { setRecent([]); localStorage.removeItem(RECENT_KEY); }}
          />
        </div>
      )}
    </div>
  );
};

export default SearchBar;
