import { useSyncExternalStore } from 'react';
import { applyTheme } from '@/lib/applyTheme.mts';

export type ThemePreference = 'system' | 'light' | 'dark';

const storageKey = 'theme';

const readSavedPreference = (): ThemePreference => {
  try {
    const saved = localStorage.getItem(storageKey);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  } catch {
    return 'system';
  }
};

let preference = readSavedPreference();
const listeners = new Set<() => void>();

const changePreference = (next: ThemePreference) => {
  preference = next;
  applyTheme(preference);
  listeners.forEach((listener) => listener());
};

window
  .matchMedia('(prefers-color-scheme: dark)')
  .addEventListener('change', () => applyTheme(preference));

// Another tab changed the choice. The key is null when that tab cleared the whole storage.
window.addEventListener('storage', ({ key }) => {
  if (key === storageKey || key === null) changePreference(readSavedPreference());
});

export const getThemePreference = () => preference;

export const setThemePreference = (next: ThemePreference) => {
  changePreference(next);
  try {
    localStorage.setItem(storageKey, next);
  } catch {
    // The browser blocks storage, so the choice lasts until the page is closed.
  }
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useThemePreference = () => useSyncExternalStore(subscribe, () => preference);
