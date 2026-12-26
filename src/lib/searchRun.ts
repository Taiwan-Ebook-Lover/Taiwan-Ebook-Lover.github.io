import type { HistoryState } from '@tanstack/react-router';
import type { SearchOrigin } from '@/lib/analytics';

declare module '@tanstack/react-router' {
  interface HistoryState {
    /** Where the visitor started the search that this navigation runs. */
    searchOrigin?: SearchOrigin;
    /**
     * Tells the search that this navigation runs from an earlier one with the same settings. It
     * stays in the history entry, so that going back to a search that still runs finds it.
     */
    searchRun?: number;
  }
}

/** The history state of a search that the visitor starts. */
export const newRun = (searchOrigin: SearchOrigin): HistoryState => ({
  searchOrigin,
  searchRun: Date.now(),
});

/** The history state of a navigation that changes only the order, so it runs no new search. */
export const sameRun = ({ searchRun }: HistoryState): HistoryState => ({ searchRun });
