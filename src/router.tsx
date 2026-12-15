import {
  createRootRoute,
  createRoute,
  createRouter,
  type ErrorComponentProps,
  lazyRouteComponent,
  redirect,
} from '@tanstack/react-router';
import { bookstoresQuery } from '@/api/bookstores';
import { newSearchQuery, SearchRecordNotFoundError, searchRecordQuery } from '@/api/searches';
import { queryClient } from '@/lib/queryClient';
import {
  parseSearch,
  stringifySearch,
  validateOrder,
  validateSearchSettings,
} from '@/lib/searchParams';
import HomePage from '@/pages/home/HomePage';
import BooksLoading from '@/pages/results/BooksLoading';
import SearchNotice from '@/pages/results/SearchNotice';
import RootLayout from '@/pages/RootLayout';

const ResultsLayout = lazyRouteComponent(() => import('@/pages/results/ResultsLayout'));
const ResultsPage = lazyRouteComponent(() => import('@/pages/results/ResultsPage'));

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
  pendingComponent: BooksLoading,
  errorComponent: ({ error }: ErrorComponentProps) => (
    <SearchNotice>
      {error instanceof SearchRecordNotFoundError
        ? '找不到該紀錄，請重新搜尋。'
        : 'oops！搜尋出了點問題，請稍後再試。'}
    </SearchNotice>
  ),
};

// Runs the search, then shows it at the address of its record.
const searchRoute = createRoute({
  ...resultsOptions,
  getParentRoute: () => resultsRoute,
  path: '/',
  validateSearch: validateSearchSettings,
  loaderDeps: ({ search }) => search,
  loader: async ({ deps: { q, bookstores, order }, location }) => {
    if (!q) throw redirect({ to: '/', replace: true });
    const query = newSearchQuery({ keyword: q, bookstores });
    // The router runs the loader of a failed search again, but a new order is no reason to.
    const failure = queryClient.getQueryState(query.queryKey)?.error;
    if (failure && location.state.changesOnlyOrder) throw failure;
    const searchId = await queryClient.fetchQuery(query);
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

  interface HistoryState {
    changesOnlyOrder?: boolean;
  }
}
