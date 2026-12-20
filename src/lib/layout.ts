import { useSyncExternalStore } from 'react';

/**
 * From `lg` in src/index.css, the results page has the sidebar and the table (ADR 0014). The
 * layout depends only on the width, so a window that is resized switches it, and keeps the search
 * and the bookstore that the visitor looks at.
 */
const wide = window.matchMedia('(min-width: 62rem)');

const subscribe = (onChange: () => void) => {
  wide.addEventListener('change', onChange);
  return () => wide.removeEventListener('change', onChange);
};

export const useIsWideLayout = () => useSyncExternalStore(subscribe, () => wide.matches);

const subscribeToScroll = (onChange: () => void) => {
  window.addEventListener('scroll', onChange, { passive: true });
  return () => window.removeEventListener('scroll', onChange);
};

/** Whether the page is scrolled at least this far. It renders again only when that changes. */
export const useIsScrolledPast = (top: number) =>
  useSyncExternalStore(subscribeToScroll, () => window.scrollY >= top);
