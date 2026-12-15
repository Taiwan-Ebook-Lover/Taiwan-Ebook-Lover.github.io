import {
  createRootRoute,
  createRoute,
  createRouter,
  type ErrorComponentProps,
  lazyRouteComponent,
  redirect,
} from '@tanstack/react-router';
import { newSearchQuery, SearchRecordNotFoundError, searchRecordQuery } from '@/api/searches';
import { queryClient } from '@/lib/queryClient';
import { parseSearch, stringifySearch } from '@/lib/searchParams';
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

interface SearchParams {
  q?: string;
  /** The ids of the bookstores to search. All of them are searched without it. */
  bookstores?: string[];
}

const resultsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/searches',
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
  validateSearch: ({ q, bookstores }: Record<string, unknown>): SearchParams => {
    const ids = [bookstores].flat().filter((id) => typeof id === 'string');
    return {
      q: typeof q === 'string' ? q : undefined,
      bookstores: ids.length ? ids : undefined,
    };
  },
  loaderDeps: ({ search }) => search,
  loader: async ({ deps: { q, bookstores } }) => {
    if (!q) throw redirect({ to: '/', replace: true });
    const searchId = await queryClient.fetchQuery(newSearchQuery({ keyword: q, bookstores }));
    throw redirect({ to: '/searches/$searchId', params: { searchId }, replace: true });
  },
});

const searchRecordRoute = createRoute({
  ...resultsOptions,
  getParentRoute: () => resultsRoute,
  path: '$searchId',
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
}
