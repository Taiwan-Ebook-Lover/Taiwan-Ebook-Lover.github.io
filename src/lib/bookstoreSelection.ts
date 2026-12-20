import type { Bookstore } from '@/api/bookstores';

/**
 * The ids of the bookstores to search, or `undefined` for all of them. An empty list is none.
 * The ids of a URL can include ones that cannot be searched, until `createSelection` drops them.
 */
export type BookstoreSelection = string[] | undefined;

const onlyOnline = (bookstores: Bookstore[]) => bookstores.filter(({ isOnline }) => isOnline);

/** Every online bookstore together is the same as all of them. */
const allWhenComplete = (selected: string[], bookstores: Bookstore[]): BookstoreSelection =>
  selected.length === onlyOnline(bookstores).length ? undefined : selected;

/**
 * Turns the bookstores of a URL or a search record into a selection of the ones that can be
 * searched now. Like the API, it searches all of them when none of the ids can be searched.
 */
export const createSelection = (
  ids: string[] | undefined,
  bookstores: Bookstore[] | undefined,
): BookstoreSelection => {
  if (!ids || !bookstores) return ids;
  const selected = onlyOnline(bookstores)
    .map(({ id }) => id)
    .filter((id) => ids.includes(id));
  return selected.length === 0 ? undefined : allWhenComplete(selected, bookstores);
};

export const listOptions = (selection: BookstoreSelection, bookstores: Bookstore[]) =>
  onlyOnline(bookstores).map(({ id, displayName }) => ({
    id,
    displayName,
    isSelected: !selection || selection.includes(id),
  }));

/**
 * Every bookstore of the list, for the filter dialog: the ones out of service stay in sight but
 * cannot be selected.
 */
export const listAllOptions = (selection: BookstoreSelection, bookstores: Bookstore[]) =>
  bookstores.map(({ id, displayName, isOnline }) => ({
    id,
    displayName,
    isAvailable: isOnline,
    isSelected: isOnline && (!selection || selection.includes(id)),
  }));

/** How many bookstores a selection searches. */
export const countSelected = (selection: BookstoreSelection, bookstores: Bookstore[]) =>
  selection ? selection.length : onlyOnline(bookstores).length;

export const toggleBookstore = (
  selection: BookstoreSelection,
  toggledId: string,
  bookstores: Bookstore[],
): BookstoreSelection => {
  const selected = listOptions(selection, bookstores)
    .filter(({ id, isSelected }) => (id === toggledId ? !isSelected : isSelected))
    .map(({ id }) => id);
  return allWhenComplete(selected, bookstores);
};

/** Selects all bookstores, or none when all of them are selected already. */
export const toggleAll = (selection: BookstoreSelection): BookstoreSelection =>
  selection ? undefined : [];

export const allCheckedState = (selection: BookstoreSelection): boolean | 'indeterminate' =>
  !selection || (selection.length > 0 && 'indeterminate');

/** Shown when a search or a filter dialog is applied without any bookstore. */
export const noBookstoreMessage = '請選擇至少一家書店。';

export const canSearch = (selection: BookstoreSelection) => selection?.length !== 0;

/** `String` compares the ids in order, and tells an empty list from `undefined`. */
export const isSameSelection = (a: BookstoreSelection, b: BookstoreSelection) =>
  String(a) === String(b);

/** The ids to send to the search API, which searches all bookstores when it gets none. */
export const toApiIds = (selection: BookstoreSelection): string[] => selection ?? [];
