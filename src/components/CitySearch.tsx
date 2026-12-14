'use client';
import { useEffect, useState } from 'react';
import { searchCity, type Place } from '@/lib/geo';
import { COUNTRIES } from '@/lib/labels';
import { inputClass } from './ui';

export function CitySearch({ value, onChange }: { value: Place | null; onChange: (p: Place) => void }) {
  const [query, setQuery] = useState(value?.name ?? '');
  const [results, setResults] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || query.trim().length < 2) {
      setResults([]);
      return;
    }
    const t = setTimeout(() => {
      searchCity(query)
        .then((r) => {
          setResults(r);
          setError(null);
        })
        .catch((e) => setError(e.message));
    }, 300);
    return () => clearTimeout(t);
  }, [query, open]);

  return (
    <div className="relative">
      <input
        className={inputClass}
        value={query}
        placeholder="Ex. Lyon, Bruxelles, Lausanne, Montréal…"
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        autoComplete="off"
        aria-autocomplete="list"
        aria-label="Ville"
      />
      {value && !open && (
        <p className="mt-1 text-xs text-ink-500">
          {value.name}
          {value.region ? `, ${value.region}` : ''} · {COUNTRIES[value.country] ?? value.country}
        </p>
      )}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      {open && results.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-ink-100 bg-surface shadow-lg" role="listbox">
          {results.map((p, i) => (
            <li key={`${p.name}-${p.lat}-${p.lng}-${i}`}>
              <button
                type="button"
                className="w-full px-4 py-2.5 text-left text-sm hover:bg-plum-50"
                onClick={() => {
                  onChange(p);
                  setQuery(p.name);
                  setOpen(false);
                }}
              >
                <span className="font-medium">{p.name}</span>
                <span className="text-ink-500">
                  {p.region ? ` · ${p.region}` : ''} · {COUNTRIES[p.country] ?? p.country}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
