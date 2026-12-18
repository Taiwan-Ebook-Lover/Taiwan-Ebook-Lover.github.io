import type { HistoryState } from '@tanstack/react-router';
import type { SearchOrigin } from '@/lib/analytics';

declare module '@tanstack/react-router' {
  interface HistoryState {
    changesOnlyOrder?: boolean;
    /** Where the visitor started the search that this navigation runs. */
    searchOrigin?: SearchOrigin;
  }
}

/** The history state of a navigation that only changes the order of the results. */
export const orderChange: HistoryState = { changesOnlyOrder: true };

export const isOrderChange = (state: HistoryState) => state.changesOnlyOrder === true;
