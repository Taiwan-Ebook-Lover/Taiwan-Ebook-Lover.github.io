import { faBoxOpen } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import { Tabs } from 'radix-ui';
import { useState } from 'react';
import { type SearchRecord, searchRecordQuery } from '@/api/searches';
import { scrollToTop } from '@/lib/scroll';
import BookCard from './BookCard';
import BookstoreTabs from './BookstoreTabs';
import ShareButton from './ShareButton';

const allTab = 'all';

/** About as many books as fit on the first screen. Their covers load at once. */
const firstScreenBooks = 4;

const Results = ({ results }: Pick<SearchRecord, 'results'>) => {
  const [currentTab, setCurrentTab] = useState(allTab);

  const books = results
    .filter(({ bookstore }) => currentTab === allTab || bookstore.id === currentTab)
    .flatMap(({ bookstore, books }) => books.map((book) => ({ book, bookstore })));

  const changeTab = (tab: string) => {
    setCurrentTab(tab);
    scrollToTop();
  };

  return (
    <Tabs.Root value={currentTab} onValueChange={changeTab}>
      <BookstoreTabs
        tabs={[{ id: allTab, displayName: '全部' }, ...results.map(({ bookstore }) => bookstore)]}
        currentTab={currentTab}
      />
      <Tabs.Content value={currentTab} className="mx-auto max-w-[1200px] px-[1rem] xl:px-0">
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
                onSelectBookstore={changeTab}
              />
            ))}
          </>
        ) : (
          <div className="flex flex-col items-center gap-[8px] py-[5rem]">
            <FontAwesomeIcon icon={faBoxOpen} className="text-[5rem] text-border" />
            查無資料
          </div>
        )}
      </Tabs.Content>
    </Tabs.Root>
  );
};

const ResultsPage = () => {
  const { searchId } = useParams({ from: '/searches/$searchId' });
  const { data: record } = useSuspenseQuery(searchRecordQuery(searchId));

  return <Results key={record.id} results={record.results} />;
};

export default ResultsPage;
