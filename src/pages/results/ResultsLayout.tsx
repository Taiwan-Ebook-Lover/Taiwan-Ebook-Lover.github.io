import { useQuery } from '@tanstack/react-query';
import { Outlet, useChildMatches, useParams, useRouterState } from '@tanstack/react-router';
import { Tabs } from 'radix-ui';
import { lazy, Suspense, useRef, useState } from 'react';
import { useBookstores } from '@/api/bookstores';
import { useShownResults } from '@/api/retries';
import { SearchRecordNotFoundError, searchRecordQuery } from '@/api/searches';
import { track } from '@/lib/analytics';
import { useResultsLayout } from '@/lib/layout';
import { scrollToTop } from '@/lib/scroll';
import { setSidebarCollapsed, useIsSidebarCollapsed } from '@/lib/sidebar';
import { sitePart } from '@/lib/siteParts';
import {
  type BookstoreEntry,
  hasRecord,
  type SearchOutcome,
  toBookstoreEntries,
  toOutcome,
  toPendingEntries,
  toUnknownEntries,
} from './bookstoreEntries';
import { useCurrentSearch } from './currentSearch';
import { useKeywordEditing } from './keywordEditing';
import type { Overlay } from './overlay';
import PhoneLayout from './PhoneLayout';
import { PartialFailureNotice } from './ResultsMessage';
import { allBookstores, resultsHeadingId, ResultsViewContext } from './resultsView';

// A phone shows its results without waiting for the code of the larger layouts.
const TabletLayout = lazy(sitePart(() => import('./TabletLayout')));
const WideLayout = lazy(sitePart(() => import('./WideLayout')));

/**
 * The results page around its routes: the search that the visitor can change, the bookstore they
 * look at, what is open or edited, and the layout for the width of the window. A window that is
 * resized switches the layout and keeps all of these (ADR 0014).
 */
const ResultsLayout = () => {
  const search = useCurrentSearch();
  const { searchId } = useParams({ strict: false });
  // The route loader fetches the record. This only reads it from the cache.
  const { data: record } = useQuery({ ...searchRecordQuery(searchId ?? ''), enabled: false });
  const recordResults = useShownResults(record);
  const layout = useResultsLayout();
  const isCollapsed = useIsSidebarCollapsed();
  const [firstLayout] = useState(layout);
  const [isSwitched, setIsSwitched] = useState(false);
  if (layout !== firstLayout && !isSwitched) setIsSwitched(true);
  const [overlay, setOverlay] = useState<Overlay>();
  const editing = useKeywordEditing(search);

  // A new search starts with all of its bookstores.
  const [chosen, setChosen] = useState({ searchId, view: allBookstores });
  const results = searchId ? recordResults : undefined;
  const isInSearch = results?.some(({ bookstore }) => bookstore.id === chosen.view);
  const view = chosen.searchId === searchId && isInSearch ? chosen.view : allBookstores;

  const trackedView = useRef({ searchId, view });
  const selectView = (next: string) => {
    // The keyboard chooses a tab twice: once with the focus and once with the key.
    const tracked = trackedView.current;
    // 查看全部結果 of a phone can be the first choice in a search, which shows all of them already.
    const before = tracked.searchId === searchId ? tracked.view : view;
    if (before !== next) track('select_bookstore_tab', { tab: next });
    trackedView.current = { searchId, view: next };
    setChosen({ searchId, view: next });
    scrollToTop();
  };

  // A search that runs lists the bookstores it includes, each one still searched (`busy`).
  const isSearching = useRouterState({
    select: ({ matches }) => matches.some(({ status }) => status === 'pending'),
  });
  // A search without a record: one that could not run, or a shared link whose record is gone.
  const failure = useChildMatches({
    select: (matches) => (matches[0]?.status === 'error' ? matches[0].error : undefined),
  });
  // The loading message of a search, in the place of its results.
  const isPending = useChildMatches({ select: (matches) => matches[0]?.status === 'pending' });
  const { data: bookstores } = useBookstores();
  let outcome: SearchOutcome | undefined;
  let entries: BookstoreEntry[] | undefined;
  if (results) {
    outcome = toOutcome(results);
    entries = toBookstoreEntries(results, Boolean(search.searchedBookstores));
  } else if (failure) {
    outcome = failure instanceof SearchRecordNotFoundError ? 'expired' : 'error';
    // A shared link has no record, and so no bookstores: all of them, as for any shared search.
    entries = bookstores && toUnknownEntries(search.searchedBookstores, bookstores);
  } else if (!searchId && isSearching && bookstores) {
    entries = toPendingEntries(search.searchedBookstores, bookstores);
  }
  const current = entries?.find(({ id }) => id === view);
  // An overlay without its button is closed, so that it does not open again with the button: the
  // editing hides the tools, only the editing shows 最近搜尋, and the visitor can go back to a search
  // without a record.
  const hasLostButton =
    (overlay?.type === 'erase') !== editing.isEditing ||
    (overlay?.type === 'share' && !hasRecord(entries)) ||
    (overlay?.type === 'switcher' && !current);
  if (overlay && hasLostButton) setOverlay(undefined);
  const heading = (
    // 回到頁首, 重試 and 查看全部結果 move the focus here, at the start of the results.
    <h1 id={resultsHeadingId} tabIndex={-1} className="sr-only">
      {search.searchedKeyword ? `「${search.searchedKeyword}」的搜尋結果` : '搜尋結果'}
    </h1>
  );
  const notice = outcome === 'partial' && view === allBookstores && entries && (
    <PartialFailureNotice entries={entries} />
  );
  const layoutProps = {
    search,
    entries,
    current,
    outcome,
    overlays: { overlay, onOverlayChange: setOverlay },
    editing,
    notice,
    heading,
    // The bookstores of a running search control the panel of 全部書店, which holds its message.
    children: isPending ? (
      <Tabs.Content value={allBookstores}>
        <Outlet />
      </Tabs.Content>
    ) : (
      <Outlet />
    ),
  };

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
        {/* One boundary for all of them: the layout before stays until the code of the next one is
            loaded (`useResultsLayout`), so that nothing that is open goes away in between. */}
        <Suspense>
          {layout === 'phone' && <PhoneLayout {...layoutProps} isSwitched={isSwitched} />}
          {layout === 'tablet' && <TabletLayout {...layoutProps} />}
          {layout === 'wide' && (
            <WideLayout
              {...layoutProps}
              isCollapsed={isCollapsed}
              onCollapsedChange={setSidebarCollapsed}
            />
          )}
        </Suspense>
      </Tabs.Root>
    </ResultsViewContext>
  );
};

export default ResultsLayout;
