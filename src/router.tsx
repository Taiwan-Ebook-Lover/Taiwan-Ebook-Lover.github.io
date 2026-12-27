import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  redirect,
} from '@tanstack/react-router';
import { bookstoresQuery, refreshBookstores } from '@/api/bookstores';
import { keepRetriesOf } from '@/api/retries';
import { newSearchQuery, searchRecordQuery } from '@/api/searches';
import { filterParameters, orderName, track } from '@/lib/analytics';
import { queryClient } from '@/lib/queryClient';
import {
  parseSearch,
  stringifySearch,
  validateOrder,
  validateSearchSettings,
} from '@/lib/searchParams';
import { sitePart } from '@/lib/siteParts';
import HomePage from '@/pages/home/HomePage';
import SearchLoading from '@/pages/results/SearchLoading';
import RootLayout from '@/pages/RootLayout';

const ResultsLayout = lazyRouteComponent(
  sitePart(() => import('@/pages/results/ResultsLayout')),
);
const ResultsPage = lazyRouteComponent(sitePart(() => import('@/pages/results/ResultsPage')));

const rootRoute = createRootRoute({ component: RootLayout });

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: HomePage,
});

const resultsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/searches',
  // The filter needs the bookstores, and the results do not wait for them. This is not a
  // `loader`, because then the loading screen of the routes below would appear too late.
  beforeLoad: () => {
    void queryClient.prefetchQuery(bookstoresQuery);
  },
  component: ResultsLayout,
});

const resultsOptions = {
  pendingComponent: SearchLoading,
  // Loads with the results, so that the code of the home page does not grow.
  errorComponent: lazyRouteComponent(
    sitePart(() => import('@/pages/results/ResultsMessage')),
    'FailedSearch',
  ),
};

// Runs the search, then shows it at the address of its record.
const searchRoute = createRoute({
  ...resultsOptions,
  getParentRoute: () => resultsRoute,
  path: '/',
  validateSearch: validateSearchSettings,
  loaderDeps: ({ search }) => search,
  loader: async ({ deps: { q, bookstores, order }, location, abortController }) => {
    if (!q) throw redirect({ to: '/', replace: true });
    const query = newSearchQuery({ keyword: q, bookstores }, location.state.searchRun);
    const earlier = queryClient.getQueryState(query.queryKey);
    // The router leaves a record only once the search ends, and the visitor can go back before.
    keepRetriesOf();
    // A new order, or going back to a search that was left or has failed, runs this loader again
    // for the same search. Only a search that the visitor starts asks the bookstores.
    if (earlier?.error) throw earlier.error;
    const isNewSearch = !earlier;
    if (isNewSearch) {
      refreshBookstores();
      track('search', {
        search_term: q,
        search_origin: location.state.searchOrigin ?? 'link',
        ...filterParameters(bookstores),
        order: orderName(order),
      });
    }
    const searchId = await queryClient.fetchQuery(query).catch((error: unknown) => {
      if (isNewSearch) track('search_error', { search_term: q });
      throw error;
    });
    const results = queryClient.getQueryData(searchRecordQuery(searchId).queryKey)?.results;
    // The router aborts a loader when the visitor has gone elsewhere, and then nobody sees these.
    if (results && !abortController.signal.aborted) {
      track('view_search_results', {
        search_term: q,
        result_count: results.reduce((count, { books }) => count + books.length, 0),
        bookstore_count: results.length,
        failed_bookstore_count: results.filter(({ isOkay }) => !isOkay).length,
      });
    }
    throw redirect({
      to: '/searches/$searchId',
      params: { searchId },
      search: { order },
      replace: true,
    });
  },
});

const searchRecordRoute = createRoute({
  ...resultsOptions,
  getParentRoute: () => resultsRoute,
  path: '$searchId',
  // The record has the keyword and the bookstores, so the URL adds only the order (ADR 0005).
  validateSearch: validateOrder,
  // Returns nothing, so that the results are kept only in the query cache.
  loader: async ({ params }) => {
    await queryClient.fetchQuery(searchRecordQuery(params.searchId));
  },
  // A record that the visitor goes back to is the one that was searched, without its retries
  // (ADR 0014). The router says `onStay` for another record, and for a new order of this one.
  onLeave: () => keepRetriesOf(),
  onStay: ({ params }) => keepRetriesOf(params.searchId),
  component: ResultsPage,
});

const legacySearchRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/search/$',
  beforeLoad: ({ location }) => {
    throw redirect({ href: location.href.replace(/^\/search/, '/searches'), replace: true });
  },
});

const unknownRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '$',
  beforeLoad: () => {
    throw redirect({ to: '/', replace: true });
  },
});

export const router = createRouter({
  routeTree: rootRoute.addChildren([
    homeRoute,
    resultsRoute.addChildren([searchRoute, searchRecordRoute]),
    legacySearchRoute,
    unknownRoute,
  ]),
  parseSearch,
  stringifySearch,
  // Show the loading screen at once, and only for as long as the search takes.
  defaultPendingMs: 0,
  defaultPendingMinMs: 0,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
