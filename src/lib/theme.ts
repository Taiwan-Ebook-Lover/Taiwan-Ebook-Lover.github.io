export type ThemePreference = 'system' | 'light' | 'dark';

const storageKey = 'theme';
const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

const readSavedPreference = (): ThemePreference => {
  try {
    const saved = localStorage.getItem(storageKey);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  } catch {
    return 'system';
  }
};

let preference = readSavedPreference();

// The inline scripts in index.html and public/404.html do the same before the first paint.
const applyTheme = () => {
  const isDark = preference === 'dark' || (preference === 'system' && systemDark.matches);
  const theme = isDark ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
};

systemDark.addEventListener('change', applyTheme);

export const getThemePreference = () => preference;

export const setThemePreference = (next: ThemePreference) => {
  preference = next;
  applyTheme();
  try {
    localStorage.setItem(storageKey, next);
  } catch {
    // The browser blocks storage, so the choice lasts until the page is closed.
  }
};
