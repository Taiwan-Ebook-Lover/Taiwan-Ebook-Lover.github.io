import { useSuspenseQuery } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import { Tabs } from 'radix-ui';
import { lazy, Suspense } from 'react';
import { type Book, hasPrice, type SearchRecord, searchRecordQuery } from '@/api/searches';
import { outbound, track } from '@/lib/analytics';
import { useIsWideLayout } from '@/lib/layout';
import type { Order } from '@/lib/searchParams';
import { countBooks, toOutcome } from './bookstoreEntries';
import { useCurrentOrder } from './currentSearch';
import ResultsList from './ResultsList';
import { awaitResultsPaint } from './resultsPaint';
import type { TableRow } from './ResultsTable';
import { BookstoreFailed, NoBooksInBookstore, NoResults, SearchFailed } from './ResultsMessage';
import { allBookstores, currentBookstoreHeadingId, useResultsView } from './resultsView';

// Only the wide layout has the table.
const ResultsTable = lazy(() => import('./ResultsTable'));

/** Books without a price come last in both directions. */
const compareByPrice = (order: Order) => (a: Book, b: Book) => {
  if (!hasPrice(a) || !hasPrice(b)) return Number(hasPrice(b)) - Number(hasPrice(a));
  return order === 'priceAsc' ? a.price - b.price : b.price - a.price;
};

/** 修改搜尋條件 of `empty`: the search field gets the focus, with the keyword selected. */
const editSearch = () => {
  const field = document.querySelector<HTMLInputElement>('[role=search] input');
  field?.focus();
  field?.select();
};

/**
 * Takes the place of the books when the view has none (docs/redesign-spec.md 4.1). A bookstore is
 * a view of the results, so the whole search can have books while the chosen bookstore has none.
 */
const NoBooks = ({ results }: Pick<SearchRecord, 'results'>) => {
  const { view } = useResultsView();
  if (view === allBookstores) {
    return toOutcome(results) === 'error' ? <SearchFailed /> : <NoResults onEdit={editSearch} />;
  }
  const result = results.find(({ bookstore }) => bookstore.id === view);
  if (!result) return null;
  const { bookstore, isOkay } = result;
  return isOkay ? (
    <NoBooksInBookstore name={bookstore.displayName} total={countBooks(results)} />
  ) : (
    <BookstoreFailed name={bookstore.displayName} />
  );
};

interface ResultsProps extends Pick<SearchRecord, 'results'> {
  order?: Order;
}

const Results = ({ results, order }: ResultsProps) => {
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
          <NoBooks results={results} />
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
      {books.length ? <ResultsList rows={books} onOpen={trackOpen} /> : <NoBooks results={results} />}
      <span hidden ref={awaitResultsPaint} />
    </Tabs.Content>
  );
};

const ResultsPage = () => {
  const { searchId } = useParams({ from: '/searches/$searchId' });
  const order = useCurrentOrder();
  const { data: record } = useSuspenseQuery(searchRecordQuery(searchId));

  return <Results results={record.results} order={order} />;
};

export default ResultsPage;
