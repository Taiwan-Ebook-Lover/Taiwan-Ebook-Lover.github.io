import { useParams } from '@tanstack/react-router';
import { retryBookstores } from '@/api/retries';
import { track } from '@/lib/analytics';
import { focusResults } from './resultsView';

/**
 * 重試 of a search that has its record: searches its failed bookstores again, or only the one with
 * this id. The address stays the one of the record. A bookstore that is searched already is not
 * searched twice.
 */
export const useRetry = () => {
  const { searchId } = useParams({ strict: false });

  return (bookstoreId?: string) => {
    if (!searchId) return;
    const retried = retryBookstores(searchId, bookstoreId);
    if (retried.length === 0) return;
    track('retry_bookstores', {
      tab: bookstoreId ?? 'all',
      bookstore_count: retried.length,
    });
    focusResults();
  };
};
