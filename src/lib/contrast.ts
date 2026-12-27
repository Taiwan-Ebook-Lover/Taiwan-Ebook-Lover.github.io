import { useSyncExternalStore } from 'react';
import { applyContrast } from '@/lib/applyContrast.mts';

/** What the visitor sees: the colors of the prototype, or the ones for WCAG AA (ADR 0014). */
export type Contrast = 'more' | 'normal';

const storageKey = 'contrast';
const systemQuery = '(prefers-contrast: more)';

/** The choice of the visitor, or `undefined` while the system decides. */
const readSavedChoice = (): Contrast | undefined => {
  try {
    const saved = localStorage.getItem(storageKey);
    return saved === 'more' || saved === 'normal' ? saved : undefined;
  } catch {
    return undefined;
  }
};

const systemContrast = (): Contrast => {
  try {
    return window.matchMedia(systemQuery).matches ? 'more' : 'normal';
  } catch {
    return 'normal';
  }
};

let choice = readSavedChoice();
let contrast = choice ?? systemContrast();
const listeners = new Set<() => void>();

const update = () => {
  contrast = choice ?? systemContrast();
  applyContrast(contrast);
  listeners.forEach((listener) => listener());
};

// Only matters while the visitor has not chosen.
window.matchMedia(systemQuery).addEventListener('change', update);

// Another tab changed the choice. The key is null when that tab cleared the whole storage.
window.addEventListener('storage', ({ key }) => {
  if (key === storageKey || key === null) {
    choice = readSavedChoice();
    update();
  }
});

export const getContrast = () => contrast;

/** Remembers the choice; from then on, the system no longer decides. */
export const setContrast = (next: Contrast) => {
  choice = next;
  update();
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

export const useContrast = () => useSyncExternalStore(subscribe, () => contrast);
