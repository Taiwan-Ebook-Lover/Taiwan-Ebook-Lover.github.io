import { QueryCache, QueryClient } from '@tanstack/react-query';
import { reportError } from '@/lib/monitoring';

export const queryClient = new QueryClient({
  // Called once all retries have failed.
  queryCache: new QueryCache({ onError: (error) => reportError(error) }),
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 60 * 60 * 1000,
      retry: 2,
    },
  },
});
