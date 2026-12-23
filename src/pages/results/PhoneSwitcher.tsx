import { Dialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { popupPrimaryActionClassName } from '@/components/glass';
import { CloseIcon, StoreIcon } from '@/components/icons';
import { track } from '@/lib/analytics';
import BookstoreList from './BookstoreList';
import type { BookstoreEntry } from './bookstoreEntries';
import { allBookstores, useResultsView } from './resultsView';

interface PhoneSwitcherProps {
  /** 全部書店 and the bookstores of the search. The sheet lists the bookstores only. */
  entries: BookstoreEntry[];
  /** The page keeps it, for the switcher of the next layout (`Overlay`). */
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** The current bookstore and its number of books, which open the sheet. */
  children: ReactNode;
  triggerClassName: string;
  /** The number of bookstores that the search has, when it does not have all of them. */
  limitedTo?: number;
}

/**
 * 切換書店 on a phone (docs/redesign-spec.md 1.2, `tabs`): a bottom sheet with the bookstores of the
 * search, and 查看全部結果 at its end. It opens from the line below the keyword. It is a modal
 * dialog: the focus stays inside, and Escape, the close button or a tap outside closes it and gives
 * the focus back. Choosing a bookstore only changes the books that are shown.
 */
const PhoneSwitcher = ({
  entries,
  isOpen,
  onOpenChange,
  children,
  triggerClassName,
  limitedTo,
}: PhoneSwitcherProps) => {
  const { selectView } = useResultsView();
  const bookstores = entries.filter(({ id }) => id !== allBookstores);
  const isSearching = bookstores.some(({ status }) => status.type === 'pending');

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        onOpenChange(open);
        if (open) track('open_bookstore_switcher', {});
      }}
    >
      <Dialog.Trigger className={triggerClassName}>{children}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="phone-sheet-scrim fixed inset-0 z-40" />
        <Dialog.Content
          onOpenAutoFocus={(event) => {
            // The chosen bookstore gets the focus, or else the first one. A search without a record
            // has none to choose: then the first control that works does.
            event.preventDefault();
            const content = event.currentTarget;
            if (!(content instanceof HTMLElement)) return;
            const target =
              content.querySelector<HTMLElement>('[role=tab][data-state=active]:enabled') ??
              content.querySelector<HTMLElement>('[role=tab]:enabled') ??
              content.querySelector<HTMLElement>('button:enabled');
            target?.focus();
          }}
          className="glass-sheet-phone fixed inset-x-[12px] bottom-[calc(14px+env(safe-area-inset-bottom))] z-40 flex max-h-[calc(100dvh-28px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-col rounded-[26px] outline-none"
        >
          <header className="flex shrink-0 items-center gap-[12px] border-b border-results-rule-strong px-[14px] py-[10px]">
            <StoreIcon className="size-[27px] shrink-0" />
            <div className="min-w-0">
              <Dialog.Title className="text-[19px] leading-[1.3] font-[650]">切換書店</Dialog.Title>
              <Dialog.Description className="mt-[4px] text-[14px] leading-[1.4] text-popup-text-muted">
                {isSearching
                  ? '正在查詢各書店'
                  : limitedTo
                    ? `已選 ${limitedTo} 間書店`
                    : '查看單一書店的搜尋結果'}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="關閉"
              className="popup-close ml-auto flex size-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full text-[17px] outline-offset-2 outline-focus hover:bg-glass-hover focus-visible:outline-2"
            >
              <CloseIcon className="size-[1.22em]" />
            </Dialog.Close>
          </header>
          {/* The padding is also room for the focus outlines, which the scroll area would cut off. */}
          <div className="min-h-0 overflow-y-auto p-[14px]">
            <BookstoreList entries={bookstores} look="sheet" onChoose={() => onOpenChange(false)} />
          </div>
          <footer className="flex shrink-0 justify-end border-t border-results-rule-strong px-[14px] py-[13px]">
            <Dialog.Close
              onClick={() => selectView(allBookstores)}
              className={popupPrimaryActionClassName}
            >
              查看全部結果
            </Dialog.Close>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default PhoneSwitcher;
