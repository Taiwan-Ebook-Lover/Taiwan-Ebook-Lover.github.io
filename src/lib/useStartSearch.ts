import { useNavigate, useRouter } from '@tanstack/react-router';
import { newSearchQuery } from '@/api/searches';
import type { SearchOrigin } from '@/lib/analytics';
import { queryClient } from '@/lib/queryClient';
import type { SearchSettings } from '@/lib/searchParams';
import { addRecentSearch } from '@/lib/recentSearches';
import { newRun } from '@/lib/searchRun';

/**
 * Returns a function that runs a search and opens its results, unless there is nothing to search.
 * It returns whether the search runs. The same search again is a new one, unless the one on the
 * page has not ended. The spaces around the keyword are not part of it. A keyword that the visitor
 * sent goes to 最近搜尋; a retry sends none.
 */
export const useStartSearch = () => {
  const navigate = useNavigate();
  const router = useRouter();

  return ({ q, bookstores, order }: SearchSettings, origin: SearchOrigin) => {
    const keyword = q?.trim();
    if (!keyword) return false;
    if (origin === 'home' || origin === 'results_bar') addRecentSearch(keyword);
    const target = { to: '/searches', search: { q: keyword, bookstores, order } } as const;
    // The latest address and not the one on the page, which changes only a moment after a click.
    const { href, state } = router.latestLocation;
    const isSameSearch = router.buildLocation(target).href === href;
    const { queryKey } = newSearchQuery({ keyword, bookstores }, state.searchRun);
    if (isSameSearch && queryClient.getQueryState(queryKey)?.status !== 'error') return true;
    void navigate({
      ...target,
      state: newRun(origin),
      // It takes the place of the failed one, so that going back does not open the failure.
      replace: isSameSearch || origin === 'retry',
    });
    return true;
  };
};
