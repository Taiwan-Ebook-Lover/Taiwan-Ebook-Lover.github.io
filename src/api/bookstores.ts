import { queryOptions, useQuery } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';

export interface Bookstore {
  id: string;
  displayName: string;
  website: string;
  isOnline: boolean;
  status: string;
}

/**
 * These bookstores answer every search of the backend with 403, so the site does not show them.
 * Remove an id to show its bookstore again.
 */
const hiddenIds = ['hyread', 'booksCompany', 'taaze'];

export const isHidden = (id: string) => hiddenIds.includes(id);

const fetchBookstores = async (): Promise<Bookstore[]> => {
  const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/v1/bookstores`);
  if (!response.ok) throw new Error(`The bookstore list answered ${response.status}.`);
  const bookstores = (await response.json()) as Bookstore[];
  return bookstores.filter(({ id }) => !isHidden(id));
};

export const bookstoresQuery = queryOptions({
  queryKey: ['bookstores'],
  queryFn: fetchBookstores,
});

/**
 * Reads the list again, because bookstores go out of service and come back. When that fails, the
 * list that is here stays, and it is no error to tell the visitor about.
 */
export const refreshBookstores = () => {
  if (!queryClient.getQueryData(bookstoresQuery.queryKey)) return;
  fetchBookstores().then(
    (bookstores) => queryClient.setQueryData(bookstoresQuery.queryKey, bookstores),
    () => {},
  );
};

export const useBookstores = () => useQuery(bookstoresQuery);
