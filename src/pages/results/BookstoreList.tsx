import { Tabs } from 'radix-ui';
import { StoreIcon } from '@/components/icons';
import { useKeyboardOutline } from '@/hooks/useKeyboardOutline';
import { bookstoreLogo } from '@/lib/bookstoreLogo';
import type { BookstoreEntry, BookstoreStatus } from './bookstoreEntries';
import { MiniSpines } from './LoadingArt';
import { allBookstores } from './resultsView';

/**
 * The number of books, with the word for a screen reader, or the mini spines while the bookstore is
 * searched. The space before it keeps the name of the tab apart from the number; the start of a line
 * drops it on the screen.
 */
const BookCount = ({ status }: { status: BookstoreStatus }) => {
  if (status.type === 'pending') {
    return (
      <>
        <span className="sr-only"> 查詢中</span>
        <MiniSpines className="rounded-[15px] in-data-[state=active]:bg-loading-art-backdrop" />
      </>
    );
  }
  return status.type === 'found' ? (
    <>
      {' '}
      {status.count}
      <span className="sr-only"> 筆</span>
    </>
  ) : null;
};

export const BookstoreIcon = ({ id, className }: { id: string; className: string }) =>
  id === allBookstores ? (
    <StoreIcon className={className} />
  ) : (
    <img src={bookstoreLogo(id)} alt="" className={`bg-logo-backdrop ${className}`} />
  );

interface BookstoreListProps {
  entries: BookstoreEntry[];
  /** Called after a bookstore is chosen with a click, Enter or Space, but not with an arrow key. */
  onChoose?: () => void;
  /** The height and the padding of each bookstore, for the glass rows of the sidebar and popover. */
  itemClassName?: string;
  /** `sheet` is the bottom sheet of a phone, whose rows have a border. */
  look?: 'glass' | 'sheet';
}

const looks = {
  glass: {
    list: 'gap-[3px]',
    item: 'results-text-shadow gap-[11px] rounded-[14px] text-[15px] xl:text-[16px]',
    icon: 'size-[23px] rounded-[6px]',
    count: 'text-sidebar-count',
  },
  sheet: {
    list: 'gap-[5px]',
    item: 'phone-sheet-row h-[46px] gap-[10px] rounded-[10px] px-[12px] text-[15px]',
    // The prototype draws the logos 26 pixels wide; this keeps that place without stretching them.
    icon: 'h-[17px] w-[26px] rounded-[7px] object-contain',
    count: 'text-phone-sheet-count',
  },
};

/**
 * The bookstores of a search, as tabs of the results: the sidebar, and the switcher that opens from
 * the name of the bookstore. It goes inside the `Tabs.Root` of the results, which knows the chosen
 * bookstore and whether the arrow keys choose one at once.
 */
const BookstoreList = ({
  entries,
  onChoose,
  itemClassName = 'h-[49px] px-[12px] xl:h-[46px]',
  look = 'glass',
}: BookstoreListProps) => {
  const { outlineClassName, onPointerUse } = useKeyboardOutline('outline-focus');
  const classNames = looks[look];

  return (
    <Tabs.List
      aria-label="書店"
      onPointerDown={onPointerUse}
      // Radix focuses the clicked tab itself. Without this, it also remembers the click, and the
      // next Tab key stops at the list, where the arrow keys do nothing.
      onMouseDown={(event) => event.preventDefault()}
      className={`flex flex-col ${classNames.list}`}
    >
      {entries.map(({ id, name, status }) => (
        <Tabs.Trigger
          key={id}
          value={id}
          // The results page finds the tab with this, to move the focus to it.
          data-tab={id}
          onClick={onChoose}
          className={`bookstore-tab flex w-full shrink-0 cursor-pointer items-center text-left transition-colors hover:bg-glass-hover data-[state=active]:choice-selected ${classNames.item} ${look === 'glass' ? itemClassName : ''} ${outlineClassName}`}
        >
          <BookstoreIcon id={id} className={`shrink-0 ${classNames.icon}`} />
          <span className="min-w-0 flex-1 truncate">{name}</span>
          <span
            className={`shrink-0 text-[14px] tabular-nums in-data-[state=active]:text-inherit ${classNames.count}`}
          >
            <BookCount status={status} />
          </span>
        </Tabs.Trigger>
      ))}
    </Tabs.List>
  );
};

export default BookstoreList;
