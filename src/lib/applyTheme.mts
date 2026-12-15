/**
 * Shows the chosen theme, or the saved one, or the one the system asks for.
 *
 * vite.config.mts also copies the source of this function into index.html and 404.html, to run
 * before the first paint. So it must not use anything that is defined outside of it.
 */
export function applyTheme(chosen?: string) {
  let theme = chosen;
  try {
    theme ??= localStorage.getItem('theme') ?? undefined;
  } catch {
    // The browser blocks storage.
  }
  if (theme !== 'light' && theme !== 'dark') {
    try {
      theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      theme = 'light';
    }
  }
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}
