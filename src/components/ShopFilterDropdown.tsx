import { useEffect, useRef, useState } from 'react';

export interface FilterDropdownOption {
  value: string;
  label: string;
  colorHex?: string;
  count?: number;
}

interface ShopFilterDropdownProps {
  ariaLabel: string;
  value: string;
  onChange: (value: string) => void;
  options: FilterDropdownOption[];
  placeholder: string;
  showSwatchClusterWhenEmpty?: boolean;
  searchable?: boolean;
  className?: string;
}

export function ShopFilterDropdown({
  ariaLabel,
  value,
  onChange,
  options,
  placeholder,
  showSwatchClusterWhenEmpty = false,
  searchable = false,
  className = '',
}: ShopFilterDropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const selected = options.find((opt) => opt.value === value);
  const isFiltered = Boolean(value && selected && selected.value !== '');

  const filteredOptions = query.trim()
    ? options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()))
    : options;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery('');
        }}
        className={`w-full min-h-[42px] px-3 py-2 rounded-sm border text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
          open || isFiltered
            ? 'bg-surface border-primary text-on-surface shadow-xs'
            : 'bg-surface border-outline-variant text-on-surface hover:border-primary/60'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {selected?.colorHex ? (
            <span
              className="w-4 h-4 rounded-full border border-charcoal/25 shrink-0 shadow-2xs"
              style={{ backgroundColor: selected.colorHex }}
              aria-hidden="true"
            />
          ) : showSwatchClusterWhenEmpty ? (
            <span className="inline-flex items-center -space-x-1 shrink-0" aria-hidden="true">
              <span className="w-3.5 h-3.5 rounded-full border border-charcoal/25 bg-[#F5EFE6]" />
              <span className="w-3.5 h-3.5 rounded-full border border-charcoal/25 bg-[#7B1E2B]" />
              <span className="w-3.5 h-3.5 rounded-full border border-charcoal/25 bg-[#C59B43]" />
            </span>
          ) : null}
          <span className="truncate font-semibold">
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <span
          className={`material-symbols-outlined text-[18px] text-on-surface-variant shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-primary' : ''
          }`}
          aria-hidden="true"
        >
          expand_more
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 right-0 mt-1.5 min-w-[210px] bg-surface border border-outline-variant rounded-md shadow-xl z-40 overflow-hidden"
        >
          {searchable && options.length > 5 && (
            <div className="p-2 border-b border-outline-variant bg-surface-warm">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search..."
                autoFocus
                className="w-full px-2.5 py-1.5 rounded-sm bg-surface border border-outline-variant text-xs focus:border-primary outline-none"
              />
            </div>
          )}

          <div className="max-h-64 overflow-y-auto py-1 divide-y divide-outline-variant/40">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-3 text-xs text-on-surface-variant text-center">No matching option</div>
            ) : (
              filteredOptions.map((opt) => {
                const active = opt.value === value;
                return (
                  <button
                    key={opt.value || '__all__'}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-primary/10 text-primary font-semibold'
                        : 'text-on-surface hover:bg-surface-warm'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {opt.colorHex ? (
                        <span
                          className="w-4 h-4 rounded-full border border-charcoal/25 shrink-0 shadow-2xs"
                          style={{ backgroundColor: opt.colorHex }}
                          aria-hidden="true"
                        />
                      ) : opt.value === '' && showSwatchClusterWhenEmpty ? (
                        <span className="inline-flex items-center -space-x-1 shrink-0" aria-hidden="true">
                          <span className="w-3.5 h-3.5 rounded-full border border-charcoal/25 bg-[#F5EFE6]" />
                          <span className="w-3.5 h-3.5 rounded-full border border-charcoal/25 bg-[#7B1E2B]" />
                          <span className="w-3.5 h-3.5 rounded-full border border-charcoal/25 bg-[#C59B43]" />
                        </span>
                      ) : null}
                      <span className="truncate">{opt.label}</span>
                    </span>

                    <span className="flex items-center gap-1.5 shrink-0">
                      {typeof opt.count === 'number' && (
                        <span className="text-[11px] text-on-surface-variant tabular-nums">({opt.count})</span>
                      )}
                      {active && (
                        <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
                          check
                        </span>
                      )}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
