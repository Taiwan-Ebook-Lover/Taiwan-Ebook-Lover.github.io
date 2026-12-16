import type { HistoryState } from '@tanstack/react-router';

declare module '@tanstack/react-router' {
  interface HistoryState {
    changesOnlyOrder?: boolean;
  }
}

/** The history state of a navigation that only changes the order of the results. */
export const orderChange: HistoryState = { changesOnlyOrder: true };

export const isOrderChange = (state: HistoryState) => state.changesOnlyOrder === true;
