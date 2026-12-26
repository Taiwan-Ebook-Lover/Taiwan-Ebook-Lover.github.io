import { useSyncExternalStore } from 'react';

/*
 * Whether the visitor collapsed the sidebar of the wide results page. It is remembered, like the
 * theme and the contrast, so that a reload, a new search or a way back from the home page keeps it
 * (#210).
 */

const storageKey = 'sidebar';

const readSaved = () => {
  try {
    return localStorage.getItem(storageKey) === 'collapsed';
  } catch {
    return false;
  }
};

let isCollapsed = readSaved();
const listeners = new Set<() => void>();

export const setSidebarCollapsed = (next: boolean) => {
  isCollapsed = next;
  listeners.forEach((listener) => listener());
  try {
    localStorage.setItem(storageKey, next ? 'collapsed' : 'expanded');
  } catch {
    // The browser blocks storage, so the choice lasts until the page is closed.
  }
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useIsSidebarCollapsed = () => useSyncExternalStore(subscribe, () => isCollapsed);
