import type { SearchRecord } from '@/api/searches';
import { allBookstores } from './resultsView';

/**
 * What the list says about a bookstore. #194 and #198 add a warning and a pending search here
 * (docs/redesign-spec.md 3.2); until then a bookstore that failed shows no number.
 */
export type BookstoreStatus = { type: 'found'; count: number } | { type: 'failed' };

export interface BookstoreEntry {
  /** A bookstore id, or `allBookstores`. */
  id: string;
  name: string;
  status: BookstoreStatus;
}

const rank = ({ status }: BookstoreEntry) => (status.type === 'found' ? status.count : -1);

/**
 * 全部書店 and each bookstore of the search, in the order of the prototype: the most books first,
 * then the ones without books, then the ones that failed. The total counts only the books that
 * arrived, so a failed bookstore adds nothing to it.
 */
export const toBookstoreEntries = (results: SearchRecord['results']): BookstoreEntry[] => {
  const bookstores = results.map(({ bookstore, isOkay, books }) => ({
    id: bookstore.id,
    name: bookstore.displayName,
    status: isOkay ? { type: 'found' as const, count: books.length } : { type: 'failed' as const },
  }));
  const total = results.reduce((sum, { isOkay, books }) => sum + (isOkay ? books.length : 0), 0);
  return [
    { id: allBookstores, name: '全部書店', status: { type: 'found', count: total } },
    // A stable sort, so that bookstores with as many books keep the order of the search.
    ...bookstores.sort((a, b) => rank(b) - rank(a)),
  ];
};
