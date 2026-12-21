import { useQuery } from '@tanstack/react-query';
import { Outlet, useParams, useRouterState } from '@tanstack/react-router';
import { Tabs } from 'radix-ui';
import { lazy, Suspense, useRef, useState } from 'react';
import { useBookstores } from '@/api/bookstores';
import { searchRecordQuery } from '@/api/searches';
import { track } from '@/lib/analytics';
import { useResultsLayout } from '@/lib/layout';
import { scrollToTop } from '@/lib/scroll';
import { setSidebarCollapsed, useIsSidebarCollapsed } from '@/lib/sidebar';
import { resultsHeadingId } from './BackToTop';
import { toBookstoreEntries, toPendingEntries } from './bookstoreEntries';
import { useCurrentSearch } from './currentSearch';
import PhoneLayout from './PhoneLayout';
import { allBookstores, ResultsViewContext } from './resultsView';

// Phones never load the code of the larger layouts, which keeps the results quick to show there.
const TabletLayout = lazy(() => import('./TabletLayout'));
const WideLayout = lazy(() => import('./WideLayout'));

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
  const layout = useResultsLayout();
  const isCollapsed = useIsSidebarCollapsed();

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

  // A search that runs lists the bookstores it includes, each one still searched (`busy`).
  const isSearching = useRouterState({
    select: ({ matches }) => matches.some(({ status }) => status === 'pending'),
  });
  const { data: bookstores } = useBookstores();
  const pendingEntries =
    !searchId && isSearching && bookstores
      ? toPendingEntries(search.searchedBookstores, bookstores)
      : undefined;
  const entries = results ? toBookstoreEntries(results) : pendingEntries;
  const current = entries?.find(({ id }) => id === view);
  const heading = (
    // 回到頁首 moves the focus here, at the start of the results.
    <h1 id={resultsHeadingId} tabIndex={-1} className="sr-only">
      {search.searchedKeyword ? `「${search.searchedKeyword}」的搜尋結果` : '搜尋結果'}
    </h1>
  );
  const layoutProps = { search, entries, current, heading, children: <Outlet /> };

  return (
    <ResultsViewContext value={{ view, selectView }}>
      <Tabs.Root
        value={view}
        onValueChange={selectView}
        orientation="vertical"
        // Only the sidebar chooses a bookstore with an arrow key. In a switcher, which closes when a
        // bookstore is chosen, an arrow key only moves.
        activationMode={layout === 'wide' && !isCollapsed ? 'automatic' : 'manual'}
      >
        {layout === 'phone' && <PhoneLayout {...layoutProps} />}
        {layout === 'tablet' && (
          <Suspense>
            <TabletLayout {...layoutProps} />
          </Suspense>
        )}
        {layout === 'wide' && (
          <Suspense>
            <WideLayout
              {...layoutProps}
              isCollapsed={isCollapsed}
              onCollapsedChange={setSidebarCollapsed}
            />
          </Suspense>
        )}
      </Tabs.Root>
    </ResultsViewContext>
  );
};

export default ResultsLayout;
