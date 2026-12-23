import { useNavigate } from '@tanstack/react-router';
import type { SearchOrigin } from '@/lib/analytics';
import { canSearch, noBookstoreMessage } from '@/lib/bookstoreSelection';
import type { SearchSettings } from '@/lib/searchParams';
import { useToast } from '@/lib/toast';

/**
 * Returns a function that opens the results of a search, unless there is nothing to search. It
 * returns whether the search started.
 */
export const useStartSearch = () => {
  const navigate = useNavigate();
  const showToast = useToast();

  return ({ q, bookstores, order }: SearchSettings, origin: SearchOrigin) => {
    if (!q?.trim()) return false;
    if (!canSearch(bookstores)) {
      showToast(noBookstoreMessage);
      return false;
    }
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
