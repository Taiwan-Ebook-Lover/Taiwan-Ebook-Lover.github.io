import { type CSSProperties, lazy, type ReactNode, Suspense, useRef } from 'react';
import { flushSync } from 'react-dom';
import { phoneCircleClassName } from '@/components/glass';
import { ChevronDownIcon, FilterIcon, MoreIcon, SearchIcon } from '@/components/icons';
import { useSearchShortcut } from '@/hooks/useSearchShortcut';
import { useIsScrolledPast } from '@/lib/layout';
import { useRecentSearches } from '@/lib/recentSearches';
import { sitePart } from '@/lib/siteParts';
import { backToTopFrom, PhoneBackToTop } from './BackToTop';
import {
  type BookstoreEntry,
  hasRecord,
  type SearchOutcome,
} from './bookstoreEntries';
import type { useCurrentSearch } from './currentSearch';
import { editField, type KeywordEditing, useKeyboardInset } from './keywordEditing';
import LogoLink from './LogoLink';
import { type OverlayState, switcherState } from './overlay';
import PhoneSwitcher from './PhoneSwitcher';
import { limitResultsPaintWait, useIsResultsPainted } from './resultsPaint';
import { allBookstores, currentBookstoreHeadingId, useResultsView } from './resultsView';
import SearchField from './SearchField';
import { describePhoneView, describeSearch, isAnyApplied } from './searchSummary';

// The menus load after the results are painted, unless the page showed another layout before.
const PhoneMoreMenu = lazy(sitePart(() => import('./MoreMenu')));
const PhoneFilterMenu = lazy(sitePart(() => import('./FilterSortMenu')));

interface PhoneLayoutProps {
  search: ReturnType<typeof useCurrentSearch>;
  /** The bookstores of the search, once it has results. */
  entries: BookstoreEntry[] | undefined;
  current: BookstoreEntry | undefined;
  outcome: SearchOutcome | undefined;
  overlays: OverlayState;
  editing: KeywordEditing;
  /** The notice of a partial failure, below the header. */
  notice: ReactNode;
  /** The heading of the page, for screen readers. */
  heading: ReactNode;
  /**
   * Whether the window had another layout before. Its results are painted then, and a menu can be
   * open, so the menus do not wait, and their code loads while the layout before still shows.
   */
  isSwitched: boolean;
  children: ReactNode;
}

/** The menus, until their code is loaded. */
const morePlaceholder = (
  <button
    type="button"
    disabled
    aria-label="更多操作"
    className={`${phoneCircleClassName} size-[44px]`}
  >
    <MoreIcon className="size-[1.22em]" />
  </button>
);
const filterPlaceholder = (isApplied: boolean) => (
  <button
    type="button"
    disabled
    aria-label="篩選與排序"
    className={`${phoneCircleClassName} size-[52px] ${isApplied ? 'phone-chosen' : ''}`}
  >
    <FilterIcon className="size-[1.22em]" />
  </button>
);

interface PhoneMenuProps extends Pick<PhoneLayoutProps, 'isSwitched'> {
  placeholder: ReactNode;
  children: ReactNode;
}

/** A menu, or its placeholder until the results are painted and its code is loaded. */
const PhoneMenu = ({ isSwitched, placeholder, children }: PhoneMenuProps) => {
  const isPainted = useIsResultsPainted();
  // Without a boundary of its own, the layout before stays until the menu is there.
  if (isSwitched) return children;
  return isPainted ? <Suspense fallback={placeholder}>{children}</Suspense> : placeholder;
};

/** The hint of the field at the bottom, which shows no keyword: the header has it. */
const phoneFieldHint = '搜尋書名或 ISBN';

type PhoneBarProps = Pick<
  PhoneLayoutProps,
  'search' | 'entries' | 'overlays' | 'editing' | 'isSwitched'
>;

/**
 * The bar at the bottom: the search field and 篩選與排序. Once the page is scrolled, 回到頁首 shows
 * on the left and the field becomes a button with a magnifier. While the keyword is edited, the
 * field is above the keyboard of the system, with 取消 in place of 篩選與排序.
 */
const PhoneBar = ({ search, entries, overlays, editing, isSwitched }: PhoneBarProps) => {
  const isScrolled = useIsScrolledPast(backToTopFrom);
  const keyboardInset = useKeyboardInset();
  const inputRef = useRef<HTMLInputElement>(null);
  const magnifierRef = useRef<HTMLButtonElement>(null);
  const { keyword, setKeyword, bookstores, applyBookstores, order, applyOrder } = search;
  const { isEditing } = editing;
  const hasField = !isScrolled || isEditing;
  const { view } = useResultsView();
  // Green whenever the visitor does not look at everything, as on the home page once a single
  // bookstore is applied (#210): one bookstore, a filter, or an order other than 綜合排序.
  const isApplied = isAnyApplied(search) || view !== allBookstores;

  // The field shows up in the same press, so that a phone opens its keyboard for it.
  const openField = () => {
    flushSync(() => editing.begin());
    editField(inputRef.current, editing);
  };
  useSearchShortcut(() => (hasField ? editField(inputRef.current, editing) : openField()));

  // Only the buttons take taps: the shade above them lets them through to the books.
  return (
    <div
      style={isEditing ? ({ '--keyboard-inset': `${keyboardInset}px` } as CSSProperties) : undefined}
      className={`fixed inset-x-0 flex items-center *:pointer-events-auto ${
        isEditing
          ? 'phone-editing-bar bottom-(--keyboard-inset) z-30 px-[14px] pt-[10px] pb-[max(10px,env(safe-area-inset-bottom))]'
          : 'phone-bar pointer-events-none bottom-0 z-10 gap-[10px] px-[17px] pt-[20px] pb-[calc(24px+env(safe-area-inset-bottom))]'
      }`}
    >
      {hasField ? (
        <SearchField
          look="phone"
          inputRef={inputRef}
          collapsedRef={magnifierRef}
          value={isEditing ? keyword : ''}
          placeholder={isEditing ? undefined : phoneFieldHint}
          onChange={setKeyword}
          editing={editing}
          overlays={overlays}
        />
      ) : (
        <>
          <PhoneBackToTop className={`${phoneCircleClassName} mr-auto size-[52px]`} />
          <button
            ref={magnifierRef}
            type="button"
            aria-label="搜尋"
            onClick={openField}
            className={`${phoneCircleClassName} size-[52px]`}
          >
            <SearchIcon className="size-[1.22em]" />
          </button>
        </>
      )}
      {!isEditing && (
        <PhoneMenu isSwitched={isSwitched} placeholder={filterPlaceholder(isApplied)}>
          <PhoneFilterMenu
            look="phone"
            {...overlays}
            bookstores={bookstores}
            onApplyBookstores={applyBookstores}
            order={order}
            onApplyOrder={applyOrder}
            isHighlighted={isApplied}
            description={describeSearch(search.searchedKeyword, entries)}
          />
        </PhoneMenu>
      )}
    </div>
  );
};

/**
 * Over the page while the keyword is edited: 最近搜尋, which the field shows, or else what the field
 * is for. The page stays where it was.
 */
const EditingGuide = ({ hasRecentSearches }: { hasRecentSearches: boolean }) => (
  <div className="fixed inset-0 z-20 text-heading">
    <h2 className="px-[20px] pt-[23px] pb-[14px] text-[27px] leading-[1.3] font-[650]">搜尋</h2>
    {!hasRecentSearches && (
      <div className="mx-auto mt-[123px] px-[20px] text-center text-[14px] text-sidebar-caption">
        <SearchIcon className="mx-auto size-[42px] text-accent" />
        <p className="mt-[14px] mb-[8px] text-[21px] font-semibold text-heading">搜尋電子書</p>
        <p>輸入書名或 ISBN，按鍵盤的「搜尋」送出。</p>
      </div>
    )}
  </div>
);

/**
 * The results page below `md` (#193), the `mobile` of the prototype: a header with the logo, the
 * keyword, and the bookstore with its number of books, which opens 切換書店; ⋯ on its right; and
 * the bar at the bottom. The window scrolls, and the header and the bar stay.
 */
const PhoneLayout = ({
  search,
  entries,
  current,
  outcome,
  overlays,
  editing,
  isSwitched,
  notice,
  heading,
  children,
}: PhoneLayoutProps) => {
  const isScrolled = useIsScrolledPast(1);
  const hasRecentSearches = useRecentSearches(search.keyword).length > 0;
  // While the keyword is edited, the guide takes the place of the page, which keeps its scrolling.
  const pageClassName = editing.isEditing ? 'invisible' : '';

  return (
    <div
      ref={limitResultsPaintWait}
      className="shelf-backdrop results-shelf results-phone min-h-dvh text-text"
    >
      <div
        aria-hidden="true"
        className="results-scrim pointer-events-none fixed inset-0 -z-1"
      />
      <header
        className={`sticky top-0 z-10 flex h-[78px] items-center gap-[12px] px-[17px] py-[8px] ${isScrolled ? 'phone-header-scrolled' : ''} ${pageClassName}`}
      >
        <LogoLink className="w-[44px]" />
        <div className="min-w-0 flex-1">
          {/* The heading of the page already says the keyword to screen readers. */}
          <p
            aria-hidden="true"
            className="truncate text-[21px] leading-[1.4] font-[650] tracking-[0.02em] text-heading"
          >
            {outcome === 'expired' ? '搜尋結果' : search.searchedKeyword}
          </p>
          {current && entries && (
            <h2 id={currentBookstoreHeadingId} className="mt-px flex">
              <PhoneSwitcher
                entries={entries}
                {...switcherState(overlays)}
                limitedTo={search.searchedBookstores?.length}
                // The line of text is 18px high. `press-area` lets a finger hit more than it.
                triggerClassName="press-area flex min-w-0 cursor-pointer items-center gap-[4px] rounded-[6px] text-[13px] leading-[18px] font-medium tracking-[0.02em] text-sidebar-caption outline-offset-2 outline-focus focus-visible:outline-2"
              >
                <span className="sr-only">切換書店：</span>
                <span className="truncate">{describePhoneView(current, search)}</span>
                <ChevronDownIcon className="h-[1.22em] w-[15px] shrink-0" />
              </PhoneSwitcher>
            </h2>
          )}
        </div>
        <PhoneMenu isSwitched={isSwitched} placeholder={morePlaceholder}>
          <PhoneMoreMenu
            look="phone"
            {...overlays}
            canShare={hasRecord(entries)}
            description={describeSearch(search.searchedKeyword, entries)}
          />
        </PhoneMenu>
      </header>
      {/* The space at the bottom keeps the last book above the bar. */}
      <main
        className={`overflow-x-clip px-[17px] pb-[calc(96px+env(safe-area-inset-bottom))] ${pageClassName}`}
      >
        {heading}
        {notice && <div className="mt-[10px]">{notice}</div>}
        {children}
      </main>
      {editing.isEditing && <EditingGuide hasRecentSearches={hasRecentSearches} />}
      <PhoneBar
        search={search}
        entries={entries}
        overlays={overlays}
        editing={editing}
        isSwitched={isSwitched}
      />
    </div>
  );
};

export default PhoneLayout;
