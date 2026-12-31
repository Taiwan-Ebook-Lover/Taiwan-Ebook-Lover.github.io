import { queryOptions } from '@tanstack/react-query';
import { type Bookstore, isHidden } from '@/api/bookstores';
import { type BookstoreSelection, toApiIds } from '@/lib/bookstoreSelection';
import { recordedFetch, reportBookstoreFailure } from '@/lib/monitoring';

export interface Book {
  title: string;
  link: string;
  /** Negative or missing when the bookstore gives no price. A free book has price 0. */
  price?: number;
  priceCurrency?: string;
  thumbnail?: string;
  about?: string;
  /** Some bookstores add the original name in brackets, or a role such as 朗讀者. */
  authors?: string[];
  /** Some bookstores add another line, such as the imprint. */
  publisher?: string;
}

export const hasPrice = (book: Book): book is Book & { price: number } =>
  book.price !== undefined && book.price >= 0;

export interface BookstoreResult {
  bookstore: Bookstore;
  isOkay: boolean;
  status: string;
  /** The message of the error, when the bookstore failed. */
  error?: string;
  books: Book[];
}

export interface SearchRecord {
  id: string;
  keywords: string;
  /** A bookstore that failed is listed too, without books. */
  results: BookstoreResult[];
}

export interface SearchInput {
  keyword: string;
  bookstores?: BookstoreSelection;
}

export class SearchRecordNotFoundError extends Error {}

const searchesUrl = `${import.meta.env.VITE_API_BASE_URL}/v1/searches`;

const fetchJson = async (url: string, init?: RequestInit): Promise<unknown> => {
  const response = await recordedFetch(url, init);
  if (!response.ok) throw new Error(`The search API answered ${response.status}.`);
  return response.json();
};

/** The backend still searches the hidden bookstores. Old records can have books from them. */
const withoutHidden = (record: SearchRecord): SearchRecord => ({
  ...record,
  results: record.results.filter(
    ({ bookstore, books }) => books.length > 0 || !isHidden(bookstore.id),
  ),
});

export const createSearch = async ({
  keyword,
  bookstores,
}: SearchInput): Promise<SearchRecord> => {
  // The API reads a repeated `bookstores`. It ignores `bookstores[]` and then searches all of them.
  const params = new URLSearchParams([
    ['q', keyword],
    ...toApiIds(bookstores)
      .filter((id) => !isHidden(id))
      .map((id) => ['bookstores', id]),
  ]);
  const answer = await fetchJson(`${searchesUrl}?${params}`, { method: 'POST' });
  const record = withoutHidden(answer as SearchRecord);
  // Only here, and not when the record is opened again, so that each search reports once.
  for (const { bookstore, isOkay, status, error } of record.results) {
    if (!isOkay) reportBookstoreFailure({ searchId: record.id, bookstore, status, error });
  }
  return record;
};

const fetchSearchRecord = async (id: string) => {
  const answer = await fetchJson(`${searchesUrl}/${encodeURIComponent(id)}`);
  const record = answer as SearchRecord | { id?: undefined };
  // The API answers an unknown id with 200 and an empty object. It does the same when its
  // database fails, so this is an error that is retried, and not a result to cache.
  if (!record.id) throw new SearchRecordNotFoundError(`No search record has the id ${id}.`);
  return withoutHidden(record);
};

/** A finished search. It never changes, so it is never fetched again while it is cached. */
export const searchRecordQuery = (id: string) =>
  queryOptions({
    queryKey: ['searchRecord', id],
    queryFn: () => fetchSearchRecord(id),
    staleTime: 'static',
  });

/**
 * Runs a search and resolves to its id. The results are cached under `searchRecordQuery`. Each
 * `run` asks the bookstores again (#220), and never more than once, however often a visitor goes
 * back to it.
 */
export const newSearchQuery = (input: SearchInput, run?: number) =>
  queryOptions({
    queryKey: ['newSearch', input, run],
    queryFn: async ({ client }) => {
      const record = await createSearch(input);
      client.setQueryData(searchRecordQuery(record.id).queryKey, record);
      return record.id;
    },
    staleTime: 'static',
    gcTime: Infinity,
    // Fails without a connection, instead of waiting for one with nothing that the visitor can do.
    networkMode: 'always',
  });
