import { useDeferredValue, useSyncExternalStore } from 'react';

/**
 * The layouts of the results page, from `md` and `lg` in src/index.css (ADR 0014): the phone, the
 * tablet with a list and a popover of the bookstores, and from `lg` the sidebar and the table. The
 * layout depends only on the width, so a window that is resized switches it, and keeps the search
 * and the bookstore that the visitor looks at.
 */
const tablet = window.matchMedia('(min-width: 48rem)');
const wide = window.matchMedia('(min-width: 62rem)');

export type ResultsLayoutName = 'phone' | 'tablet' | 'wide';

const subscribe = (onChange: () => void) => {
  tablet.addEventListener('change', onChange);
  wide.addEventListener('change', onChange);
  return () => {
    tablet.removeEventListener('change', onChange);
    wide.removeEventListener('change', onChange);
  };
};

const currentLayout = (): ResultsLayoutName => {
  if (wide.matches) return 'wide';
  return tablet.matches ? 'tablet' : 'phone';
};

/**
 * The layout for the width of the window. A switch is deferred: while the code of the next layout
 * loads, React keeps the one before, in place of an empty page.
 */
export const useResultsLayout = () =>
  useDeferredValue(useSyncExternalStore(subscribe, currentLayout));

export const useIsWideLayout = () => useResultsLayout() === 'wide';

const subscribeToScroll = (onChange: () => void) => {
  window.addEventListener('scroll', onChange, { passive: true });
  return () => window.removeEventListener('scroll', onChange);
};

/** Whether the page is scrolled at least this far. It renders again only when that changes. */
export const useIsScrolledPast = (top: number) =>
  useSyncExternalStore(subscribeToScroll, () => window.scrollY >= top);
