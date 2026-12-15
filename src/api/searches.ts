import { queryOptions } from '@tanstack/react-query';
import type { Bookstore } from '@/api/bookstores';

export interface Book {
  title: string;
  link: string;
  price: number;
  priceCurrency?: string;
  thumbnail?: string;
  about?: string;
}

export interface SearchRecord {
  id: string;
  keywords: string;
  /** A bookstore that failed is listed too, without books. */
  results: Array<{ bookstore: Bookstore; books: Book[] }>;
}

export interface SearchInput {
  keyword: string;
  /** The ids of the bookstores to search, or `undefined` for all of them. */
  bookstores?: string[];
}

const searchesUrl = `${import.meta.env.VITE_API_BASE_URL}/v1/searches`;

const fetchJson = async (url: string, init?: RequestInit) => {
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`The search API answered ${response.status}.`);
  return response.json();
};

const createSearch = ({ keyword, bookstores = [] }: SearchInput): Promise<SearchRecord> => {
  // The API reads a repeated `bookstores`. It ignores `bookstores[]` and then searches all of them.
  const params = new URLSearchParams([
    ['q', keyword],
    ...bookstores.map((id) => ['bookstores', id]),
  ]);
  return fetchJson(`${searchesUrl}?${params}`, { method: 'POST' });
};

const fetchSearchRecord = async (id: string): Promise<SearchRecord | null> => {
  const record = await fetchJson(`${searchesUrl}/${encodeURIComponent(id)}`);
  // The API answers an unknown id with 200 and an empty object.
  return record.id ? record : null;
};

/** A finished search, or `null` if no search has this id. */
export const searchRecordQuery = (id: string) =>
  queryOptions({ queryKey: ['searchRecord', id], queryFn: () => fetchSearchRecord(id) });

/** Runs a search and resolves to its id. The results are cached under `searchRecordQuery`. */
export const newSearchQuery = (input: SearchInput) =>
  queryOptions({
    queryKey: ['newSearch', input],
    queryFn: async ({ client }) => {
      const record = await createSearch(input);
      client.setQueryData(searchRecordQuery(record.id).queryKey, record);
      return record.id;
    },
  });
