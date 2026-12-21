import { Tabs } from 'radix-ui';
import { StoreIcon, WarningIcon } from '@/components/icons';
import { useKeyboardOutline } from '@/hooks/useKeyboardOutline';
import { bookstoreLogo } from '@/lib/bookstoreLogo';
import { type BookstoreEntry, type BookstoreStatus, canChoose } from './bookstoreEntries';
import { MiniSpines } from './LoadingArt';
import { allBookstores } from './resultsView';

/**
 * The number of books, with the word for a screen reader; the mini spines while the bookstore is
 * searched; or the warning of a bookstore that failed (docs/redesign-spec.md 3.2). The space before
 * them keeps the name of the tab apart; the start of a line drops it on the screen. A bookstore
 * without an answer shows nothing.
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
  if (status.type === 'found') {
    return (
      <>
        {' '}
        {status.count}
        <span className="sr-only"> 筆</span>
      </>
    );
  }
  if (status.type === 'failed') {
    return (
      <>
        {' '}
        <WarningIcon label="查詢失敗" className="size-[19px] warning-mark" />
      </>
    );
  }
  return null;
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
      {entries.map((entry) => (
        <Tabs.Trigger
          key={entry.id}
          value={entry.id}
          disabled={!canChoose(entry)}
          // The results page finds the tab with this, to move the focus to it.
          data-tab={entry.id}
          onClick={onChoose}
          className={`bookstore-tab flex w-full shrink-0 cursor-pointer items-center text-left transition-colors enabled:hover:bg-glass-hover disabled:cursor-default data-[state=active]:choice-selected ${classNames.item} ${look === 'glass' ? itemClassName : ''} ${outlineClassName}`}
        >
          <BookstoreIcon id={entry.id} className={`shrink-0 ${classNames.icon}`} />
          <span className="min-w-0 flex-1 truncate">{entry.name}</span>
          <span
            className={`flex shrink-0 items-center text-[14px] tabular-nums in-data-[state=active]:text-inherit ${classNames.count}`}
          >
            <BookCount status={entry.status} />
          </span>
        </Tabs.Trigger>
      ))}
    </Tabs.List>
  );
};

export default BookstoreList;
