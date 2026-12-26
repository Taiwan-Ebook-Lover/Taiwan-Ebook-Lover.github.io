import type { Book } from '@/api/searches';

/** Some bookstores add a number to a name, such as `Lewis Li_2737874`. */
const clean = (text: string | undefined) => text?.replace(/_\d+$/, '').trim() ?? '';

/**
 * The first author and the publisher, as in the prototype. The first author leaves out the original
 * name in brackets, and the publisher its second line, which is often the imprint. A publisher with
 * the name of the author is left out.
 */
export const bylineParts = ({ authors, publisher }: Book) => {
  const author = clean(authors?.[0]?.split('（')[0]);
  const imprint = clean(publisher?.split('\n')[0]);
  return { author, publisher: imprint === author ? '' : imprint };
};

/** The author and the publisher on one line. */
export const byline = (book: Book) => {
  const { author, publisher } = bylineParts(book);
  return [author, publisher].filter(Boolean).join('　·　');
};

/** `NT$ 193` or `$ 9.99`: the symbol of the currency, a space and the amount. */
export const formatPrice = (price: number, currency = 'TWD') => {
  const parts = new Intl.NumberFormat('en-us', {
    style: 'currency',
    currency,
    maximumFractionDigits: Number.isInteger(price) ? 0 : 2,
  }).formatToParts(price);
  const symbol = parts
    .filter(({ type }) => type === 'currency')
    .map(({ value }) => value)
    .join('');
  const amount = parts
    .filter(({ type }) => type !== 'currency' && type !== 'literal')
    .map(({ value }) => value)
    .join('');
  return `${symbol} ${amount}`;
};
