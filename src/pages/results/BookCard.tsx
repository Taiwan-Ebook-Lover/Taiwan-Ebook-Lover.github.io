import type { Bookstore } from '@/api/bookstores';
import { type Book, hasPrice } from '@/api/searches';
import { bookstoreLogo } from '@/lib/bookstoreLogo';

interface BookCardProps {
  book: Book;
  bookstore: Bookstore;
  coverLoading: 'eager' | 'lazy';
  onSelectBookstore: (id: string, options: { byKeyboard: boolean }) => void;
  /** Called when the visitor opens the page of the book at the bookstore. */
  onOpen: () => void;
}

const formatPrice = (book: Book) =>
  hasPrice(book)
    ? new Intl.NumberFormat('en-us', {
        style: 'currency',
        currency: book.priceCurrency || 'TWD',
        maximumFractionDigits: 0,
      }).format(book.price)
    : '價格未提供';

const BookCard = ({ book, bookstore, coverLoading, onSelectBookstore, onOpen }: BookCardProps) => (
  <article className="relative mb-[2rem] grid h-[15rem] grid-cols-[8rem_minmax(0,1fr)] grid-rows-[1.5rem_2.55rem_1fr_3rem] gap-x-[2rem] gap-y-[0.5rem] leading-[1.5] xs:grid-cols-[10rem_minmax(0,1fr)] sm:grid-cols-[11rem_minmax(0,1fr)] md:grid-cols-[12rem_minmax(0,1fr)]">
    <div className="row-span-4 flex min-h-0 items-center justify-center">
      {/* An outline, because a border would show as a dot that shifts when the cover loads. */}
      <img
        src={book.thumbnail}
        alt=""
        loading={coverLoading}
        className="max-h-full max-w-full rounded-[0.5rem] object-contain outline -outline-offset-1 outline-border-subtle"
      />
    </div>
    {/* Above the link of the title, which covers the whole card. */}
    <button
      type="button"
      // Only a click of the mouse or a finger has a click count.
      onClick={({ detail }) => onSelectBookstore(bookstore.id, { byKeyboard: detail === 0 })}
      className="relative z-1 flex cursor-pointer items-center self-center justify-self-start rounded-[0.75rem] bg-badge pr-[1rem] text-[0.8rem] transition-opacity hover:opacity-80 md:text-base"
    >
      <img
        src={bookstoreLogo(bookstore.id)}
        alt=""
        className="mr-[0.6rem] size-[1.2rem] rounded-full border border-border-subtle dark:bg-logo-backdrop md:mr-[0.75rem] md:size-[1.5rem]"
      />
      {bookstore.displayName}
    </button>
    <h2 className="my-auto truncate text-[1.4rem] font-medium text-heading md:text-[1.7rem]">
      <a
        href={book.link}
        target="_blank"
        rel="noopener"
        onClick={onOpen}
        // A click of the middle button, which opens the link in a new tab too.
        onAuxClick={({ button }) => button === 1 && onOpen()}
        className="transition-opacity after:absolute after:inset-0 hover:opacity-80"
      >
        {book.title}
      </a>
    </h2>
    <p className="line-clamp-3 max-h-[4.5rem] md:max-h-[5.4rem] md:text-[1.2rem]">{book.about}</p>
    <p className="text-primary md:text-[1.2rem]">{formatPrice(book)}</p>
  </article>
);

export default BookCard;
