/**
 * Shows higher contrast when the visitor turned it on, or, without a choice of the visitor, when
 * the system asks for more contrast. src/index.css reads data-contrast="more".
 *
 * vite.config.mts also copies the source of this function into index.html and 404.html, to run
 * before the first paint. So it must not use anything that is defined outside of it.
 */
export function applyContrast(chosen?: string) {
  let contrast = chosen;
  try {
    contrast ??= localStorage.getItem('contrast') ?? undefined;
  } catch {
    // The browser blocks storage.
  }
  if (contrast !== 'more' && contrast !== 'normal') {
    try {
      contrast = matchMedia('(prefers-contrast: more)').matches ? 'more' : 'normal';
    } catch {
      contrast = 'normal';
    }
  }
  document.documentElement.dataset.contrast = contrast;
}
