import { useNavigate } from '@tanstack/react-router';
import type { SearchOrigin } from '@/lib/analytics';
import { canSearch } from '@/lib/bookstoreSelection';
import type { SearchSettings } from '@/lib/searchParams';
import { useToast } from '@/lib/toast';

/** Returns a function that opens the results of a search, unless there is nothing to search. */
export const useStartSearch = () => {
  const navigate = useNavigate();
  const showToast = useToast();

  return ({ q, bookstores, order }: SearchSettings, origin: SearchOrigin) => {
    if (!q?.trim()) return;
    if (!canSearch(bookstores)) return showToast('請選擇至少一家書店。');
    navigate({
      to: '/searches',
      search: { q, bookstores, order },
      state: { searchOrigin: origin },
    });
  };
};
