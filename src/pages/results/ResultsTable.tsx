import type { Bookstore } from '@/api/bookstores';
import { type Book, hasPrice } from '@/api/searches';
import { ExternalIcon } from '@/components/icons';
import { bookstoreLogo } from '@/lib/bookstoreLogo';

/** The rows that fill the first screen of the table. Their covers load at once. */
const firstScreenRows = 8;

/** Some bookstores add a number to a name, such as `Lewis Li_2737874`. */
const clean = (text: string | undefined) => text?.replace(/_\d+$/, '').trim() ?? '';

/**
 * The first author and the publisher, as in the prototype. The first author leaves out the original
 * name in brackets, and the publisher its second line, which is often the imprint.
 */
const byline = ({ authors, publisher }: Book) =>
  [...new Set([clean(authors?.[0]?.split('（')[0]), clean(publisher?.split('\n')[0])])]
    .filter(Boolean)
    .join('　·　');

/** `NT$ 193`: the symbol of the currency, a space and the amount. */
const formatPrice = (price: number, currency = 'TWD') => {
  const parts = new Intl.NumberFormat('en-us', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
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

export interface TableRow {
  book: Book;
  bookstore: Bookstore;
}

interface ResultsTableProps {
  rows: TableRow[];
  /** Called when the visitor opens the page of a book at its bookstore. */
  onOpen: (row: TableRow, index: number) => void;
}

/**
 * The results of the wide layout: cover, title and author, bookstore, and the price or a link to
 * the bookstore. The names of the columns are in the toolbar, which stays at the top; the table has
 * its own for screen readers. A book without a price never shows 0 (docs/redesign-spec.md 2.2).
 */
const ResultsTable = ({ rows, onOpen }: ResultsTableProps) => (
  <table className="w-full table-fixed border-collapse">
    <colgroup>
      <col className="w-[calc(var(--cover)+var(--gap))]" />
      <col />
      <col className="w-[calc(var(--seller)+var(--gap))]" />
      <col className="w-(--price)" />
    </colgroup>
    <thead className="sr-only">
      <tr>
        <th scope="col">封面</th>
        <th scope="col">書名與作者</th>
        <th scope="col">書店</th>
        <th scope="col">價格</th>
      </tr>
    </thead>
    <tbody>
      {rows.map((row, index) => {
        const { book, bookstore } = row;
        const by = byline(book);
        return (
          <tr
            // Some bookstores give several books the same broken link.
            key={`${index} ${book.link}`}
            className="relative h-(--row) border-b border-results-rule"
          >
            <td className="pr-(--gap)">
              {/* The size is fixed, so that a cover that loads does not move the rows. */}
              <img
                src={book.thumbnail}
                alt=""
                width={54}
                height={78}
                loading={index < firstScreenRows ? 'eager' : 'lazy'}
                className="results-cover h-[calc(var(--row)-20px)] w-(--cover) rounded-[3px] object-contain"
              />
            </td>
            <td className="pr-(--gap)">
              {/* The padding keeps the focus outline of the link inside of the clamped title. */}
              <h3 className="-mx-[4px] line-clamp-2 px-[4px] text-[18px] leading-[1.4] font-semibold break-words text-text">
                <a
                  href={book.link}
                  target="_blank"
                  rel="noopener"
                  onClick={() => onOpen(row, index)}
                  // A click of the middle button, which opens the link in a new tab too.
                  onAuxClick={({ button }) => button === 1 && onOpen(row, index)}
                  className="rounded-[3px] outline-focus after:absolute after:inset-0 hover:underline focus-visible:outline-2"
                >
                  {book.title}
                </a>
              </h3>
              {by && <p className="mt-[4px] truncate text-[14px] text-text-muted">{by}</p>}
            </td>
            <td className="pr-(--gap)">
              <span className="flex items-center gap-[8px] text-[15px] text-results-seller">
                <img
                  src={bookstoreLogo(bookstore.id)}
                  alt=""
                  className="size-[21px] shrink-0 rounded-[5px] bg-logo-backdrop"
                />
                <span className="truncate">{bookstore.displayName}</span>
              </span>
            </td>
            <td>
              <span className="flex items-center justify-end gap-[9px] text-[15px] whitespace-nowrap text-accent">
                {hasPrice(book) ? (
                  <strong className="font-[system-ui] text-[20px] font-semibold">
                    {formatPrice(book.price, book.priceCurrency || undefined)}
                  </strong>
                ) : (
                  '至書店查價'
                )}
                <ExternalIcon className="size-[17px] shrink-0" />
              </span>
            </td>
          </tr>
        );
      })}
    </tbody>
  </table>
);

export default ResultsTable;
