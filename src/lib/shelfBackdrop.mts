/**
 * Lets the bookshelf photo of `shelf-backdrop` (src/index.css) load once the page has loaded, so
 * that it does not slow down the code and the first content (ADR 0014).
 *
 * vite.config.mts copies the source of this function into index.html and 404.html, so it must not
 * use anything that is defined outside of it.
 */
export function loadShelfAfterPage() {
  addEventListener('load', () => document.documentElement.classList.add('shelf-loaded'));
}
