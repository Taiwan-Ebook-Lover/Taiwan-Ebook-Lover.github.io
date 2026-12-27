import { useSuspenseQuery } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import { Tabs } from 'radix-ui';
import { lazy, Suspense } from 'react';
import { type ShownResult, useShownResults } from '@/api/retries';
import { type Book, hasPrice, searchRecordQuery } from '@/api/searches';
import { requestKeywordEdit } from '@/hooks/useSearchShortcut';
import { outbound, track } from '@/lib/analytics';
import { useIsWideLayout } from '@/lib/layout';
import type { Order } from '@/lib/searchParams';
import { sitePart } from '@/lib/siteParts';
import { countBooks, toOutcome } from './bookstoreEntries';
import { useCurrentOrder } from './currentSearch';
import ResultsList from './ResultsList';
import { awaitResultsPaint } from './resultsPaint';
import type { TableRow } from './ResultsTable';
import {
  BookstoreFailed,
  NoBooksAfterRetry,
  NoBooksInBookstore,
  NoResults,
  SearchFailed,
} from './ResultsMessage';
import { allBookstores, currentBookstoreHeadingId, useResultsView } from './resultsView';
import { KeywordLoading, RetryLoading } from './SearchLoading';
import { useRetry } from './useRetry';

// Only the wide layout has the table.
const ResultsTable = lazy(sitePart(() => import('./ResultsTable')));

/** Books without a price come last in both directions. */
const compareByPrice = (order: Order) => (a: Book, b: Book) => {
  if (!hasPrice(a) || !hasPrice(b)) return Number(hasPrice(b)) - Number(hasPrice(a));
  return order === 'priceAsc' ? a.price - b.price : b.price - a.price;
};

interface ResultsProps {
  keyword: string;
  results: ShownResult[];
  order?: Order;
}

/**
 * Takes the place of the books when the view has none (docs/redesign-spec.md 4.1). A bookstore is
 * a view of the results, so the whole search can have books while the chosen bookstore has none.
 */
const NoBooks = ({ keyword, results }: Pick<ResultsProps, 'keyword' | 'results'>) => {
  const { view } = useResultsView();
  const retry = useRetry();
  if (view === allBookstores) {
    const waiting = results.filter((result) => result.retry === 'waiting').length;
    // All of the search again looks like the search did.
    if (waiting === results.length && waiting > 0) return <KeywordLoading keyword={keyword} />;
    if (toOutcome(results) === 'error') return <SearchFailed onRetry={() => retry()} />;
    // The bookstores that are searched again can still have books.
    if (waiting > 0) return <RetryLoading target={`${waiting} 間書店`} />;
    return <NoResults onEdit={requestKeywordEdit} />;
  }
  const result = results.find(({ bookstore }) => bookstore.id === view);
  if (!result) return null;
  const { id, displayName } = result.bookstore;
  if (result.retry === 'waiting') return <RetryLoading target={displayName} />;
  if (!result.isOkay) return <BookstoreFailed name={displayName} onRetry={() => retry(id)} />;
  return result.retry === 'answered' ? (
    <NoBooksAfterRetry name={displayName} />
  ) : (
    <NoBooksInBookstore name={displayName} total={countBooks(results)} />
  );
};

const Results = ({ keyword, results, order }: ResultsProps) => {
  const { view } = useResultsView();
  const isWide = useIsWideLayout();

  // Choosing a bookstore only changes what is shown from the results: nothing is fetched again.
  const shown = results.filter(({ bookstore }) => view === allBookstores || bookstore.id === view);
  const books: TableRow[] = shown.flatMap(({ bookstore, books }) =>
    books.map((book) => ({ book, bookstore })),
  );
  if (order) {
    const compare = compareByPrice(order);
    books.sort((a, b) => compare(a.book, b.book));
  }

  const trackOpen = ({ book, bookstore }: TableRow, index: number) =>
    track('click_book', {
      bookstore_id: bookstore.id,
      bookstore_name: bookstore.displayName,
      position: index + 1,
      tab: view,
      has_price: hasPrice(book),
      ...outbound(book.link),
    });

  if (isWide) {
    // The scroll margin keeps a row that gets the focus clear of the toolbar, which stays on top.
    return (
      <Tabs.Content
        value={view}
        className="-outline-offset-2 outline-focus focus-visible:outline-2 **:scroll-mt-[130px]"
      >
        {books.length ? (
          <Suspense>
            <ResultsTable rows={books} onOpen={trackOpen} />
          </Suspense>
        ) : (
          <NoBooks keyword={keyword} results={results} />
        )}
      </Tabs.Content>
    );
  }

  return (
    <Tabs.Content
      value={view}
      // The list of the bookstores is in a switcher, which is closed most of the time.
      aria-labelledby={currentBookstoreHeadingId}
      // The scroll margins keep an element that gets the focus clear of the header and the bar.
      className="-outline-offset-2 outline-focus focus-visible:outline-2 **:scroll-mt-[90px] **:scroll-mb-[120px]"
    >
      {books.length ? (
        <ResultsList rows={books} onOpen={trackOpen} />
      ) : (
        <NoBooks keyword={keyword} results={results} />
      )}
      <span hidden ref={awaitResultsPaint} />
    </Tabs.Content>
  );
};

const ResultsPage = () => {
  const { searchId } = useParams({ from: '/searches/$searchId' });
  const order = useCurrentOrder();
  const { data: record } = useSuspenseQuery(searchRecordQuery(searchId));
  const results = useShownResults(record) ?? record.results;

  return <Results keyword={record.keywords} results={results} order={order} />;
};

export default ResultsPage;
