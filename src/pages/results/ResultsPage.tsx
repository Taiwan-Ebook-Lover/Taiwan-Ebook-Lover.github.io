import { faBoxOpen } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import { Tabs } from 'radix-ui';
import { useState } from 'react';
import { type SearchRecord, searchRecordQuery } from '@/api/searches';
import BookCard from './BookCard';
import BookstoreTabs from './BookstoreTabs';
import SearchNotice from './SearchNotice';

const allTab = 'all';

const Results = ({ results }: Pick<SearchRecord, 'results'>) => {
  const [currentTab, setCurrentTab] = useState(allTab);

  const books = results
    .filter(({ bookstore }) => currentTab === allTab || bookstore.id === currentTab)
    .flatMap(({ bookstore, books }) => books.map((book) => ({ book, bookstore })));

  const changeTab = (tab: string) => {
    setCurrentTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <Tabs.Root value={currentTab} onValueChange={changeTab}>
      <BookstoreTabs
        tabs={[{ id: allTab, displayName: '全部' }, ...results.map(({ bookstore }) => bookstore)]}
        currentTab={currentTab}
      />
      <Tabs.Content
        value={currentTab}
        className="mx-auto max-w-[1200px] px-[1rem] outline-none xl:px-0"
      >
        {books.length ? (
          <>
            <p className="mt-[1rem] mb-[1.5rem] leading-[32px] text-text-muted">
              共有 {books.length} 筆結果
            </p>
            {books.map(({ book, bookstore }) => (
              <BookCard
                key={`${bookstore.id} ${book.link}`}
                book={book}
                bookstore={bookstore}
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

  if (!record) return <SearchNotice>找不到該紀錄，請重新搜尋。</SearchNotice>;
  return <Results key={record.id} results={record.results} />;
};

export default ResultsPage;
