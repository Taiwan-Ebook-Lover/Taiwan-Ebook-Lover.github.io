import { useNavigate } from '@tanstack/react-router';
import type { SearchOrigin } from '@/lib/analytics';
import type { SearchSettings } from '@/lib/searchParams';

/**
 * Returns a function that opens the results of a search, unless there is nothing to search. It
 * returns whether the search started.
 */
export const useStartSearch = () => {
  const navigate = useNavigate();

  return ({ q, bookstores, order }: SearchSettings, origin: SearchOrigin) => {
    if (!q?.trim()) return false;
    navigate({
      to: '/searches',
      search: { q, bookstores, order },
      state: { searchOrigin: origin },
      // It is the same search: going back must not open the failed one, which would run again.
      replace: origin === 'retry',
    });
    return true;
  };
};
