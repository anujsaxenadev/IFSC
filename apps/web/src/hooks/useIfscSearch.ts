import { useCallback, useEffect, useRef, useState } from 'react';
import { validateIfsc, type BankDetails } from '@ifsc/shared';
import type { IfscRepository, LookupSource } from '../lib/repository';
import { describeError } from '../lib/messages';

export type SearchStatus = 'idle' | 'invalid' | 'loading' | 'success' | 'error';

export interface SearchState {
  query: string;
  status: SearchStatus;
  result: { data: BankDetails; source: LookupSource } | null;
  fieldError: string | null;
  errorMessage: string | null;
  recent: string[];
}

const RECENT_KEY = 'ifsc.recent.v1';
const RECENT_LIMIT = 5;
const AUTO_SEARCH_DELAY_MS = 300;
const IFSC_LENGTH = 11;

function readRecent(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string').slice(0, RECENT_LIMIT);
  } catch {
    return [];
  }
}

function writeRecent(items: string[]): void {
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(items));
  } catch {
    // Storage can be blocked (private mode). Recent searches are optional.
  }
}

function cleanInput(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, IFSC_LENGTH);
}

function initialQueryFromUrl(): string {
  try {
    const value = new URLSearchParams(window.location.search).get('q') ?? '';
    return cleanInput(value);
  } catch {
    return '';
  }
}

export function useIfscSearch(repository: IfscRepository) {
  const initialQuery = useRef(initialQueryFromUrl());
  const [state, setState] = useState<SearchState>({
    query: initialQuery.current,
    status: 'idle',
    result: null,
    fieldError: null,
    errorMessage: null,
    recent: readRecent(),
  });

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const cancelPending = useCallback(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  useEffect(() => cancelPending, [cancelPending]);

  const runLookup = useCallback(
    async (rawCode: string) => {
      const cleaned = cleanInput(rawCode);
      const validation = validateIfsc(cleaned);
      if (!validation.valid) {
        setState((prev) => ({
          ...prev,
          query: cleaned,
          status: 'invalid',
          result: null,
          errorMessage: null,
          fieldError: validation.issues[0]?.message ?? 'Invalid IFSC code.',
        }));
        return;
      }

      const ifsc = validation.ifsc;
      cancelPending();
      const controller = new AbortController();
      abortRef.current = controller;

      setState((prev) => ({
        ...prev,
        query: ifsc,
        status: 'loading',
        fieldError: null,
        errorMessage: null,
      }));

      try {
        const result = await repository.lookup(ifsc, { signal: controller.signal });
        if (controller.signal.aborted) return;

        setState((prev) => {
          const recent = [ifsc, ...prev.recent.filter((item) => item !== ifsc)].slice(
            0,
            RECENT_LIMIT,
          );
          writeRecent(recent);
          return {
            ...prev,
            query: ifsc,
            status: 'success',
            result,
            fieldError: null,
            errorMessage: null,
            recent,
          };
        });

        try {
          const url = new URL(window.location.href);
          url.searchParams.set('q', ifsc);
          window.history.replaceState(null, '', url);
        } catch {
          // History updates are a convenience only.
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        setState((prev) => ({
          ...prev,
          status: 'error',
          result: null,
          errorMessage: describeError(error),
        }));
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
      }
    },
    [cancelPending, repository],
  );

  const onChange = useCallback(
    (raw: string) => {
      const cleaned = cleanInput(raw);
      cancelPending();

      if (cleaned.length === 0) {
        setState((prev) => ({
          ...prev,
          query: '',
          status: 'idle',
          result: null,
          fieldError: null,
          errorMessage: null,
        }));
        return;
      }

      if (cleaned.length < IFSC_LENGTH) {
        setState((prev) => ({
          ...prev,
          query: cleaned,
          status: 'idle',
          result: null,
          fieldError: null,
          errorMessage: null,
        }));
        return;
      }

      const validation = validateIfsc(cleaned);
      if (!validation.valid) {
        setState((prev) => ({
          ...prev,
          query: cleaned,
          status: 'invalid',
          result: null,
          errorMessage: null,
          fieldError: validation.issues[0]?.message ?? 'Invalid IFSC code.',
        }));
        return;
      }

      setState((prev) => ({
        ...prev,
        query: cleaned,
        status: 'idle',
        result: null,
        fieldError: null,
        errorMessage: null,
      }));
      debounceRef.current = setTimeout(() => {
        debounceRef.current = null;
        void runLookup(cleaned);
      }, AUTO_SEARCH_DELAY_MS);
    },
    [cancelPending, runLookup],
  );

  const onSubmit = useCallback(() => {
    cancelPending();
    void runLookup(state.query);
  }, [cancelPending, runLookup, state.query]);

  const searchExample = useCallback(
    (code: string) => {
      onChange(code);
    },
    [onChange],
  );

  const clear = useCallback(() => {
    cancelPending();
    setState((prev) => ({
      ...prev,
      query: '',
      status: 'idle',
      result: null,
      fieldError: null,
      errorMessage: null,
    }));
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('q');
      window.history.replaceState(null, '', url);
    } catch {
      // Ignore history failures.
    }
  }, [cancelPending]);

  // Run the initial query from the URL (?q=HDFC0000001) after first paint.
  useEffect(() => {
    if (initialQuery.current.length > 0) {
      void runLookup(initialQuery.current);
    }
  }, []);

  return { state, onChange, onSubmit, searchExample, clear };
}
