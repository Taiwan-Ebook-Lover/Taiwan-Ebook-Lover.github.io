import { queryOptions, useQuery } from '@tanstack/react-query';

export interface Bookstore {
  id: string;
  displayName: string;
  website: string;
  isOnline: boolean;
  status: string;
}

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
