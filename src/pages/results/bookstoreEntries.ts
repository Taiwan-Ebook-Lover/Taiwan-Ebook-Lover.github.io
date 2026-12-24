import type { Bookstore } from '@/api/bookstores';
import type { ShownResult } from '@/api/retries';
import { type BookstoreSelection, listOptions } from '@/lib/bookstoreSelection';
import { allBookstores } from './resultsView';

/**
 * What the list says about a bookstore (docs/redesign-spec.md 3.2 and 4.2): the number of its
 * books, 0 included; that it is still searched; a warning when it failed; or nothing, when the
 * search has no answer for it. A dash never stands for any of these.
 */
export type BookstoreStatus =
  | { type: 'found'; count: number }
  | { type: 'failed' }
  | { type: 'pending' }
  | { type: 'unknown' };

export interface BookstoreEntry {
  /** A bookstore id, or `allBookstores`. */
  id: string;
  name: string;
  status: BookstoreStatus;
}

/**
 * The whole search, once it ends (docs/redesign-spec.md 4.1): `ready` with books and no failure,
 * `empty` when every bookstore answered without books, `partial` when some failed or are searched
 * again and the others answered, `error` when all of them failed or the search could not run, and
 * `expired` when a shared link has no record. While all of them are searched again there is none.
 */
export type SearchOutcome = 'ready' | 'empty' | 'partial' | 'error' | 'expired';

const isWaiting = ({ retry }: ShownResult) => retry === 'waiting';

export const toOutcome = (results: ShownResult[]): SearchOutcome | undefined => {
  if (results.length > 0 && results.every(isWaiting)) return undefined;
  if (results.some(({ isOkay }) => !isOkay)) {
    return results.some((result) => result.isOkay || isWaiting(result)) ? 'partial' : 'error';
  }
  return results.some(({ books }) => books.length > 0) ? 'ready' : 'empty';
};

/** The number of books that arrived. A failed bookstore adds nothing to it. */
export const countBooks = (results: ShownResult[]) =>
  results.reduce((sum, { isOkay, books }) => sum + (isOkay ? books.length : 0), 0);

const rank = ({ status }: BookstoreEntry) => (status.type === 'found' ? status.count : -1);

/**
 * 全部書店 and each bookstore of the search, in the order of the prototype: the most books first,
 * then the ones without books, then the ones that failed or are searched again. A search of only some bookstores calls the
 * first 全部結果, as in the prototype (`limited`, `filtered`): it has the books of those only. When
 * every bookstore failed, it has no number: none of them answered, so the search did not find 0.
 */
export const toBookstoreEntries = (
  results: ShownResult[],
  isLimited: boolean,
): BookstoreEntry[] => {
  const toStatus = (result: ShownResult): BookstoreStatus => {
    if (isWaiting(result)) return { type: 'pending' };
    return result.isOkay ? { type: 'found', count: result.books.length } : { type: 'failed' };
  };
  const bookstores = results.map((result) => ({
    id: result.bookstore.id,
    name: result.bookstore.displayName,
    status: toStatus(result),
  }));
  const toTotalStatus = (): BookstoreStatus => {
    if (results.some(({ isOkay }) => isOkay)) return { type: 'found', count: countBooks(results) };
    return { type: results.every(isWaiting) ? 'pending' : 'unknown' };
  };
  return [
    {
      id: allBookstores,
      name: isLimited ? '全部結果' : '全部書店',
      status: toTotalStatus(),
    },
    // A stable sort, so that bookstores with as many books keep the order of the search.
    ...bookstores.sort((a, b) => rank(b) - rank(a)),
  ];
};

/**
 * 全部書店 and each bookstore that a running search includes, all of them still searched. The API
 * answers for every bookstore at once, so they all end together. Only the failed ones of a finished
 * search can be searched again on their own, which `toBookstoreEntries` lists.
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

/**
 * The bookstores of a search without a record: one that could not run, or a shared link whose
 * record is gone, which would have searched all of them. Nothing is known about them, so none has a
 * number, and they cannot be chosen.
 */
export const toUnknownEntries = (
  selection: BookstoreSelection,
  bookstores: Bookstore[],
): BookstoreEntry[] => [
  { id: allBookstores, name: '全部書店', status: { type: 'unknown' } },
  ...listOptions(selection, bookstores)
    .filter(({ isSelected }) => isSelected)
    .map(({ id, displayName }) => ({ id, name: displayName, status: { type: 'unknown' as const } })),
];

/** A bookstore without an answer cannot be chosen. 全部書店 always can. */
export const canChoose = ({ id, status }: BookstoreEntry) =>
  id === allBookstores || status.type !== 'unknown';

/**
 * The name in the header: the chosen bookstore, or 搜尋結果 while the whole search is searched or
 * has nothing to show (`loading`, `empty`, `error` and `expired` of the prototype).
 */
export const headerName = (
  { id, name, status }: BookstoreEntry,
  outcome: SearchOutcome | undefined,
) =>
  id === allBookstores &&
  (status.type === 'pending' || outcome === 'empty' || outcome === 'error' || outcome === 'expired')
    ? '搜尋結果'
    : name;

/**
 * Whether the search has its record, which can be shared: the search as a whole is not running, and
 * it is not a search without a record, whose bookstores have no answer at all. It keeps its record
 * while some of its bookstores are searched again.
 */
export const hasRecord = (entries: BookstoreEntry[] | undefined) =>
  Boolean(entries) &&
  !entries?.every(({ status }) => status.type === 'pending') &&
  !entries?.every(({ status }) => status.type === 'unknown');

/** The number of books in the header, which leaves out a bookstore without books. */
export const headerCount = ({ status }: BookstoreEntry) =>
  status.type === 'found' && status.count > 0 ? status.count : undefined;

/**
 * The prototype dims the bookstores while the whole search runs, has failed or has no record. They
 * keep their colors while only some of them are searched again.
 */
export const isListDimmed = (entries: BookstoreEntry[], outcome: SearchOutcome | undefined) =>
  outcome === 'error' ||
  outcome === 'expired' ||
  entries.every(({ status }) => status.type === 'pending');
