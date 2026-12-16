import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { SafeImage } from './SafeImage';

interface SuggestResponse {
  products: { id: string; name: string; slug: string; basePriceInr: number; subtitle: string; image: string }[];
  categories: { id: string; name: string; slug: string }[];
}

export function SearchModal() {
  const { isSearchOpen, closeSearch } = useStore();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SuggestResponse>({ products: [], categories: [] });
  const navigate = useNavigate();

  useEffect(() => {
    if (!isSearchOpen) return;
    const t = setTimeout(async () => {
      if (!query.trim()) {
        setResults({ products: [], categories: [] });
        return;
      }
      try {
        const res = await apiRequest<SuggestResponse>(`/search/suggest?q=${encodeURIComponent(query.trim())}`);
        setResults(res);
      } catch {
        // ignore
      }
    }, 180);
    return () => clearTimeout(t);
  }, [query, isSearchOpen]);

  if (!isSearchOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    closeSearch();
    navigate(`/shop?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4 bg-charcoal/55" role="dialog" aria-modal="true" aria-label="Search store">
      <div className="fixed inset-0" onClick={closeSearch} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-2xl bg-surface rounded-md border border-outline-variant shadow-2xl p-6 flex flex-col gap-4">
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[22px] text-outline">search</span>
          <input
            autoFocus
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pure merino sweaters, Kullu shawls, jackets, mufflers..."
            className="flex-1 min-h-[48px] px-3 py-2 rounded-md bg-surface-warm border border-outline-variant text-base"
          />
          <button
            type="submit"
            className="min-h-[48px] px-5 rounded-md bg-primary text-on-primary font-label text-sm font-semibold"
          >
            Search
          </button>
          <button
            type="button"
            onClick={closeSearch}
            aria-label="Close search"
            className="min-w-[48px] min-h-[48px] inline-flex items-center justify-center rounded-full hover:bg-surface-warm"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </form>

        {results.categories.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {results.categories.map((c) => (
              <Link
                key={c.id}
                to={`/shop?category=${c.slug}`}
                onClick={closeSearch}
                className="px-3 py-1.5 rounded-sm bg-secondary text-on-secondary text-xs font-semibold hover:bg-surface-container-high"
              >
                {c.name}
              </Link>
            ))}
          </div>
        )}

        {results.products.length > 0 ? (
          <div className="divide-y divide-outline-variant max-h-80 overflow-y-auto">
            {results.products.map((p) => (
              <Link
                key={p.id}
                to={`/product/${p.slug}`}
                onClick={closeSearch}
                className="flex items-center gap-3 py-3 hover:bg-surface-warm px-2 rounded-sm transition-colors"
              >
                <div className="w-12 h-14 rounded-sm overflow-hidden shrink-0 bg-surface-container">
                  <SafeImage src={p.image} alt={p.name} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-title text-sm font-semibold text-on-surface truncate">{p.name}</p>
                  <p className="text-xs text-on-surface-variant truncate">{p.subtitle}</p>
                </div>
                <span className="font-title text-sm font-semibold text-primary tabular-nums">
                  ₹{p.basePriceInr.toLocaleString('en-IN')}
                </span>
              </Link>
            ))}
          </div>
        ) : query.trim().length > 1 ? (
          <p className="text-sm text-on-surface-variant py-4 text-center">
            Press Search to view all results for "{query}"
          </p>
        ) : (
          <div className="text-xs text-on-surface-variant flex flex-wrap gap-3 pt-1">
            <span>Popular:</span>
            {['Kinnaur', 'Pashmina', 'Cardigan', 'Muffler', 'Nehru Jacket'].map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setQuery(term)}
                className="text-primary hover:underline font-medium"
              >
                {term}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
