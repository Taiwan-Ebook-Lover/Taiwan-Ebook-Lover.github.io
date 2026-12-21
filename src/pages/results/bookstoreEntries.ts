import type { Bookstore } from '@/api/bookstores';
import type { SearchRecord } from '@/api/searches';
import { type BookstoreSelection, listOptions } from '@/lib/bookstoreSelection';
import { allBookstores } from './resultsView';

/**
 * What the list says about a bookstore (docs/redesign-spec.md 3.2 and 4.2): its number of books, or
 * that it is still searched. #194 adds a warning; until then a bookstore that failed shows no number.
 */
export type BookstoreStatus =
  | { type: 'found'; count: number }
  | { type: 'failed' }
  | { type: 'pending' };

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

/**
 * 全部書店 and each bookstore that a running search includes, all of them still searched. The API
 * answers for every bookstore at once, so they all end together; the list still takes the state of
 * each one, for a search that waits for a single bookstore again (#199).
 */
export const toPendingEntries = (
  selection: BookstoreSelection,
  bookstores: Bookstore[],
): BookstoreEntry[] => [
  { id: allBookstores, name: '全部書店', status: { type: 'pending' } },
  ...listOptions(selection, bookstores)
    .filter(({ isSelected }) => isSelected)
    .map(({ id, displayName }) => ({ id, name: displayName, status: { type: 'pending' as const } })),
];

/** The name above the results of a tablet or a wider window: 搜尋結果 while they are searched. */
export const toolbarName = ({ id, name, status }: BookstoreEntry) =>
  id === allBookstores && status.type === 'pending' ? '搜尋結果' : name;

/** Whether the search has its record, which can be shared: none of its bookstores is searched. */
export const hasRecord = (entries: BookstoreEntry[] | undefined) =>
  Boolean(entries) && !entries?.some(({ status }) => status.type === 'pending');
