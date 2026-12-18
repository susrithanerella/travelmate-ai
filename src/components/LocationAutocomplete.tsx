import React, { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import type { SampleLocation } from '../types/travel';

interface LocationAutocompleteProps {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  locations: SampleLocation[];
  quickSuggestions?: string[];
  onChange: (value: string) => void;
}

export const LocationAutocomplete: React.FC<LocationAutocompleteProps> = ({
  id,
  label,
  value,
  placeholder,
  locations,
  quickSuggestions,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const query = value.trim().toLowerCase();
  const matches = locations.filter(
    (loc) =>
      !query ||
      loc.city.toLowerCase().includes(query) ||
      loc.regionLabel.toLowerCase().includes(query) ||
      loc.fullName.toLowerCase().includes(query)
  );
  const visibleMatches = matches.slice(0, 6);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (fullName: string) => {
    onChange(fullName);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }
    if (!open || visibleMatches.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % visibleMatches.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + visibleMatches.length) % visibleMatches.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = visibleMatches[highlightedIndex];
      if (chosen) handleSelect(chosen.fullName);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <label htmlFor={id} className="block text-sm font-semibold text-[#1F1815] mb-2">
        {label}
      </label>

      <div className="relative">
        <MapPin className="w-4 h-4 text-[#B84A27] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          id={id}
          type="text"
          value={value}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          aria-controls={`${id}-listbox`}
          onFocus={() => {
            setOpen(true);
            setHighlightedIndex(0);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setHighlightedIndex(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#E7D9C6] bg-[#FBF6EE] text-sm sm:text-base text-[#1F1815] focus:outline-none focus:border-[#B84A27] focus:bg-white transition-colors"
        />
      </div>

      {open && visibleMatches.length > 0 && (
        <ul
          id={`${id}-listbox`}
          role="listbox"
          className="absolute z-30 mt-1.5 w-full bg-white border border-[#E7D9C6] rounded-xl shadow-[0_12px_28px_-8px_rgba(88,52,32,0.16)] overflow-hidden divide-y divide-[#F4EADC]"
        >
          {visibleMatches.map((loc, index) => {
            const active = index === highlightedIndex;
            return (
              <li key={loc.id} role="option" aria-selected={active}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                  }}
                  onClick={() => handleSelect(loc.fullName)}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  className={`w-full px-4 py-2.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    active ? 'bg-[#FFF5EB] text-[#94371A]' : 'hover:bg-[#FBF6EE] text-[#1F1815]'
                  }`}
                >
                  <span className="text-sm font-semibold">{loc.city}</span>
                  <span className="text-xs text-[#73645B] truncate">{loc.regionLabel}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {quickSuggestions && quickSuggestions.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="text-[#73645B]">Popular:</span>
          {quickSuggestions.map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => handleSelect(city)}
              className="font-medium text-[#B84A27] hover:text-[#94371A] hover:underline cursor-pointer"
            >
              {city.split(',')[0]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
