import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import { useBookstores } from '@/api/bookstores';
import { searchRecordQuery } from '@/api/searches';
import { filterParameters, orderName, type SearchOrigin, track } from '@/lib/analytics';
import { type BookstoreSelection, createSelection, isSameSelection } from '@/lib/bookstoreSelection';
import type { Order, SearchSettings } from '@/lib/searchParams';
import { sameRun } from '@/lib/searchRun';
import { useStartSearch } from '@/lib/useStartSearch';

/** The order is always in the URL, because a search record has none (ADR 0005). */
export const useCurrentOrder = () => useSearch({ strict: false }).order;

/** The settings of the search on the page, from the search record or else from the URL. */
export const useSearchedSettings = (searchId: string | undefined): SearchSettings => {
  const search = useSearch({ strict: false });
  const order = useCurrentOrder();
  // The route loader fetches the record. This only reads it from the cache.
  const { data: record } = useQuery({ ...searchRecordQuery(searchId ?? ''), enabled: false });
  const { data: bookstores } = useBookstores();

  if (!searchId) {
    return { q: search.q, bookstores: createSelection(search.bookstores, bookstores), order };
  }
  const ids = record?.results.map(({ bookstore }) => bookstore.id);
  return {
    q: record?.keywords,
    // A record of all bookstores names each of them. Only the list tells it from a filter, so
    // until the list is here, no id of the record counts as a choice of the visitor (#221).
    bookstores: bookstores && createSelection(ids, bookstores),
    order,
  };
};

/** State that a visitor edits. It starts over from `source` every time `source` changes. */
const useDraft = <T>(source: T, isSame: (a: T, b: T) => boolean = Object.is) => {
  const [draft, setDraft] = useState(source);
  const [lastSource, setLastSource] = useState(source);

  if (!isSame(source, lastSource)) {
    setLastSource(source);
    setDraft(source);
  }
  return [draft, setDraft] as const;
};

/** The search on the results page, what the visitor changed in it, and what they can do with it. */
export const useCurrentSearch = () => {
  const navigate = useNavigate();
  const startSearch = useStartSearch();
  const { searchId } = useParams({ strict: false });
  const current = useSearchedSettings(searchId);
  const { order } = current;
  const searchedKeyword = current.q ?? '';
  const [keyword, setKeyword] = useDraft(searchedKeyword);
  const [bookstores, setBookstores] = useDraft(current.bookstores, isSameSelection);

  const isEdited =
    keyword.trim() !== searchedKeyword.trim() || !isSameSelection(bookstores, current.bookstores);

  return {
    searchedKeyword,
    /** The bookstores that the search on the page has. */
    searchedBookstores: current.bookstores,
    keyword,
    setKeyword,
    /** The applied bookstores. They differ from the searched ones only when there is no keyword. */
    bookstores,
    /**
     * Searches the keyword of the page in other bookstores. The same ones as before start nothing.
     * A link that has expired has no keyword, so its bookstores wait for the next search.
     */
    applyBookstores: (next: BookstoreSelection) => {
      if (isSameSelection(next, bookstores)) return;
      setBookstores(next);
      track('filter_bookstores', filterParameters(next));
      startSearch({ q: searchedKeyword, bookstores: next, order }, 'results_bar');
    },
    order,
    applyOrder: (next: Order | undefined) => {
      if (next === order) return;
      track('change_order', { order: orderName(next) });
      void navigate({
        to: '.',
        search: (previous) => ({ ...previous, order: next }),
        state: sameRun,
        // The address of a running search is temporary, so it gets only one history entry.
        replace: !searchId,
      });
    },
    // The results of an unchanged search are already here. Without a record, the search is
    // still running or has failed, and then this tries it again. Returns whether it started.
    search: (origin: SearchOrigin) => {
      setKeyword(keyword.trim());
      return (!searchId || isEdited) && startSearch({ q: keyword, bookstores, order }, origin);
    },
  };
};
