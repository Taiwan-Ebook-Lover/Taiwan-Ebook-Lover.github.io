import { faBoxOpen } from '@fortawesome/free-solid-svg-icons/faBoxOpen';
import { faCircleExclamation } from '@fortawesome/free-solid-svg-icons/faCircleExclamation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import { Tabs } from 'radix-ui';
import { useRef, useState } from 'react';
import { type Book, hasPrice, type SearchRecord, searchRecordQuery } from '@/api/searches';
import { scrollToTop } from '@/lib/scroll';
import type { Order } from '@/lib/searchParams';
import BookCard from './BookCard';
import BookstoreTabs from './BookstoreTabs';
import { useCurrentOrder } from './currentSearch';
import ShareButton from './ShareButton';

const allTab = 'all';

/** About as many books as fit on the first screen. Their covers load at once. */
const firstScreenBooks = 4;

/** Books without a price come last in both directions. */
const compareByPrice = (order: Order) => (a: Book, b: Book) => {
  if (!hasPrice(a) || !hasPrice(b)) return Number(hasPrice(b)) - Number(hasPrice(a));
  return order === 'priceAsc' ? a.price - b.price : b.price - a.price;
};

interface ResultsProps extends Pick<SearchRecord, 'results'> {
  order?: Order;
}

const Results = ({ results, order }: ResultsProps) => {
  const [currentTab, setCurrentTab] = useState(allTab);
  const tabsRef = useRef<HTMLDivElement>(null);

  const shown = results.filter(
    ({ bookstore }) => currentTab === allTab || bookstore.id === currentTab,
  );
  const failure = failureMessage(shown);
  // A failed bookstore has no books, so then there is nothing else to show.
  const hasOnlyFailures = shown.every(({ isOkay }) => !isOkay);
  const books = shown.flatMap(({ bookstore, books }) => books.map((book) => ({ book, bookstore })));
  if (order) {
    const compare = compareByPrice(order);
    books.sort((a, b) => compare(a.book, b.book));
  }

  const changeTab = (tab: string) => {
    setCurrentTab(tab);
    scrollToTop();
  };

  const selectBookstore = (id: string, { byKeyboard }: { byKeyboard: boolean }) => {
    // The card can go away with the old tab, and the focus on its button would be lost. This is
    // only for the keyboard, because the mouse does not need the focus.
    if (byKeyboard) {
      tabsRef.current?.querySelector<HTMLElement>(`[data-tab="${CSS.escape(id)}"]`)?.focus();
    }
    // The focus already chose the tab, but not for the mouse or when the tab is the current one.
    changeTab(id);
  };

  return (
    <Tabs.Root ref={tabsRef} value={currentTab} onValueChange={changeTab}>
      <BookstoreTabs
        tabs={[{ id: allTab, displayName: '全部' }, ...results.map(({ bookstore }) => bookstore)]}
        currentTab={currentTab}
      />
      {/* The scroll margins keep an element that gets the focus clear of the sticky tabs. */}
      <Tabs.Content
        value={currentTab}
        className="mx-auto max-w-[1200px] scroll-mt-[4rem] px-[1rem] **:scroll-mt-[4rem] xl:px-0"
      >
        {failure && !hasOnlyFailures && (
          <p className="mt-[1rem] text-text-muted">
            <FontAwesomeIcon icon={faCircleExclamation} className="mr-[0.5rem] text-warning" />
            {failure}
          </p>
        )}
        {books.length ? (
          <>
            <div className="mt-[1rem] mb-[1.5rem] flex items-center justify-between">
              <p className="text-text-muted">共有 {books.length} 筆結果</p>
              <ShareButton />
            </div>
            {books.map(({ book, bookstore }, index) => (
              <BookCard
                // Some bookstores give several books the same broken link.
                key={`${index} ${book.link}`}
                book={book}
                bookstore={bookstore}
                coverLoading={index < firstScreenBooks ? 'eager' : 'lazy'}
                onSelectBookstore={selectBookstore}
              />
            ))}
          </>
        ) : (
          <div className="flex flex-col items-center gap-[8px] py-[5rem]">
            <FontAwesomeIcon
              icon={hasOnlyFailures ? faCircleExclamation : faBoxOpen}
              className={`text-[5rem] ${hasOnlyFailures ? 'text-warning' : 'text-border'}`}
            />
            {hasOnlyFailures ? failure : '查無資料'}
          </div>
        )}
      </Tabs.Content>
    </Tabs.Root>
  );
};

/** Says which bookstores of the tab failed, or nothing when none did. */
const failureMessage = (results: SearchRecord['results']) => {
  const failed = results.filter(({ isOkay }) => !isOkay).map(({ bookstore }) => bookstore);
  if (!failed.length) return undefined;
  if (failed.length < results.length) {
    const names = failed.map(({ displayName }) => displayName).join('、');
    return `${names} 暫時無法搜尋，結果不包含${failed.length > 1 ? '這些' : '這家'}書店。`;
  }
  const subject = failed.length > 1 ? '所有書店' : `${failed[0].displayName} `;
  return `${subject}暫時無法搜尋，請稍後再試。`;
};

const ResultsPage = () => {
  const { searchId } = useParams({ from: '/searches/$searchId' });
  const order = useCurrentOrder();
  const { data: record } = useSuspenseQuery(searchRecordQuery(searchId));

  return <Results key={record.id} results={record.results} order={order} />;
};

export default ResultsPage;
