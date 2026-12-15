import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  redirect,
} from '@tanstack/react-router';
import { parseSearch, stringifySearch } from '@/lib/searchParams';
import HomePage from '@/pages/home/HomePage';
import RootLayout from '@/pages/RootLayout';

const ResultsPage = lazyRouteComponent(() => import('@/pages/results/ResultsPage'));

const rootRoute = createRootRoute({ component: RootLayout });

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: HomePage,
});

const searchRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/searches',
  validateSearch: ({ q }: Record<string, unknown>): { q?: string } => ({
    q: typeof q === 'string' ? q : undefined,
  }),
  beforeLoad: ({ search }) => {
    if (!search.q) throw redirect({ to: '/', replace: true });
  },
  component: ResultsPage,
});

const searchRecordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/searches/$searchId',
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
    searchRoute,
    searchRecordRoute,
    legacySearchRoute,
    unknownRoute,
  ]),
  parseSearch,
  stringifySearch,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
