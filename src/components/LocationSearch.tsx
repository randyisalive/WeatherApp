import { useEffect, useId, useState } from "react";
import {
  Box,
  CircularProgress,
  ClickAwayListener,
  IconButton,
  InputBase,
  List,
  ListItemButton,
  ListSubheader,
  Paper,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import LocationOnRoundedIcon from "@mui/icons-material/LocationOnRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import type { Location } from "../types/weather";
import { POPULAR_LOCATIONS, searchLocations } from "../services/geocoding";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { MONO_FONT, resolveWeatherTokens } from "../theme/weatherTheme";

interface LocationSearchProps {
  onSelect: (location: Location) => void;
}

export function LocationSearch({ onSelect }: LocationSearchProps) {
  const theme = useTheme();
  const tokens = resolveWeatherTokens(theme);
  const inputId = useId();
  const listboxId = useId();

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
    <ClickAwayListener onClickAway={() => setIsOpen(false)}>
      <Box
        sx={{
          position: "relative",
          flex: 1,
          maxWidth: 420,
          minWidth: 180,
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            height: 40,
            px: 1.75,
            borderRadius: 999,
            border: `1px solid ${tokens.surfaceBorder}`,
            backgroundColor: tokens.surface,
            backdropFilter: "blur(14px)",
            WebkitBackdropFilter: "blur(14px)",
            transition: "border-color 150ms ease, background-color 150ms ease",
            "&:focus-within": {
              borderColor: tokens.surfaceBorderStrong,
              backgroundColor: tokens.surfaceStrong,
            },
          }}
        >
          <SearchRoundedIcon
            sx={{ fontSize: 18, color: tokens.textMuted, flexShrink: 0 }}
            aria-hidden="true"
          />
          <Box
            component="label"
            htmlFor={inputId}
            sx={{
              position: "absolute",
              width: 1,
              height: 1,
              overflow: "hidden",
              clip: "rect(0 0 0 0)",
            }}
          >
            Search city, postal code, airport, or coordinates
          </Box>
          <InputBase
            id={inputId}
            fullWidth
            placeholder="Search city, postal code, or lat,lon..."
            value={query}
            onFocus={() => setIsOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onKeyDown={handleKeyDown}
            inputProps={{
              role: "combobox",
              "aria-expanded": isOpen,
              "aria-controls": listboxId,
              "aria-autocomplete": "list",
            }}
            sx={{
              color: tokens.textPrimary,
              fontSize: "0.9rem",
              "& input::placeholder": {
                color: tokens.textMuted,
                opacity: 1,
              },
            }}
          />
          {isSearching && (
            <CircularProgress size={14} sx={{ color: tokens.textMuted }} aria-hidden="true" />
          )}
          {query && (
            <IconButton
              size="small"
              aria-label="Clear search"
              onClick={() => {
                setQuery("");
                setResults(POPULAR_LOCATIONS);
              }}
              sx={{
                p: 0.25,
                color: tokens.textMuted,
                "&:hover": { color: tokens.textPrimary },
              }}
            >
              <CloseRoundedIcon sx={{ fontSize: 16 }} />
            </IconButton>
          )}
        </Box>

        {isOpen && (
          <Paper
            elevation={8}
            sx={{
              position: "absolute",
              top: "calc(100% + 8px)",
              left: 0,
              right: 0,
              backgroundColor: tokens.popoverBg,
              border: `1px solid ${tokens.popoverBorder}`,
              borderRadius: "18px",
              boxShadow: tokens.shadowPopover,
              color: tokens.popoverText,
              overflowY: "auto",
              maxHeight: 340,
              zIndex: 50,
            }}
          >
            <List
              id={listboxId}
              role="listbox"
              dense
              sx={{ p: 0.7 }}
              subheader={
                <ListSubheader
                  role="presentation"
                  disableSticky
                  sx={{
                    backgroundColor: "transparent",
                    color: tokens.popoverMuted,
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                    lineHeight: 2.4,
                    px: 1.4,
                  }}
                >
                  {query.trim() ? "Matching Locations" : "Popular Destinations"}
                </ListSubheader>
              }
            >
              {searchError && (
                <Typography
                  role="presentation"
                  sx={{ px: 1.5, py: 1.25, fontSize: "0.84rem", color: "#fca5a5" }}
                >
                  {searchError}
                </Typography>
              )}
              {!searchError && !isSearching && results.length === 0 && (
                <Typography
                  role="presentation"
                  sx={{ px: 1.5, py: 1.25, fontSize: "0.84rem", color: tokens.popoverMuted }}
                >
                  No locations found for &ldquo;{query.trim()}&rdquo;.
                </Typography>
              )}
              {results.map((item, idx) => (
                <ListItemButton
                  key={item.id}
                  role="option"
                  selected={idx === activeIndex}
                  aria-selected={idx === activeIndex}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(item);
                  }}
                  sx={{
                    borderRadius: "8px",
                    justifyContent: "space-between",
                    gap: 1.5,
                    px: 1.5,
                    py: 1,
                    "&.Mui-selected, &:hover": {
                      backgroundColor: "rgba(125, 211, 252, 0.16)",
                    },
                    "&.Mui-selected:hover": {
                      backgroundColor: "rgba(125, 211, 252, 0.22)",
                    },
                  }}
                >
                  <Box sx={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                    <Typography
                      component="span"
                      sx={{
                        fontSize: "0.9rem",
                        fontWeight: 600,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 0.5,
                      }}
                    >
                      <LocationOnRoundedIcon
                        sx={{ fontSize: 14, opacity: 0.7 }}
                        aria-hidden="true"
                      />
                      {item.name}
                    </Typography>
                    <Typography
                      component="span"
                      sx={{ fontSize: "0.76rem", color: tokens.popoverMuted }}
                    >
                      {[item.region, item.country].filter(Boolean).join(", ")}
                    </Typography>
                  </Box>
                  <Typography
                    component="span"
                    sx={{
                      fontSize: "0.72rem",
                      fontFamily: MONO_FONT,
                      color: tokens.popoverMuted,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {item.lat.toFixed(2)}, {item.lon.toFixed(2)}
                  </Typography>
                </ListItemButton>
              ))}
            </List>
          </Paper>
        )}
      </Box>
    </ClickAwayListener>
  );
}
