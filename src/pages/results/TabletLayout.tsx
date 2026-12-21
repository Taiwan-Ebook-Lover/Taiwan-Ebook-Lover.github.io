import type { ReactNode } from 'react';
import { ChevronDownIcon } from '@/components/icons';
import KeywordForm from '@/components/KeywordForm';
import { useIsScrolledPast } from '@/lib/layout';
import { ToolbarBackToTop } from './BackToTop';
import {
  type BookstoreEntry,
  hasRecord,
  headerCount,
  headerName,
  type SearchOutcome,
} from './bookstoreEntries';
import BookstoreSwitcher from './BookstoreSwitcher';
import type { useCurrentSearch } from './currentSearch';
import LogoLink from './LogoLink';
import { FilterMenu, MoreMenu } from './NarrowTools';
import { currentBookstoreHeadingId } from './resultsView';

interface TabletLayoutProps {
  search: ReturnType<typeof useCurrentSearch>;
  /** The bookstores of the search, once it has results. */
  entries: BookstoreEntry[] | undefined;
  current: BookstoreEntry | undefined;
  outcome: SearchOutcome | undefined;
  /** The notice of a partial failure, above the books. */
  notice: ReactNode;
  /** The heading of the page, for screen readers. */
  heading: ReactNode;
  children: ReactNode;
}

/**
 * The results page from `md` to `lg` (#193), the `tablet` of the prototype: a header with the logo,
 * the name of the bookstore, which opens 切換書店, and the number of books; on its right 回到頁首,
 * 篩選與排序 and ⋯ in a glass capsule, and the search field. The window scrolls, and the header stays at the top.
 */
const TabletLayout = ({
  search,
  entries,
  current,
  outcome,
  notice,
  heading,
  children,
}: TabletLayoutProps) => {
  const isScrolled = useIsScrolledPast(1);
  const { keyword, setKeyword, bookstores, setBookstores, order, changeOrder } = search;

  return (
    <div className="shelf-backdrop results-shelf results-tablet min-h-dvh text-text">
      <div
        aria-hidden="true"
        className="results-scrim pointer-events-none fixed inset-0 -z-1"
      />
      <header
        className={`sticky top-0 z-10 px-[26px] ${isScrolled ? 'results-header-scrolled' : ''}`}
      >
        <div className="flex h-[84px] items-center gap-[11px] border-b border-results-rule-strong whitespace-nowrap">
          <LogoLink className="w-[42px]" />
          {current && entries && (
            <>
              {/* Not cut itself, so that the focus outline of the switcher stays whole. */}
              <h2
                id={currentBookstoreHeadingId}
                className="flex min-w-0 text-[20px] font-[630] text-heading"
              >
                <BookstoreSwitcher
                  entries={entries}
                  anchorClassName="top-[73px] left-[56px]"
                  triggerClassName="flex min-w-0 cursor-pointer items-center gap-[6px] rounded-[8px] outline-offset-2 outline-focus hover:opacity-80 focus-visible:outline-2"
                >
                  <span className="sr-only">切換書店：</span>
                  <span className="truncate">{headerName(current, outcome)}</span>
                  <ChevronDownIcon className="h-[1.22em] w-[17px] shrink-0" />
                </BookstoreSwitcher>
              </h2>
              {headerCount(current) !== undefined && (
                <p className="shrink-0 text-[15px] text-text-muted">{headerCount(current)} 筆</p>
              )}
            </>
          )}
          <div className="flex-1" />
          <ToolbarBackToTop />
          <div className="glass-toolbar flex h-[44px] shrink-0 items-center rounded-[30px] px-[1px]">
            <FilterMenu
              look="tablet"
              bookstores={bookstores}
              onBookstoresChange={setBookstores}
              onConfirmBookstores={() => search.search('results_bar')}
              order={order}
              onOrderChange={changeOrder}
              isApplied={Boolean(order || search.searchedBookstores)}
            />
            <MoreMenu look="tablet" canShare={hasRecord(entries)} />
          </div>
          <div className="w-[290px] min-w-0 shrink">
            <KeywordForm
              look="toolbar"
              value={keyword}
              onChange={setKeyword}
              onSearch={() => search.search('results_bar')}
            />
          </div>
        </div>
      </header>
      <main className="overflow-x-clip px-[26px]">
        {heading}
        {notice && <div className="mt-[11px] mb-[16px]">{notice}</div>}
        {children}
      </main>
    </div>
  );
};

export default TabletLayout;
