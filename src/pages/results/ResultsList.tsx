import { hasPrice } from '@/api/searches';
import BookstoreLogo from '@/components/BookstoreLogo';
import { ExternalIcon } from '@/components/icons';
import { withReferral } from '@/lib/referral';
import { bylineParts, formatPrice } from './bookText';
import Cover from './Cover';
import type { TableRow } from './ResultsTable';

/** About as many books as fit on the first screen of a phone. Their covers load at once. */
const firstScreenBooks = 6;

interface ResultsListProps {
  rows: TableRow[];
  /** Called when the visitor opens the page of a book at its bookstore. */
  onOpen: (row: TableRow, index: number) => void;
}

/**
 * The results below `lg` (#193, docs/redesign-spec.md 1.2). On a phone: the cover on the left, and
 * on its right the title and the author, above the bookstore and the price or a link. On a tablet:
 * the cover, the title, the author and the publisher above the bookstore, and the price on the
 * right. The whole row opens the book at its bookstore. A book without a price never shows 0.
 */
const ResultsList = ({ rows, onOpen }: ResultsListProps) => (
  <ul>
    {rows.map((row, index) => {
      const { book, bookstore } = row;
      const { author, publisher } = bylineParts(book);
      const hasByline = Boolean(author || publisher);
      return (
        <li
          // Some bookstores give several books the same broken link.
          key={`${index} ${book.link}`}
          className="relative flex h-[128px] items-center gap-[15px] border-b border-results-rule md:grid md:h-[134px] md:grid-cols-[76px_minmax(0,1fr)_146px] md:grid-rows-[78px_1fr] md:gap-x-[18px] md:gap-y-[9px]"
        >
          {/* The size is fixed, so that a cover that loads does not move the rows. */}
          <Cover
            src={book.thumbnail}
            width={73}
            height={104}
            loading={index < firstScreenBooks ? 'eager' : 'lazy'}
            className="h-[104px] w-[73px] shrink-0 rounded-[4px] object-contain md:row-span-2 md:h-[114px] md:w-[76px] md:rounded-[3px]"
          />
          {/* On a tablet the parts of the book are cells of the row. */}
          <div className="min-w-0 flex-1 md:contents">
            <div className="md:col-start-2 md:row-start-1 md:self-end">
              <h3 className="text-[17px] leading-[1.36] font-semibold break-words text-text md:text-[19px] md:leading-[1.4]">
                <a
                  href={withReferral(book.link, 'search_results')}
                  target="_blank"
                  rel="noopener"
                  onClick={() => onOpen(row, index)}
                  // A click of the middle button, which opens the link in a new tab too.
                  onAuxClick={({ button }) => button === 1 && onOpen(row, index)}
                  // The link is the clamped box, so that its focus outline goes around what shows.
                  className={`-mx-[4px] line-clamp-2 rounded-[3px] px-[4px] outline-focus after:absolute after:inset-0 hover:underline focus-visible:outline-2 ${hasByline ? 'md:line-clamp-1' : ''}`}
                >
                  {book.title}
                </a>
              </h3>
              {/* A phone shows only the author. */}
              {hasByline && (
                <p
                  className={`mt-[4px] truncate text-[14px] text-text-muted ${author ? '' : 'max-md:hidden'}`}
                >
                  {author}
                  {publisher && (
                    <span className="max-md:hidden">
                      {author && '　·　'}
                      {publisher}
                    </span>
                  )}
                </p>
              )}
            </div>
            <div className="mt-[9px] flex items-center gap-[6px] md:contents">
              <span className="flex min-w-0 items-center gap-[6px] text-[13px] text-results-seller md:col-start-2 md:row-start-2 md:gap-[8px] md:self-start md:text-[15px]">
                <BookstoreLogo
                  id={bookstore.id}
                  className="size-[17px] shrink-0 rounded-[4px] md:size-[21px] md:rounded-[5px]"
                />
                <span className="truncate">{bookstore.displayName}</span>
              </span>
              <span className="ml-auto flex shrink-0 items-center justify-end gap-[3px] text-[14px] font-[550] whitespace-nowrap text-accent md:col-start-3 md:row-span-2 md:row-start-1 md:ml-0 md:gap-[9px] md:text-[15px] md:font-normal">
                {hasPrice(book) ? (
                  <strong className="text-[17px] font-bold md:font-[system-ui] md:text-[20px] md:font-semibold">
                    {formatPrice(book.price, book.priceCurrency || undefined)}
                  </strong>
                ) : (
                  '至書店查價'
                )}
                <ExternalIcon className="size-[16px] shrink-0 md:size-[17px]" />
              </span>
            </div>
          </div>
        </li>
      );
    })}
  </ul>
);

export default ResultsList;
