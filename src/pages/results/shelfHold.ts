/** Once the largest content painted, a phone has nothing left that the photo could slow down. */
const latestAfterPaint = 1000;

const release = () => document.documentElement.classList.add('results-painted');

/**
 * The photo of the shelf behind a phone waits until the results are painted, so that it does not
 * slow down their largest content, which is what a phone is measured by. The tiny preview shows
 * until then, as before the `load` event (src/lib/shelfBackdrop.mts). Put this ref on an element
 * that renders with the results. The root element gets `results-painted` when the browser reports
 * the largest content painted after it, or a second later when a smaller one never reports, and
 * src/index.css lets the photo load. It stays for later searches, which find the photo cached.
 */
export const showShelfAfterPaint = (node: HTMLElement | null) => {
  if (!node || document.documentElement.classList.contains('results-painted')) return;
  const mountedAt = performance.now();
  const timer = setTimeout(release, latestAfterPaint);
  const observer =
    typeof PerformanceObserver === 'function' &&
    PerformanceObserver.supportedEntryTypes.includes('largest-contentful-paint')
      ? new PerformanceObserver((list) => {
          if (list.getEntries().some(({ startTime }) => startTime >= mountedAt)) release();
        })
      : undefined;
  observer?.observe({ type: 'largest-contentful-paint', buffered: true });
  return () => {
    clearTimeout(timer);
    observer?.disconnect();
  };
};
