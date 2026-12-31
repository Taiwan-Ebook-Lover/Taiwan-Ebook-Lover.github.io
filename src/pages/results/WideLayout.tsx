import { type ReactNode, useRef } from 'react';
import { SidebarIcon } from '@/components/icons';
import { useSearchShortcut } from '@/hooks/useSearchShortcut';
import { track } from '@/lib/analytics';
import { useIsScrolledPast } from '@/lib/layout';
import { ToolbarBackToTop } from './BackToTop';
import BookstoreList from './BookstoreList';
import {
  type BookstoreEntry,
  hasRecord,
  headerCount,
  headerName,
  isListDimmed,
  type SearchOutcome,
} from './bookstoreEntries';
import BookstoreSwitcher from './BookstoreSwitcher';
import type { useCurrentSearch } from './currentSearch';
import FilterSortMenu from './FilterSortMenu';
import { editField, type KeywordEditing } from './keywordEditing';
import LogoLink from './LogoLink';
import MoreMenu from './MoreMenu';
import { type OverlayState, switcherState } from './overlay';
import SearchField from './SearchField';
import { describeSearch } from './searchSummary';

/*
 * The sizes of the prototype: `landscape` from `lg`, `desktop` from `xl` (docs/redesign-spec.md 1).
 * --rail is the sidebar, --pad the space beside the content, --mh the toolbar, --row a row of the
 * table, and --cover, --seller, --price and --gap its columns.
 */
const sizes =
  '[--cover:54px] [--gap:15px] [--mh:78px] [--pad:25px] [--price:128px] [--rail:250px] [--row:101px] [--seller:152px] [--field:260px] xl:[--gap:18px] xl:[--mh:80px] xl:[--pad:38px] xl:[--price:158px] xl:[--rail:280px] xl:[--row:98px] xl:[--seller:188px] xl:[--field:312px]';

/**
 * Keeps the width of the field in --field-width on the root element. The menus of the toolbar open in
 * portals and hang from the left edge of the field, which is narrower when the toolbar is full.
 */
const publishFieldWidth = (field: HTMLDivElement) => {
  const { style } = document.documentElement;
  const observer = new ResizeObserver(([{ contentRect }]) =>
    style.setProperty('--field-width', `${contentRect.width}px`),
  );
  observer.observe(field);
  return () => {
    observer.disconnect();
    style.removeProperty('--field-width');
  };
};

interface WideLayoutProps {
  search: ReturnType<typeof useCurrentSearch>;
  /** The bookstores of the search, once it has results. */
  entries: BookstoreEntry[] | undefined;
  current: BookstoreEntry | undefined;
  outcome: SearchOutcome | undefined;
  overlays: OverlayState;
  editing: KeywordEditing;
  /** The notice of a partial failure, above the names of the columns. */
  notice: ReactNode;
  isCollapsed: boolean;
  onCollapsedChange: (isCollapsed: boolean) => void;
  /** The heading of the page, for screen readers. */
  heading: ReactNode;
  children: ReactNode;
}

/**
 * The results page from `lg` (#192): the sidebar with the logo and the bookstores, the toolbar,
 * and the results below it. The window scrolls, and the toolbar stays at the top. Behind the page
 * are the bookshelf and the scrim, both fixed.
 */
const WideLayout = ({
  search,
  entries,
  current,
  outcome,
  overlays,
  editing,
  notice,
  isCollapsed,
  onCollapsedChange,
  heading,
  children,
}: WideLayoutProps) => {
  const isScrolled = useIsScrolledPast(1);
  const { keyword, setKeyword, bookstores, applyBookstores, order, applyOrder } = search;
  const hasSidebar = !isCollapsed;
  const count = current && headerCount(current);
  const hasTable = count !== undefined;
  const fieldRef = useRef<HTMLInputElement>(null);
  const switcher = switcherState(overlays);
  // 切換書店 of a narrower layout goes on in the sidebar, which has the same bookstores.
  const takeOverSwitcher = (sidebar: HTMLDivElement | null) => {
    if (!sidebar) return;
    sidebar.querySelector<HTMLElement>('[role=tab][data-state=active]')?.focus();
    switcher.onOpenChange(false);
  };
  useSearchShortcut(() => editField(fieldRef.current, editing));
  // Where the menus of the toolbar open, in the portals outside of this layout.
  const menuAnchor = `${sizes} ${hasSidebar ? '[--edge:var(--pad)]' : '[--edge:5vw]'} top-[calc(var(--mh)-11px)] [--menu-right:calc(var(--edge)+var(--field-width,var(--field))+74px)] [--sort-right:calc(var(--edge)+var(--field-width,var(--field))+16px)]`;
  // While the keyword is edited, the field is wider with 取消 beside it (170px, the 124px of the
  // prototype and 取消), the other tools are hidden, and the results dim.
  const dimClassName = editing.isEditing ? 'editing-dimmed' : '';

  return (
    <div className={`shelf-backdrop results-shelf min-h-dvh text-text ${sizes}`}>
      <div
        aria-hidden="true"
        className={`results-scrim pointer-events-none fixed inset-y-0 right-0 -z-1 ${hasSidebar ? 'left-(--rail)' : 'left-0'}`}
      />
      {hasSidebar && (
        <div
          ref={switcher.isOpen ? takeOverSwitcher : undefined}
          className="results-sidebar fixed inset-y-0 left-0 z-20 w-(--rail) overflow-y-auto px-[15px] pb-[24px]"
        >
          <div className="flex h-(--mh) items-center pl-[12px]">
            <LogoLink className="w-[46px]" />
          </div>
          <p aria-hidden="true" className="mx-[14px] my-[10px] text-[14px] text-sidebar-caption">
            書店
          </p>
          {entries && (
            <div className={isListDimmed(entries, outcome) ? 'results-dimmed' : ''}>
              <BookstoreList
                entries={entries}
                // The mini spines are wider than a number: the rows of the prototype make room for
                // them while the bookstores are searched (#198).
                itemClassName={
                  entries.some(({ status }) => status.type === 'pending')
                    ? 'h-[49px] gap-[5px]! px-[6px] xl:h-[46px] xl:gap-[7px]! xl:px-[12px]'
                    : undefined
                }
              />
            </div>
          )}
        </div>
      )}
      <div className={hasSidebar ? 'pl-(--rail)' : ''}>
        <header
          className={`sticky top-0 z-10 ${isScrolled ? 'results-header-scrolled' : ''} ${hasSidebar ? 'px-(--pad)' : 'px-[5vw]'}`}
        >
          {/* Above the names of the columns, which 最近搜尋 of the search field covers. */}
          <div className="relative z-1 flex h-(--mh) items-center gap-[11px] whitespace-nowrap xl:gap-[14px]">
            {!hasSidebar && <LogoLink className="w-[44px]" />}
            <button
              type="button"
              aria-label="書店側欄"
              aria-expanded={hasSidebar}
              onClick={() => {
                track('toggle_sidebar', { sidebar: hasSidebar ? 'collapsed' : 'expanded' });
                onCollapsedChange(hasSidebar);
              }}
              className="-m-[6px] mr-[-1px] flex size-[35px] shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-sidebar-toggle outline-offset-2 outline-focus hover:bg-glass-hover hover:text-text focus-visible:outline-2"
            >
              <SidebarIcon className="size-[23px]" />
            </button>
            {current && (
              <>
                {/* Not cut itself, so that the focus outline of the switcher stays whole. */}
                <h2 className="flex min-w-0 text-[20px] font-[630] text-heading xl:text-[23px]">
                  {!hasSidebar && entries ? (
                    <BookstoreSwitcher
                      entries={entries}
                      {...switcher}
                      triggerClassName="min-w-0 cursor-pointer truncate rounded-[8px] outline-offset-2 outline-focus hover:opacity-80 focus-visible:outline-2"
                    >
                      <span className="sr-only">切換書店：</span>
                      {headerName(current, outcome)}
                    </BookstoreSwitcher>
                  ) : (
                    <span className="truncate">{headerName(current, outcome)}</span>
                  )}
                </h2>
                {count !== undefined && (
                  <p className="shrink-0 text-[15px] text-text-muted">{count} 筆</p>
                )}
              </>
            )}
            <div className="flex-1" />
            {!editing.isEditing && (
              <>
                <ToolbarBackToTop />
                <div className="glass-toolbar flex h-[44px] shrink-0 items-center rounded-[30px] px-[1px]">
                  <FilterSortMenu
                    look="wide"
                    {...overlays}
                    bookstores={bookstores}
                    onApplyBookstores={applyBookstores}
                    order={order}
                    onApplyOrder={applyOrder}
                    anchorClassName={menuAnchor}
                  />
                  <MoreMenu
                    look="wide"
                    {...overlays}
                    canShare={hasRecord(entries)}
                    description={describeSearch(search.searchedKeyword, entries)}
                    anchorClassName={menuAnchor}
                  />
                </div>
              </>
            )}
            {/* The field grows into the room that the other parts leave, up to the width of the
                prototype. So the name of the bookstore stays whole when two conditions and 回到頁首 fill
                the toolbar. A narrow field has no room for the shortcut either. */}
            <div
              ref={publishFieldWidth}
              className={`@container flex min-w-[48px] grow-[1000] basis-0 ${editing.isEditing ? 'max-w-[calc(var(--field)+170px)]' : 'max-w-(--field)'}`}
            >
              <SearchField
                look="toolbar"
                hasKeyHints
                inputRef={fieldRef}
                value={keyword}
                onChange={setKeyword}
                editing={editing}
                overlays={overlays}
              />
            </div>
          </div>
          {notice && <div className="mt-[12px] mb-[14px]">{notice}</div>}
          {hasTable && (
            <div
              aria-hidden="true"
              className={`grid h-[35px] grid-cols-[var(--cover)_minmax(0,1fr)_var(--seller)_var(--price)] items-center gap-x-(--gap) border-b border-results-rule-strong text-[14px] text-text-muted ${dimClassName}`}
            >
              <span className="col-span-2">書名與作者</span>
              <span>書店</span>
              <span className="text-right">價格</span>
            </div>
          )}
        </header>
        <main className={`${hasSidebar ? 'px-(--pad)' : 'px-[5vw]'} ${dimClassName}`}>
          {heading}
          {children}
        </main>
      </div>
    </div>
  );
};

export default WideLayout;
