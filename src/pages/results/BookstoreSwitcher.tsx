import { Popover } from 'radix-ui';
import { type ReactNode, useRef } from 'react';
import { CloseIcon, StoreIcon } from '@/components/icons';
import { track } from '@/lib/analytics';
import BookstoreList from './BookstoreList';
import type { BookstoreEntry } from './bookstoreEntries';
import { keepFocusInNextOverlay } from './overlay';

interface BookstoreSwitcherProps {
  entries: BookstoreEntry[];
  /** The page keeps it, for the switcher of the next layout (`Overlay`). */
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** The name of the current bookstore, which opens the switcher. */
  children: ReactNode;
  /** The class of the button around `children`. */
  triggerClassName: string;
  /**
   * Where the popover opens, in the nearest positioned element: the toolbar of the wide layout, or
   * the header of a tablet.
   */
  anchorClassName?: string;
}

/**
 * 切換書店: the bookstores of the sidebar, in a popover that opens from the name of the bookstore
 * in the toolbar while the sidebar is hidden, or in the header of a tablet (docs/redesign-spec.md
 * 1.2, `tabs`). The rest of the page stays usable, as in the prototype. The anchor puts it near the
 * left edge of the toolbar or the header.
 */
const BookstoreSwitcher = ({
  entries,
  isOpen,
  onOpenChange,
  children,
  triggerClassName,
  anchorClassName = 'top-[calc(var(--mh)-8px)] left-[25px]',
}: BookstoreSwitcherProps) => {
  const anchorRef = useRef<HTMLSpanElement>(null);

  return (
    <Popover.Root
      open={isOpen}
      onOpenChange={(open) => {
        onOpenChange(open);
        if (open) track('open_bookstore_switcher', {});
      }}
    >
      {/*
        A virtual anchor: Radix keeps the old trigger as the anchor when an element anchor replaces
        it after the first render, and the popover then opens at the corner of the window.
      */}
      <span ref={anchorRef} className={`absolute ${anchorClassName}`} />
      <Popover.Anchor virtualRef={anchorRef} />
      <Popover.Trigger className={triggerClassName}>{children}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label="切換書店"
          side="bottom"
          align="start"
          collisionPadding={16}
          onCloseAutoFocus={keepFocusInNextOverlay}
          onOpenAutoFocus={(event) => {
            // The chosen bookstore gets the focus, where the arrow keys go on from.
            event.preventDefault();
            const content = event.currentTarget;
            if (content instanceof HTMLElement) {
              content.querySelector<HTMLElement>('[role=tab][data-state=active]')?.focus();
            }
          }}
          className="glass-popup-results z-40 flex max-h-(--radix-popover-content-available-height) w-[320px] flex-col rounded-[23px] p-[10px] outline-none"
        >
          <div className="mb-[7px] flex items-center gap-[16px] border-b border-results-rule-strong pt-[5px] pr-0 pb-[10px] pl-[12px] text-[18px] font-[650]">
            <StoreIcon className="size-[27px] shrink-0" />
            切換書店
            <Popover.Close
              aria-label="關閉"
              className="popup-close ml-auto flex size-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full outline-offset-2 outline-focus hover:bg-glass-hover focus-visible:outline-2"
            >
              <CloseIcon className="size-[1.22em]" />
            </Popover.Close>
          </div>
          <div className="-m-[4px] min-h-0 overflow-y-auto p-[4px]">
            <BookstoreList
              entries={entries}
              itemClassName="h-[46px] px-[14px]"
              onChoose={() => onOpenChange(false)}
            />
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
};

export default BookstoreSwitcher;
