import { faBoxOpen } from '@fortawesome/free-solid-svg-icons/faBoxOpen';
import { faCircleExclamation } from '@fortawesome/free-solid-svg-icons/faCircleExclamation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import { Tabs } from 'radix-ui';
import { lazy, Suspense } from 'react';
import { type Book, hasPrice, type SearchRecord, searchRecordQuery } from '@/api/searches';
import { outbound, track } from '@/lib/analytics';
import { useIsWideLayout } from '@/lib/layout';
import type { Order } from '@/lib/searchParams';
import BookCard from './BookCard';
import BookstoreTabs from './BookstoreTabs';
import { useCurrentOrder } from './currentSearch';
import type { TableRow } from './ResultsTable';
import { allBookstores, useResultsView } from './resultsView';
import ShareButton from './ShareButton';

// Only the wide layout has the table.
const ResultsTable = lazy(() => import('./ResultsTable'));

/** About as many books as fit on the first screen of a phone. Their covers load at once. */
const firstScreenBooks = 4;

/** Books without a price come last in both directions. */
const compareByPrice = (order: Order) => (a: Book, b: Book) => {
  if (!hasPrice(a) || !hasPrice(b)) return Number(hasPrice(b)) - Number(hasPrice(a));
  return order === 'priceAsc' ? a.price - b.price : b.price - a.price;
};

/** For a view where every bookstore failed. A failed bookstore has no books. */
const failureMessage = (failed: SearchRecord['results']) => {
  const subject = failed.length > 1 ? '所有書店' : `${failed[0].bookstore.displayName} `;
  return `${subject}暫時無法搜尋，請稍後再試。`;
};

/** Takes the place of the books when the view has none. #194 gives it the new look. */
const NoBooks = ({ shown }: { shown: SearchRecord['results'] }) => {
  const hasOnlyFailures = shown.length > 0 && shown.every(({ isOkay }) => !isOkay);
  return (
    <div className="flex flex-col items-center gap-[8px] py-[5rem]">
      <FontAwesomeIcon
        icon={hasOnlyFailures ? faCircleExclamation : faBoxOpen}
        className={hasOnlyFailures ? 'text-[2.5rem] text-warning' : 'text-[5rem] text-border'}
      />
      {hasOnlyFailures ? failureMessage(shown) : '查無資料'}
    </div>
  );
};

interface ResultsProps extends Pick<SearchRecord, 'results'> {
  order?: Order;
}

const Results = ({ results, order }: ResultsProps) => {
  const { view, selectView } = useResultsView();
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
          <NoBooks shown={shown} />
        )}
      </Tabs.Content>
    );
  }

  const selectBookstore = (id: string, { byKeyboard }: { byKeyboard: boolean }) => {
    // The card can go away with the old tab, and the focus on its button would be lost. This is
    // only for the keyboard, because the mouse does not need the focus.
    if (byKeyboard) {
      document.querySelector<HTMLElement>(`[role=tab][data-tab="${CSS.escape(id)}"]`)?.focus();
    }
    // The focus already chose the tab, but not for the mouse or when the tab is the current one.
    selectView(id);
  };

  // A block, as in phase one: in the column of the page, the centered results would shrink.
  return (
    <div>
      <BookstoreTabs
        tabs={[
          { id: allBookstores, displayName: '全部' },
          ...results.map(({ bookstore }) => bookstore),
        ]}
        currentTab={view}
      />
      {/* The scroll margins keep an element that gets the focus clear of the sticky tabs. */}
      <Tabs.Content
        value={view}
        className="mx-auto max-w-[1200px] scroll-mt-[4rem] px-[1rem] **:scroll-mt-[4rem] xl:px-0"
      >
        {books.length ? (
          <>
            <div className="mt-[1rem] mb-[1.5rem] flex items-center justify-between">
              <p className="text-text-muted">共有 {books.length} 筆結果</p>
              <ShareButton />
            </div>
            {books.map((row, index) => (
              <BookCard
                // Some bookstores give several books the same broken link.
                key={`${index} ${row.book.link}`}
                book={row.book}
                bookstore={row.bookstore}
                coverLoading={index < firstScreenBooks ? 'eager' : 'lazy'}
                onSelectBookstore={selectBookstore}
                onOpen={() => trackOpen(row, index)}
              />
            ))}
          </>
        ) : (
          <NoBooks shown={shown} />
        )}
      </Tabs.Content>
    </div>
  );
};

const ResultsPage = () => {
  const { searchId } = useParams({ from: '/searches/$searchId' });
  const order = useCurrentOrder();
  const { data: record } = useSuspenseQuery(searchRecordQuery(searchId));

  return <Results results={record.results} order={order} />;
};

export default ResultsPage;
