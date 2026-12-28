import { useEffect, useId, useRef, useState } from "react";
import { Loader2, MapPin, Search, X } from "lucide-react";
import type { Location } from "../types/weather";
import { POPULAR_LOCATIONS, searchLocations } from "../services/geocoding";
import { useDebouncedValue } from "../hooks/useDebouncedValue";

interface LocationSearchProps {
  onSelect: (location: Location) => void;
}

export function LocationSearch({ onSelect }: LocationSearchProps) {
  const inputId = useId();
  const listboxId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [results, setResults] = useState<Location[]>(POPULAR_LOCATIONS);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const debouncedQuery = useDebouncedValue(query, 260);

  useEffect(() => {
    const trimmed = debouncedQuery.trim();
    if (!trimmed) {
      setResults(POPULAR_LOCATIONS);
      setIsSearching(false);
      setSearchError(null);
      setActiveIndex(0);
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);
    setSearchError(null);

    searchLocations(trimmed, controller.signal)
      .then((items) => {
        setResults(items);
        setActiveIndex(0);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setSearchError("Search unavailable. Check your connection.");
        setResults([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsSearching(false);
      });

    return () => controller.abort();
  }, [debouncedQuery]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const choose = (loc: Location) => {
    onSelect(loc);
    setQuery("");
    setIsOpen(false);
    setActiveIndex(0);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      setIsOpen(true);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (results.length ? (prev - 1 + results.length) % results.length : 0));
    } else if (event.key === "Enter" && isOpen && results[activeIndex]) {
      event.preventDefault();
      choose(results[activeIndex]);
    } else if (event.key === "Escape") {
      setIsOpen(false);
    }
  };

  return (
    <div className="search-wrapper" ref={wrapperRef}>
      <div className="search-input-box">
        <Search size={16} aria-hidden="true" style={{ color: "var(--text-muted)", flexShrink: 0 }} />
        <label htmlFor={inputId} className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
          Search city, postal code, airport, or coordinates
        </label>
        <input
          id={inputId}
          type="text"
          className="search-input"
          placeholder="Search city, postal code, or lat,lon..."
          value={query}
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-autocomplete="list"
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
        />
        {isSearching && (
          <Loader2
            size={15}
            aria-hidden="true"
            style={{ color: "var(--text-muted)", animation: "spin 1s linear infinite" }}
          />
        )}
        {query && (
          <button
            type="button"
            className="search-clear"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              setResults(POPULAR_LOCATIONS);
            }}
          >
            <X size={15} />
          </button>
        )}
      </div>

      {isOpen && (
        <ul id={listboxId} role="listbox" className="search-dropdown">
          <li className="search-dropdown-label" role="presentation">
            {query.trim() ? "Matching Locations" : "Popular Destinations"}
          </li>
          {searchError && (
            <li role="presentation" style={{ padding: "0.75rem", fontSize: "0.84rem", color: "#fca5a5" }}>
              {searchError}
            </li>
          )}
          {!searchError && !isSearching && results.length === 0 && (
            <li role="presentation" style={{ padding: "0.75rem", fontSize: "0.84rem", color: "var(--popover-muted)" }}>
              No locations found for &ldquo;{query.trim()}&rdquo;.
            </li>
          )}
          {results.map((item, idx) => (
            <li
              key={item.id}
              role="option"
              aria-selected={idx === activeIndex}
              className={`search-option${idx === activeIndex ? " search-option--active" : ""}`}
              onMouseEnter={() => setActiveIndex(idx)}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(item);
              }}
            >
              <div className="search-option-main">
                <span className="search-option-name">
                  <MapPin size={12} style={{ marginRight: 5, opacity: 0.7, verticalAlign: -1 }} aria-hidden="true" />
                  {item.name}
                </span>
                <span className="search-option-sub">
                  {[item.region, item.country].filter(Boolean).join(", ")}
                </span>
              </div>
              <span className="search-option-coords">
                {item.lat.toFixed(2)}, {item.lon.toFixed(2)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
