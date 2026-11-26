'use client';

import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@/app/(view)/common/services/api.service';
import { useAuth } from '@/app/(view)/common/helper/useAuth';
import { findBatchmatesContent as text } from '../content';
import { EMPTY_QUERY, findBatchmatesHelper, type BatchmateQuery } from '../helper';
import { findBatchmatesService, type DirectoryResult } from '../services';

/**
 * The directory search form. Results are for members only: a visitor who is not signed in sees
 * the form locked behind a sign-in panel, and the API turns them away too.
 */
export function useFindBatchmatesHandler() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const [query, setQuery] = useState<BatchmateQuery>(EMPTY_QUERY);
  const [result, setResult] = useState<DirectoryResult | null>(null);
  /** The search the results are for, so the Secretariat email describes what was searched. */
  const [searched, setSearched] = useState<BatchmateQuery>(EMPTY_QUERY);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef<AbortController | null>(null);

  useEffect(() => () => inFlight.current?.abort(), []);

  // Signing out elsewhere on the page (or the session ending) stops any search under way.
  useEffect(() => {
    if (!isAuthenticated) inFlight.current?.abort();
  }, [isAuthenticated]);

  const setField = (key: keyof BatchmateQuery, value: string) => {
    setQuery((prev) => ({ ...prev, [key]: value }));
    setError(null);
  };

  const clear = () => {
    inFlight.current?.abort();
    setQuery(EMPTY_QUERY);
    setResult(null);
    setError(null);
    setIsSearching(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || !isAuthenticated) return;
    if (!findBatchmatesHelper.hasQuery(query)) {
      setError(text.form.emptyQuery);
      return;
    }

    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    setIsSearching(true);
    setError(null);
    try {
      const data = await findBatchmatesService.search(query, controller.signal);
      setResult(data);
      setSearched(query);
    } catch (err) {
      if (controller.signal.aborted) return;
      setResult(null);
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      if (inFlight.current === controller) {
        inFlight.current = null;
        setIsSearching(false);
      }
    }
  };

  // Results are never shown once the member is signed out.
  return {
    query,
    setField,
    handleSubmit,
    clear,
    result: isAuthenticated ? result : null,
    searched,
    isSearching: isAuthenticated && isSearching,
    error,
    user,
    isAuthenticated,
    isLoading,
  };
}

export default useFindBatchmatesHandler;
