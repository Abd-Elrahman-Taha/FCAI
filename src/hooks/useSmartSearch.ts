import { useEffect, useMemo, useRef } from 'react';

interface UseSmartSearchOptions<T> {
  /** Currently loaded rows from the backend */
  items: T[];
  /** Current text in the search input */
  query: string;
  /** Returns true if an item matches the lowercased query on the client side */
  clientFilter: (item: T, normalizedQuery: string) => boolean;
  /**
   * Callback to query the server.
   * Called ONLY on word completion (space after a word), calm typing pause (debounceMs),
   * or clearing back to empty — NEVER on every single character!
   */
  onServerSearch: (committedQuery: string) => void;
  /** Minimum characters before auto-triggering a server search (default: 2) */
  minChars?: number;
  /** Calm pause after typing stops before sending a server search (default: 700ms) */
  debounceMs?: number;
}

/**
 * Dual-layer search hook designed to protect backend servers from per-keystroke request storms:
 * 1. Filters currently loaded rows instantaneously on the client side (0 network requests).
 * 2. Sends a server request only per completed word (trailing space) or after a calm pause,
 *    and deduplicates identical normalized queries so the server is never spammed.
 */
export function useSmartSearch<T>({
  items,
  query,
  clientFilter,
  onServerSearch,
  minChars = 2,
  debounceMs = 700,
}: UseSmartSearchOptions<T>) {
  const onServerSearchRef = useRef(onServerSearch);
  useEffect(() => {
    onServerSearchRef.current = onServerSearch;
  }, [onServerSearch]);

  // Track last query sent to server to avoid duplicate or initial mount requests
  const lastSentQueryRef = useRef<string>('');
  const isFirstRenderRef = useRef<boolean>(true);

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }

    const trimmed = query.trim();

    // Case 1: User cleared the search box -> restore full server list once
    if (trimmed === '') {
      if (lastSentQueryRef.current !== '') {
        lastSentQueryRef.current = '';
        onServerSearchRef.current('');
      }
      return;
    }

    // Do not hit the server for a single character — client-side filter handles it immediately
    if (trimmed.length < minChars) {
      return;
    }

    // Already synced this exact trimmed term with the server
    if (trimmed === lastSentQueryRef.current) {
      return;
    }

    // Case 2: Word completed (user pressed Space after typing a word) -> sync immediately per word!
    if (/\s$/.test(query)) {
      lastSentQueryRef.current = trimmed;
      onServerSearchRef.current(trimmed);
      return;
    }

    // Case 3: Calm pause after finishing a word without pressing Space/Enter
    const timer = window.setTimeout(() => {
      if (trimmed !== lastSentQueryRef.current) {
        lastSentQueryRef.current = trimmed;
        onServerSearchRef.current(trimmed);
      }
    }, debounceMs);

    return () => window.clearTimeout(timer);
  }, [query, minChars, debounceMs]);

  /** Call from form onSubmit so manual Enter / Filter button also syncs lastSentQueryRef */
  const triggerImmediateSearch = (explicitQuery?: string) => {
    const trimmed = (explicitQuery ?? query).trim();
    lastSentQueryRef.current = trimmed;
    onServerSearchRef.current(trimmed);
  };

  /** Instant client-side filtered view over currently loaded items */
  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return items;
    return items.filter(item => clientFilter(item, normalized));
  }, [items, query, clientFilter]);

  return { filteredItems, triggerImmediateSearch };
}
