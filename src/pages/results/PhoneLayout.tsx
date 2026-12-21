import { lazy, type ReactNode, Suspense, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { phoneCircleClassName } from '@/components/glass';
import { ChevronDownIcon, FilterIcon, MoreIcon, SearchIcon } from '@/components/icons';
import KeywordForm from '@/components/KeywordForm';
import { useIsScrolledPast } from '@/lib/layout';
import { backToTopFrom, PhoneBackToTop } from './BackToTop';
import {
  type BookstoreEntry,
  hasRecord,
  headerCount,
  type SearchOutcome,
} from './bookstoreEntries';
import type { useCurrentSearch } from './currentSearch';
import LogoLink from './LogoLink';
import PhoneSwitcher from './PhoneSwitcher';
import { limitResultsPaintWait, useIsResultsPainted } from './resultsPaint';
import { allBookstores, currentBookstoreHeadingId, useResultsView } from './resultsView';

// The menus of the transition load after the results are painted (#196, #197).
const PhoneMoreMenu = lazy(() =>
  import('./NarrowTools').then(({ MoreMenu }) => ({ default: MoreMenu })),
);
const PhoneFilterMenu = lazy(() =>
  import('./NarrowTools').then(({ FilterMenu }) => ({ default: FilterMenu })),
);

interface PhoneLayoutProps {
  search: ReturnType<typeof useCurrentSearch>;
  /** The bookstores of the search, once it has results. */
  entries: BookstoreEntry[] | undefined;
  current: BookstoreEntry | undefined;
  outcome: SearchOutcome | undefined;
  /** The notice of a partial failure, below the header. */
  notice: ReactNode;
  /** The heading of the page, for screen readers. */
  heading: ReactNode;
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

/** `全部書店 · 56 筆`, or only the name when the bookstore has no books. */
const describe = (entry: BookstoreEntry) => {
  const count = headerCount(entry);
  return count === undefined ? entry.name : `${entry.name} · ${count} 筆`;
};

/**
 * The bar at the bottom: the search field and 篩選與排序. Once the page is scrolled, 回到頁首 shows
 * on the left and the field becomes a button with a magnifier, which opens the field again.
 */
const PhoneBar = ({ search }: Pick<PhoneLayoutProps, 'search'>) => {
  const isScrolled = useIsScrolledPast(backToTopFrom);
  const [isEditing, setIsEditing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { keyword, setKeyword, bookstores, setBookstores, order, changeOrder } = search;
  const hasField = !isScrolled || isEditing;
  const isPainted = useIsResultsPainted();
  const { view } = useResultsView();
  // Green whenever the visitor does not look at everything, as on the home page once a single
  // bookstore is applied (#210): one bookstore, a filter, or an order other than 綜合排序.
  const isApplied = Boolean(order || search.searchedBookstores) || view !== allBookstores;

  const openField = () => {
    flushSync(() => setIsEditing(true));
    inputRef.current?.focus();
  };

  return (
    // Only the buttons take taps: the shade above them lets them through to the books.
    <div className="phone-bar pointer-events-none fixed inset-x-0 bottom-0 z-10 flex items-center gap-[10px] px-[17px] pt-[20px] pb-[calc(24px+env(safe-area-inset-bottom))] *:pointer-events-auto">
      {hasField ? (
        <div
          className="min-w-0 flex-1"
          onFocus={() => setIsEditing(true)}
          onBlur={({ currentTarget, relatedTarget }) => {
            if (!currentTarget.contains(relatedTarget)) setIsEditing(false);
          }}
        >
          <KeywordForm
            look="phone"
            inputRef={inputRef}
            value={keyword}
            onChange={setKeyword}
            onSearch={() => search.search('results_bar')}
          />
        </div>
      ) : (
        <>
          <PhoneBackToTop className={`${phoneCircleClassName} mr-auto size-[52px]`} />
          <button
            type="button"
            aria-label="搜尋"
            onClick={openField}
            className={`${phoneCircleClassName} size-[52px]`}
          >
            <SearchIcon className="size-[1.22em]" />
          </button>
        </>
      )}
      {isPainted ? (
        <Suspense fallback={filterPlaceholder(isApplied)}>
          <PhoneFilterMenu
            look="phone"
            bookstores={bookstores}
            onBookstoresChange={setBookstores}
            onConfirmBookstores={() => search.search('results_bar')}
            order={order}
            onOrderChange={changeOrder}
            isApplied={isApplied}
          />
        </Suspense>
      ) : (
        filterPlaceholder(isApplied)
      )}
    </div>
  );
};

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
  notice,
  heading,
  children,
}: PhoneLayoutProps) => {
  const isScrolled = useIsScrolledPast(1);
  const isPainted = useIsResultsPainted();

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
        className={`sticky top-0 z-10 flex h-[78px] items-center gap-[12px] px-[17px] py-[8px] ${isScrolled ? 'phone-header-scrolled' : ''}`}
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
                limitedTo={search.searchedBookstores?.length}
                triggerClassName="flex min-w-0 cursor-pointer items-center gap-[4px] rounded-[6px] text-[13px] leading-[18px] font-medium tracking-[0.02em] text-sidebar-caption outline-offset-2 outline-focus focus-visible:outline-2"
              >
                <span className="sr-only">切換書店：</span>
                <span className="truncate">{describe(current)}</span>
                <ChevronDownIcon className="h-[1.22em] w-[15px] shrink-0" />
              </PhoneSwitcher>
            </h2>
          )}
        </div>
        {isPainted ? (
          <Suspense fallback={morePlaceholder}>
            <PhoneMoreMenu look="phone" canShare={hasRecord(entries)} />
          </Suspense>
        ) : (
          morePlaceholder
        )}
      </header>
      {/* The space at the bottom keeps the last book above the bar. */}
      <main className="overflow-x-clip px-[17px] pb-[calc(96px+env(safe-area-inset-bottom))]">
        {heading}
        {notice && <div className="mt-[10px]">{notice}</div>}
        {children}
      </main>
      <PhoneBar search={search} />
    </div>
  );
};

export default PhoneLayout;
