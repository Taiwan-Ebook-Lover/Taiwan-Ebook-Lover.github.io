import { useSyncExternalStore } from 'react';

/*
 * 最近搜尋 (#29): the keywords that the visitor searched, the latest one first. They stay in this
 * browser, and are only keywords: the bookstores and the order are in the URL (ADR 0005).
 */

const storageKey = 'recent-searches';
const maxSaved = 20;
const maxShown = 5;

/** The saved keywords, or nothing when none were ever saved or the browser blocks storage. */
const readSaved = () => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    if (!Array.isArray(saved)) return undefined;
    return saved.filter((keyword) => typeof keyword === 'string').slice(0, maxSaved);
  } catch {
    return undefined;
  }
};

let recent = readSaved() ?? [];
const listeners = new Set<() => void>();

const update = (change: (keywords: string[]) => string[]) => {
  // Another tab can have saved more since this page read them.
  recent = change(readSaved() ?? recent).slice(0, maxSaved);
  listeners.forEach((listener) => listener());
  try {
    localStorage.setItem(storageKey, JSON.stringify(recent));
  } catch {
    // The browser blocks storage, so the keywords last until the page is closed.
  }
};

const normalize = (keyword: string) => keyword.trim().toLowerCase();

/** Puts a keyword first. The same one from before goes away, also in other letter cases. */
export const addRecentSearch = (keyword: string) =>
  update((keywords) => [
    keyword.trim(),
    ...keywords.filter((other) => normalize(other) !== normalize(keyword)),
  ]);

export const removeRecentSearch = (keyword: string) =>
  update((keywords) => keywords.filter((other) => other !== keyword));

export const clearRecentSearches = () => update(() => []);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The latest keywords that contain the draft, or the latest ones of all when it is empty. */
export const useRecentSearches = (draft: string) =>
  useSyncExternalStore(subscribe, () => recent)
    .filter((keyword) => normalize(keyword).includes(normalize(draft)))
    .slice(0, maxShown);
