// Long enough for the page to show its content first. Loading the Sentry SDK earlier makes the LCP
// more than half a second slower.
const settleDelayMs = 3000;

/** Resolves when the page has been loaded for a while, so that a download no longer slows it. */
export const pageSettled = () =>
  new Promise<void>((resolve) => {
    const wait = () => setTimeout(resolve, settleDelayMs);
    if (document.readyState === 'complete') wait();
    else window.addEventListener('load', wait, { once: true });
  });
