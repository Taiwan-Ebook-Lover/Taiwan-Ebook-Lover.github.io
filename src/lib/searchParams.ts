import type { BookstoreSelection } from '@/lib/bookstoreSelection';

type SearchParams = Record<string, unknown>;

/** The order of the results. Without one, they keep the order of the search API. */
export type Order = 'priceAsc' | 'priceDesc';

/** What a visitor searches for, as the URL of a search holds it. */
export interface SearchSettings {
  q?: string;
  bookstores?: BookstoreSelection;
  order?: Order;
}

/** The names of the orders, as the visitor reads them. */
export const orderLabels: Record<Order | 'default', string> = {
  default: '綜合排序',
  priceAsc: '價格由低至高',
  priceDesc: '價格由高至低',
};

/** The shorter names of the orders in the header of a phone. */
export const shortOrderLabels: Record<Order, string> = {
  priceAsc: '低價優先',
  priceDesc: '高價優先',
};

export const orderLabel = (order: Order | undefined) => orderLabels[order ?? 'default'];

/** Reads the order from the URL. Anything else than an order is left out. */
export const validateOrder = ({ order }: SearchParams): Pick<SearchSettings, 'order'> => ({
  order: order === 'priceAsc' || order === 'priceDesc' ? order : undefined,
});

/**
 * Reads the settings from the URL of a search that has not run yet. A value that is not valid
 * is left out, so the search uses the default. Version 2 wrote `bookstores[]=a,b`, and
 * shared links still have that format.
 */
export const validateSearchSettings = (search: SearchParams): SearchSettings => {
  const ids = [search.bookstores, search['bookstores[]']]
    .flat()
    .flatMap((value) => (typeof value === 'string' ? value.split(',') : []))
    .filter(Boolean);
  return {
    q: (typeof search.q === 'string' && search.q.trim()) || undefined,
    bookstores: ids.length ? [...new Set(ids)] : undefined,
    ...validateOrder(search),
  };
};

/**
 * The router's default format writes values as JSON, which turns an ISBN into a number.
 * These two keep every value a string and write a list as a repeated parameter.
 */
export const parseSearch = (search: string): SearchParams => {
  const params = new URLSearchParams(search);
  return Object.fromEntries(
    [...new Set(params.keys())].map((key) => {
      const values = params.getAll(key);
      return [key, values.length > 1 ? values : values[0]];
    }),
  );
};

export const stringifySearch = (search: SearchParams): string => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    for (const item of [value].flat()) {
      if (item === undefined || item === null) continue;
      // A number reads the same as with `String`, and an object is not `[object Object]`.
      params.append(key, typeof item === 'string' ? item : JSON.stringify(item));
    }
  }
  const text = params.toString();
  return text && `?${text}`;
};
