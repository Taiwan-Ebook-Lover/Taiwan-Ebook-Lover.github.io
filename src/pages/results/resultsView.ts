import { createContext, useContext } from 'react';

/** The view of every bookstore in the search, as opposed to one of them. */
export const allBookstores = 'all';

interface ResultsView {
  /** The bookstore that the visitor looks at, or `allBookstores`. It is never in the URL. */
  view: string;
  /** Shows the results of one bookstore, or of all. The search does not run again. */
  selectView: (view: string) => void;
}

/**
 * The layout keeps the view, because the sidebar and the toolbar show it too, and it outlives a
 * switch between the narrow and the wide layout. It is UI state that is not in the URL (ADR 0005):
 * the bookstore that the visitor looks at is not part of the search settings, or of a shared link.
 */
export const ResultsViewContext = createContext<ResultsView>({
  view: allBookstores,
  selectView: () => {},
});

export const useResultsView = () => useContext(ResultsViewContext);

/** The heading at the start of the results, for screen readers. */
export const resultsHeadingId = 'results-heading';

/**
 * Moves the focus to the start of the results, where the next Tab key goes on, before the button
 * that has it goes away.
 */
export const focusResults = () =>
  document.getElementById(resultsHeadingId)?.focus({ preventScroll: true });

/**
 * Below `lg`, the heading with the current bookstore, which names the results. The list of the
 * bookstores is only in the switcher, which is closed most of the time.
 */
export const currentBookstoreHeadingId = 'current-bookstore';
