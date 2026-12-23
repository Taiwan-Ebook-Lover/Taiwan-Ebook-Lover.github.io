import type { BookstoreSelection } from '@/lib/bookstoreSelection';
import { type Order, orderLabel, shortOrderLabels } from '@/lib/searchParams';
import { allBookstores } from './resultsView';
import { type BookstoreEntry, headerCount } from './bookstoreEntries';

interface Applied {
  bookstores: BookstoreSelection;
  order: Order | undefined;
}

export const isAnyApplied = ({ bookstores, order }: Applied) => Boolean(bookstores || order);

const joinApplied = (order: string | undefined, bookstores: BookstoreSelection) =>
  [order, bookstores && `已選 ${bookstores.length} 間`].filter(Boolean).join(' | ');

/** What is applied, for the wide toolbar and for screen readers: `價格由低至高 | 已選 3 間`. */
export const describeApplied = ({ bookstores, order }: Applied) =>
  joinApplied(order && orderLabel(order), bookstores);

/** The same for a narrow toolbar, which has no room for two long parts: `低價優先 | 已選 3 間`. */
export const describeAppliedBriefly = ({ bookstores, order }: Applied) =>
  joinApplied(
    order && (bookstores ? shortOrderLabels[order] : orderLabel(order)),
    bookstores,
  );

/**
 * The line below the title of the menus of a phone and of 分享搜尋結果: `小王子 · 56 筆結果`. The
 * number of books is left out when there are none.
 */
export const describeSearch = (keyword: string, entries: BookstoreEntry[] | undefined) => {
  const all = entries?.find(({ id }) => id === allBookstores);
  const count = all && headerCount(all);
  return [keyword, count !== undefined && `${count} 筆結果`].filter(Boolean).join(' · ');
};

/**
 * The line below the keyword on a phone. A single bookstore shows its name; all of them show what is
 * applied in place of 全部書店: `低價優先 · 已選 3 間 · 56 筆`. The number of books is left out when
 * there are none.
 */
export const describePhoneView = (entry: BookstoreEntry, { bookstores, order }: Applied) => {
  const applied = entry.id === allBookstores && [
    order && shortOrderLabels[order],
    bookstores && `已選 ${bookstores.length} 間`,
  ].filter(Boolean);
  const count = headerCount(entry);
  return [
    ...(applied && applied.length > 0 ? applied : [entry.name]),
    ...(count === undefined ? [] : [`${count} 筆`]),
  ].join(' · ');
};
