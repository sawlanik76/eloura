import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';

export interface SearchableSelectOption {
  value: string;
  label: string;
  subLabel?: string;
}

interface SearchableSelectProps {
  id?: string;
  label: string;
  value: string;
  options: SearchableSelectOption[];
  placeholder: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string | null;
  badgeText?: string | null;
  emptyMessage?: string;
  onChange: (value: string) => void;
}

export function SearchableSelect({
  id,
  label,
  value,
  options,
  placeholder,
  searchPlaceholder = 'Type to search...',
  disabled = false,
  required = false,
  error,
  badgeText,
  emptyMessage = 'No matching options found.',
  onChange,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIndex, setHighlightIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value.toLowerCase() === value.toLowerCase()),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.subLabel ? opt.subLabel.toLowerCase().includes(q) : false)
    );
  }, [options, query]);

  useEffect(() => {
    setHighlightIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (open) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 10);
    } else {
      setQuery('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open]);

  const handleSelect = (optValue: string) => {
    onChange(optValue);
    setOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((idx) => Math.min(filteredOptions.length - 1, idx + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((idx) => Math.max(0, idx - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredOptions[highlightIndex];
      if (target) handleSelect(target.value);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-label font-semibold text-on-surface">
          {label}
          {required && <span className="text-primary ml-0.5">*</span>}
        </label>
        {badgeText && (
          <span className="text-[11px] font-medium text-success flex items-center gap-1">
            <span className="material-symbols-outlined text-[13px]">check_circle</span>
            <span>{badgeText}</span>
          </span>
        )}
      </div>

      {/* Hidden input to participate in native form validation if needed */}
      {required && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          value={value}
          onChange={() => {}}
          required
          className="sr-only"
        />
      )}

      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={`w-full min-h-[48px] px-3.5 py-2 rounded-md bg-surface border text-left text-sm flex items-center justify-between gap-2 transition-colors ${
          disabled
            ? 'opacity-60 cursor-not-allowed bg-surface-container border-outline-variant'
            : error
              ? 'border-error focus:outline-none cursor-pointer'
              : open
                ? 'border-primary ring-1 ring-primary/20 cursor-pointer'
                : 'border-outline-variant hover:border-primary/60 cursor-pointer'
        }`}
      >
        <span className={`truncate ${selectedOption || value ? 'text-on-surface font-medium' : 'text-outline'}`}>
          {selectedOption?.label || value || placeholder}
        </span>
        <span
          className={`material-symbols-outlined text-[20px] text-on-surface-variant shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        >
          expand_more
        </span>
      </button>

      {error && <p className="text-xs text-error font-medium">{error}</p>}

      {open && !disabled && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+4px)] z-40 bg-surface rounded-md border border-outline-variant shadow-[0_12px_32px_-4px_rgba(43,43,43,0.16)] overflow-hidden"
        >
          <div className="p-2 border-b border-outline-variant bg-surface-warm flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-outline shrink-0">search</span>
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={searchPlaceholder}
              className="w-full bg-transparent text-sm text-on-surface placeholder:text-outline focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-outline hover:text-on-surface cursor-pointer"
                aria-label="Clear search"
              >
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            )}
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-outline-variant/50">
            {filteredOptions.length === 0 ? (
              <div className="px-3.5 py-4 text-xs text-on-surface-variant text-center">{emptyMessage}</div>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = opt.value.toLowerCase() === value.toLowerCase();
                const isHighlighted = idx === highlightIndex;
                return (
                  <button
                    key={`${opt.value}-${idx}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightIndex(idx)}
                    onClick={() => handleSelect(opt.value)}
                    className={`w-full min-h-[44px] px-3.5 py-2 text-left text-sm flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-primary/10 text-primary font-semibold'
                        : isHighlighted
                          ? 'bg-surface-warm text-on-surface'
                          : 'bg-surface text-on-surface hover:bg-surface-warm'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{opt.label}</div>
                      {opt.subLabel && (
                        <div className="text-[11px] text-on-surface-variant truncate">{opt.subLabel}</div>
                      )}
                    </div>
                    {isSelected && (
                      <span className="material-symbols-outlined text-[18px] text-primary shrink-0">check</span>
                    )}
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
