// The Sentry SDK is a third of the site's JavaScript. Only `monitoring.ts` may import this
// file, and only with `import()`, so that the SDK stays out of the main bundle.
import * as Sentry from '@sentry/react';
import { router } from '@/router';
import type { BookstoreFailure, FetchCall } from './monitoring';

// An empty VITE_API_BASE_URL means that the API has the same origin as the site.
const apiUrl = new URL(`${import.meta.env.VITE_API_BASE_URL}/v1/`, window.location.origin).href;
const escapedApiUrl = apiUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.MODE,
  release: import.meta.env.VITE_SENTRY_RELEASE || undefined,
  // The stack of a message would only point to this file.
  attachStacktrace: false,
  // Nobody signs in here, so there is no reason to store who a visitor is.
  dataCollection: { userInfo: false, cookies: false },
  integrations: [
    Sentry.tanstackRouterBrowserTracingIntegration(router),
    Sentry.replayIntegration({
      // The site only shows public search results. Inputs and images keep their default mask.
      maskAllText: false,
      // A string would also match in the middle of another address.
      networkDetailAllowUrls: [new RegExp(`^${escapedApiUrl}`)],
    }),
  ],
  tracesSampleRate: 0.1,
  // An extra request header would make the browser send a preflight to the search API first.
  tracePropagationTargets: [],
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 1,
  // Errors of browser extensions, by the script they come from and by their message.
  denyUrls: [/^(chrome|moz|safari|safari-web)-extension:/, /^webkit-masked-url:/],
  ignoreErrors: [
    'Extension context invalidated',
    'Receiving end does not exist',
    'A listener indicated an asynchronous response by returning true',
    'runtime.sendMessage',
    // Not an error of the site: someone opened the address of a record that does not exist.
    /^No search record has the id /,
    // A part of the site did not load, in the words of Chrome, Firefox and Safari. A Deploy
    // removes the files of the Release before it, so this happens on every page that was opened
    // earlier, and the router then loads that page again.
    'Failed to fetch dynamically imported module',
    'error loading dynamically imported module',
    'Importing a module script failed',
  ],
});

export const captureException = Sentry.captureException;

export const captureBookstoreFailure = ({ searchId, bookstore, status, error }: BookstoreFailure) =>
  Sentry.captureMessage(`Bookstore search failed: ${bookstore.displayName}`, {
    level: 'error',
    fingerprint: ['bookstore-failure', bookstore.id],
    tags: { bookstore: bookstore.displayName, 'bookstore.status': status },
    contexts: { 'Bookstore search': { searchId, bookstoreId: bookstore.id, status, error } },
  });

/** Adds a request that was sent before the SDK could see it, as if the SDK had recorded it. */
export const addFetchCall = ({ input, response, startTimestamp, endTimestamp }: FetchCall) => {
  const [url, init] = input;
  Sentry.addBreadcrumb(
    {
      category: 'fetch',
      type: 'http',
      timestamp: endTimestamp / 1000,
      data: { method: init?.method ?? 'GET', url, status_code: response.status },
    },
    { input, response, startTimestamp, endTimestamp },
  );
};
