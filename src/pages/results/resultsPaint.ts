import { useSyncExternalStore } from 'react';

/*
 * A phone is measured by the largest content of its results. What it does not need for them, the
 * photo of the shelf and the code of its menus, waits until the browser reports them painted, so
 * that it does not slow them down. The root element gets `results-painted` then, and
 * src/index.css lets the photo load; until then the tiny preview shows, as before the `load` event
 * (src/lib/shelfBackdrop.mts). It stays for later searches, which find both in the cache.
 */

/** How long a phone waits at most, for a page without results, or a paint that is never reported. */
const latestPaint = 1000;

let isPainted = false;
const listeners = new Set<() => void>();

const markPainted = () => {
  if (isPainted) return;
  isPainted = true;
  document.documentElement.classList.add('results-painted');
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Whether the results of a phone are painted, or the wait is over. */
export const useIsResultsPainted = () =>
  useSyncExternalStore(
    subscribe,
    () => isPainted,
    () => false,
  );

/** A ref for an element that renders with the results: waits until the browser paints them. */
export const awaitResultsPaint = (node: HTMLElement | null) => {
  if (!node || isPainted) return;
  const renderedAt = performance.now();
  if (!PerformanceObserver.supportedEntryTypes.includes('largest-contentful-paint')) {
    const frame = requestAnimationFrame(() => requestAnimationFrame(markPainted));
    return () => cancelAnimationFrame(frame);
  }
  const observer = new PerformanceObserver((list) => {
    if (list.getEntries().some(({ startTime }) => startTime >= renderedAt)) markPainted();
  });
  observer.observe({ type: 'largest-contentful-paint', buffered: true });
  return () => observer.disconnect();
};

/** A ref for the layout of a phone: the wait ends a second after it shows, at the latest. */
export const limitResultsPaintWait = (node: HTMLElement | null) => {
  if (!node || isPainted) return;
  const timer = setTimeout(markPainted, latestPaint);
  return () => clearTimeout(timer);
};
