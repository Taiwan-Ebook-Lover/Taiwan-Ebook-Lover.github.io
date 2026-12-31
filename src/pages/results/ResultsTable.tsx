import type { Bookstore } from '@/api/bookstores';
import { type Book, hasPrice } from '@/api/searches';
import BookstoreLogo from '@/components/BookstoreLogo';
import { ExternalIcon } from '@/components/icons';
import { withReferral } from '@/lib/referral';
import { byline, formatPrice } from './bookText';
import Cover from './Cover';

/** The rows that fill the first screen of the table. Their covers load at once. */
const firstScreenRows = 8;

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
              <Cover
                src={book.thumbnail}
                width={54}
                height={78}
                loading={index < firstScreenRows ? 'eager' : 'lazy'}
                className="h-[calc(var(--row)-20px)] w-(--cover) rounded-[3px] object-contain"
              />
            </td>
            <td className="pr-(--gap)">
              {/* The padding keeps the focus outline of the link inside of the clamped title. */}
              <h3 className="-mx-[4px] line-clamp-2 px-[4px] text-[18px] leading-[1.4] font-semibold break-words text-text">
                <a
                  href={withReferral(book.link, 'search_results')}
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
                <BookstoreLogo id={bookstore.id} className="size-[21px] shrink-0 rounded-[5px]" />
                <span className="truncate">{bookstore.displayName}</span>
              </span>
            </td>
            <td>
              {/* The price can use the space that the name of the bookstore leaves. An invisible copy
                of that cell keeps a longer price from covering the name: it goes on in the next line. */}
              <span
                data-bookstore={bookstore.displayName}
                className="-ml-[calc(var(--seller)+var(--gap))] flex items-center text-[15px] whitespace-nowrap text-accent before:invisible before:mr-[6px] before:max-w-(--seller) before:shrink-0 before:overflow-hidden before:pl-[29px] before:content-[attr(data-bookstore)]"
              >
                {hasPrice(book) ? (
                  <strong className="ml-auto text-right font-[system-ui] text-[20px] font-semibold wrap-anywhere whitespace-normal">
                    {formatPrice(book.price, book.priceCurrency || undefined)}
                  </strong>
                ) : (
                  <span className="ml-auto">至書店查價</span>
                )}
                <ExternalIcon className="ml-[9px] size-[17px] shrink-0" />
              </span>
            </td>
          </tr>
        );
      })}
    </tbody>
  </table>
);

export default ResultsTable;
