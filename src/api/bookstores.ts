import { queryOptions, useQuery } from '@tanstack/react-query';

export interface Bookstore {
  id: string;
  displayName: string;
  website: string;
  isOnline: boolean;
  status: string;
}

/** The ids of the bookstores to search, or `undefined` for all of them. */
export type BookstoreSelection = string[] | undefined;

/**
 * Turns the bookstores of a URL or a search record into a selection of the ones that can be
 * searched now. Like the API, it searches all of them when none of the ids can be searched.
 */
export const toSelection = (
  ids: string[] | undefined,
  bookstores: Bookstore[] | undefined,
): BookstoreSelection => {
  if (!ids || !bookstores) return ids;
  const online = bookstores.filter(({ isOnline }) => isOnline).map(({ id }) => id);
  const selected = online.filter((id) => ids.includes(id));
  return selected.length === 0 || selected.length === online.length ? undefined : selected;
};

const fetchBookstores = async (): Promise<Bookstore[]> => {
  const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/v1/bookstores`);
  if (!response.ok) throw new Error(`The bookstore list answered ${response.status}.`);
  return response.json();
};

export const bookstoresQuery = queryOptions({
  queryKey: ['bookstores'],
  queryFn: fetchBookstores,
});

export const useBookstores = () => useQuery(bookstoresQuery);
