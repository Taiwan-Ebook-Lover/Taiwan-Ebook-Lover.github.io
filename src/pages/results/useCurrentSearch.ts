import { useQuery } from '@tanstack/react-query';
import { useParams, useSearch } from '@tanstack/react-router';
import { useBookstores } from '@/api/bookstores';
import { searchRecordQuery } from '@/api/searches';
import { createSelection } from '@/lib/bookstoreSelection';
import type { SearchSettings } from '@/lib/searchParams';

/** The settings of the search on the page, from the search record or else from the URL. */
export const useCurrentSearch = (): SearchSettings => {
  const search = useSearch({ strict: false });
  const { searchId } = useParams({ strict: false });
  // The route loader fetches the record. This only reads it from the cache.
  const { data: record } = useQuery({ ...searchRecordQuery(searchId ?? ''), enabled: false });
  const { data: bookstores } = useBookstores();

  const ids = searchId ? record?.results.map(({ bookstore }) => bookstore.id) : search.bookstores;
  return {
    q: searchId ? record?.keywords : search.q,
    bookstores: createSelection(ids, bookstores),
    order: search.order,
  };
};
