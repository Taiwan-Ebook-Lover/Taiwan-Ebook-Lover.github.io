import { type ReactNode, useRef } from 'react';
import { ChevronDownIcon } from '@/components/icons';
import { useSearchShortcut } from '@/hooks/useSearchShortcut';
import { useIsScrolledPast } from '@/lib/layout';
import AppliedTokens from './AppliedTokens';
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
import FilterSortMenu from './FilterSortMenu';
import { editField, type KeywordEditing } from './keywordEditing';
import LogoLink from './LogoLink';
import MoreMenu from './MoreMenu';
import { type OverlayState, switcherState } from './overlay';
import { currentBookstoreHeadingId } from './resultsView';
import SearchField from './SearchField';
import { describeSearch } from './searchSummary';

/** Where the menus of the toolbar open, for `FilterSortMenu` and `MoreMenu`. */
const menuAnchor = 'top-[73px] [--menu-right:348px] [--sort-right:332px]';

interface TabletLayoutProps {
  search: ReturnType<typeof useCurrentSearch>;
  /** The bookstores of the search, once it has results. */
  entries: BookstoreEntry[] | undefined;
  current: BookstoreEntry | undefined;
  outcome: SearchOutcome | undefined;
  overlays: OverlayState;
  editing: KeywordEditing;
  /** The notice of a partial failure, above the books. */
  notice: ReactNode;
  /** The heading of the page, for screen readers. */
  heading: ReactNode;
  children: ReactNode;
}

/**
 * The results page from `md` to `lg` (#193), the `tablet` of the prototype: a header with the logo,
 * the name of the bookstore, which opens 切換書店, and the number of books; on its right 回到頁首,
 * 篩選與排序 and ⋯ in a glass capsule, and the search field. What is applied shows below the header.
 * The window scrolls, and the header stays at the top.
 */
const TabletLayout = ({
  search,
  entries,
  current,
  outcome,
  overlays,
  editing,
  notice,
  heading,
  children,
}: TabletLayoutProps) => {
  const isScrolled = useIsScrolledPast(1);
  const { keyword, setKeyword, bookstores, applyBookstores, order, applyOrder } = search;
  const fieldRef = useRef<HTMLInputElement>(null);
  const toolRef = useRef<HTMLButtonElement>(null);
  // A token leaves with the focus on it, which goes to where the condition was applied.
  const removeToken = (remove: () => void) => () => {
    remove();
    toolRef.current?.focus();
  };
  useSearchShortcut(() => editField(fieldRef.current, editing));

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
                  {...switcherState(overlays)}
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
          {/* While the keyword is edited, the field is wider with 取消, and the tools are hidden. */}
          {!editing.isEditing && (
            <>
              <ToolbarBackToTop />
              <div className="glass-toolbar flex h-[44px] shrink-0 items-center rounded-[30px] px-[1px]">
                <FilterSortMenu
                  look="tablet"
                  {...overlays}
                  buttonRef={toolRef}
                  bookstores={bookstores}
                  onApplyBookstores={applyBookstores}
                  order={order}
                  onApplyOrder={applyOrder}
                  anchorClassName={menuAnchor}
                />
                <MoreMenu
                  look="tablet"
                  {...overlays}
                  canShare={hasRecord(entries)}
                  description={describeSearch(search.searchedKeyword, entries)}
                  anchorClassName={menuAnchor}
                />
              </div>
            </>
          )}
          <div className={`flex min-w-0 shrink ${editing.isEditing ? 'w-[460px]' : 'w-[290px]'}`}>
            <SearchField
              look="toolbar"
              inputRef={fieldRef}
              value={keyword}
              onChange={setKeyword}
              editing={editing}
              overlays={overlays}
            />
          </div>
        </div>
      </header>
      <main className={`overflow-x-clip px-[26px] ${editing.isEditing ? 'editing-dimmed' : ''}`}>
        {/* Before the heading, from which 回到頁首 and the Tab key go on to the books. */}
        <AppliedTokens
          bookstores={bookstores}
          order={order}
          onRemoveBookstores={removeToken(() => applyBookstores(undefined))}
          onRemoveOrder={removeToken(() => applyOrder(undefined))}
        />
        {heading}
        {notice && <div className="mt-[11px] mb-[16px]">{notice}</div>}
        {children}
      </main>
    </div>
  );
};

export default TabletLayout;
