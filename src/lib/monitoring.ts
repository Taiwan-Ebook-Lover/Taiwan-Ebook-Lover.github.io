import type { Bookstore } from '@/api/bookstores';

type Sentry = typeof import('./sentry');

type ErrorHint = Parameters<Sentry['captureException']>[1];

export interface BookstoreFailure {
  searchId: string;
  bookstore: Bookstore;
  status: string;
  /** The message of the error in the crawler. */
  error?: string;
}

export interface FetchCall {
  input: [url: string, init?: RequestInit];
  response: Response;
  startTimestamp: number;
  endTimestamp: number;
}

// Long enough for the page to show its content first. Loading the SDK earlier makes the LCP
// more than half a second slower.
const loadDelayMs = 3000;

let loadNow = () => {};

/** Resolves when the page has been loaded for a while, or earlier when `loadNow` is called. */
const readyForSentry = () =>
  new Promise<void>((resolve) => {
    loadNow = resolve;
    const wait = () => setTimeout(resolve, loadDelayMs);
    if (document.readyState === 'complete') wait();
    else window.addEventListener('load', wait, { once: true });
  });

// Never in development, because `vite` also reads the DSN from a local `.env` file.
const isEnabled = import.meta.env.PROD && import.meta.env.VITE_SENTRY_DSN;

const sentry: Promise<Sentry> | undefined = isEnabled
  ? readyForSentry().then(() => import('./sentry'))
  : undefined;

let isRecording = false;

/** Runs `action` as soon as the SDK is there. It never is for a visitor who blocks it. */
const withSentry = (action: (sentry: Sentry) => void) => {
  sentry?.then(action, () => {});
};

export const reportError = (error: unknown, hint?: ErrorHint) => {
  withSentry(({ captureException }) => captureException(error, hint));
  // The visitor may leave a broken page soon.
  loadNow();
};

export const reportBookstoreFailure = (failure: BookstoreFailure) =>
  withSentry(({ captureBookstoreFailure }) => captureBookstoreFailure(failure));

/** `fetch`, with the request and the response in the replay even before the SDK is there. */
export const recordedFetch = async (...input: FetchCall['input']): Promise<Response> => {
  if (!sentry || isRecording) return fetch(...input);
  const startTimestamp = Date.now();
  const response = await fetch(...input);
  const call = { input, response: response.clone(), startTimestamp, endTimestamp: Date.now() };
  withSentry(({ addFetchCall }) => addFetchCall(call));
  return response;
};

if (sentry) {
  const unhandled = { mechanism: { handled: false, type: 'auto.browser.global_handlers' } };
  const onError = ({ error }: ErrorEvent) => {
    if (error) reportError(error, unhandled);
  };
  const onRejection = ({ reason }: PromiseRejectionEvent) => reportError(reason, unhandled);
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);

  withSentry(() => {
    // From here on the SDK does all of this itself.
    isRecording = true;
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
  });
}
