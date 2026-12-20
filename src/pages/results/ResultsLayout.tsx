import { useQuery } from '@tanstack/react-query';
import { Link, Outlet, useParams } from '@tanstack/react-router';
import { Tabs } from 'radix-ui';
import { lazy, type ReactNode, Suspense, useRef, useState } from 'react';
import { searchRecordQuery } from '@/api/searches';
import logo from '@/assets/images/logo/ebook-logo.svg';
import AppearanceMenu from '@/components/AppearanceMenu';
import BookstoreFilter from '@/components/BookstoreFilter';
import BookstoreOptions from '@/components/BookstoreOptions';
import GetApp from '@/components/GetApp';
import KeywordForm from '@/components/KeywordForm';
import OrderBySelect from '@/components/OrderBySelect';
import { track } from '@/lib/analytics';
import { useIsWideLayout } from '@/lib/layout';
import { scrollToTop } from '@/lib/scroll';
import BackToTop, { resultsHeadingId } from './BackToTop';
import { toBookstoreEntries } from './bookstoreEntries';
import { useCurrentSearch } from './currentSearch';
import { allBookstores, ResultsViewContext } from './resultsView';
import SearchPanel, { PanelSection } from './SearchPanel';

// Phones never load the code of the wide layout, which keeps the results quick to show there.
const WideLayout = lazy(() => import('./WideLayout'));

/** The 外觀 button in the look of phase one, until #193 and #197. */
const narrowAppearanceClassName =
  'size-[2.5rem] rounded-sm border border-border-on-primary bg-surface text-lg text-text transition-colors -outline-offset-2 outline-text hover:border-primary-hover focus-visible:outline-2 data-[state=open]:border-primary-hover';

/** The layout of phase one, below `lg`, until #193. */
const NarrowLayout = ({
  search,
  heading,
}: {
  search: ReturnType<typeof useCurrentSearch>;
  heading: ReactNode;
}) => {
  const { keyword, setKeyword, bookstores, setBookstores, order, changeOrder } = search;
  const orderSelect = <OrderBySelect value={order} onChange={changeOrder} />;

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <header className="grid grid-cols-[1fr_auto_1fr] items-center bg-primary p-[1rem] text-on-primary shadow-header md:flex md:justify-between">
        <SearchPanel
          onConfirm={() => search.search('results_panel')}
          onDismiss={() => search.searchIfEdited('results_panel')}
        >
          {(confirm) => (
            <>
              <PanelSection title="「書名關鍵字」或「ISBN」">
                <KeywordForm value={keyword} onChange={setKeyword} onSearch={confirm} />
              </PanelSection>
              <PanelSection title="篩選書店">
                <BookstoreOptions value={bookstores} onChange={setBookstores} columns={1} />
              </PanelSection>
              <PanelSection title="結果排序">{orderSelect}</PanelSection>
            </>
          )}
        </SearchPanel>
        <Link to="/" onClick={() => track('click_logo', {})} className="flex w-fit items-center">
          <img src={logo} alt="回首頁" className="mx-[0.5rem] h-[2.5rem]" />
          <span className="hidden text-[1.5rem] leading-[1.5] font-light md:inline">
            台灣電子書搜尋
          </span>
        </Link>
        <div className="flex items-center gap-[0.5rem] justify-self-end whitespace-nowrap">
          <AppearanceMenu triggerClassName={narrowAppearanceClassName} />
          <GetApp triggerClassName="text-on-primary" />
        </div>
      </header>
      <div className="mx-auto mt-[1.5rem] mb-[1rem] hidden w-full max-w-[1200px] px-[1rem] md:flex xl:px-0">
        <KeywordForm
          value={keyword}
          onChange={setKeyword}
          onSearch={() => search.search('results_bar')}
        />
        <div className="ml-[1.5rem] flex shrink-0 gap-[1rem]">
          <BookstoreFilter
            value={bookstores}
            onChange={setBookstores}
            onConfirm={() => search.search('results_bar')}
          />
          {orderSelect}
        </div>
      </div>
      <main className="flex flex-1 flex-col overflow-x-clip">
        {heading}
        <Outlet />
      </main>
      <BackToTop />
    </div>
  );
};

/**
 * The results page around its routes: the search that the visitor can change, the bookstore they
 * look at, and the layout for the width of the window. A window that is resized switches the
 * layout and keeps all of these (ADR 0014).
 */
const ResultsLayout = () => {
  const search = useCurrentSearch();
  const { searchId } = useParams({ strict: false });
  // The route loader fetches the record. This only reads it from the cache.
  const { data: record } = useQuery({ ...searchRecordQuery(searchId ?? ''), enabled: false });
  const isWide = useIsWideLayout();
  const [isCollapsed, setIsCollapsed] = useState(false);

  // A new search starts with all of its bookstores.
  const [chosen, setChosen] = useState({ searchId, view: allBookstores });
  const results = searchId ? record?.results : undefined;
  const isInSearch = results?.some(({ bookstore }) => bookstore.id === chosen.view);
  const view = chosen.searchId === searchId && isInSearch ? chosen.view : allBookstores;

  const trackedView = useRef({ searchId, view });
  const selectView = (next: string) => {
    // The keyboard chooses a tab twice: once with the focus and once with the key.
    const tracked = trackedView.current;
    if (tracked.searchId !== searchId || tracked.view !== next) {
      track('select_bookstore_tab', { tab: next });
    }
    trackedView.current = { searchId, view: next };
    setChosen({ searchId, view: next });
    scrollToTop();
  };

  const entries = results && toBookstoreEntries(results);
  const heading = (
    // 回到頁首 moves the focus here, at the start of the results.
    <h1 id={resultsHeadingId} tabIndex={-1} className="sr-only">
      {search.searchedKeyword ? `「${search.searchedKeyword}」的搜尋結果` : '搜尋結果'}
    </h1>
  );

  return (
    <ResultsViewContext value={{ view, selectView }}>
      <Tabs.Root
        value={view}
        onValueChange={selectView}
        orientation={isWide ? 'vertical' : 'horizontal'}
        // In the switcher, which closes when a bookstore is chosen, an arrow key only moves.
        activationMode={isWide && isCollapsed ? 'manual' : 'automatic'}
      >
        {isWide ? (
          <Suspense>
            <WideLayout
              search={search}
              entries={entries}
              current={entries?.find(({ id }) => id === view)}
              isCollapsed={isCollapsed}
              onCollapsedChange={setIsCollapsed}
              heading={heading}
            >
              <Outlet />
            </WideLayout>
          </Suspense>
        ) : (
          <NarrowLayout search={search} heading={heading} />
        )}
      </Tabs.Root>
    </ResultsViewContext>
  );
};

export default ResultsLayout;
