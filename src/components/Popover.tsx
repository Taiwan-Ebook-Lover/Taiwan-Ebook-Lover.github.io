import { Popover as RadixPopover } from 'radix-ui';
import type { ReactElement, ReactNode } from 'react';
import { scrollToFocus } from '@/lib/scroll';

interface PopoverProps {
  trigger: ReactElement;
  label: string;
  children: ReactNode;
  /** Stays in sight when the children are too long for the window and scroll. */
  footer?: ReactNode;
  onOpenChange?: (isOpen: boolean) => void;
}

/** Wrap a button inside `children` or `footer` in `PopoverClose` to close the popover with it. */
const Popover = ({ trigger, label, children, footer, onOpenChange }: PopoverProps) => (
  <RadixPopover.Root onOpenChange={onOpenChange}>
    <RadixPopover.Trigger asChild>{trigger}</RadixPopover.Trigger>
    <RadixPopover.Portal>
      <RadixPopover.Content
        aria-label={label}
        sideOffset={8}
        className="z-40 max-w-screen rounded-sm bg-surface px-[16px] py-[12px] shadow-popup outline-none"
      >
        {/* 24px is the padding above and below. */}
        <div className="flex max-h-[calc(var(--radix-popover-content-available-height)-24px)] flex-col">
          {/* The padding is room for the focus outlines, which the scroll area would cut off. */}
          <div onFocus={scrollToFocus} className="-m-[4px] min-h-0 overflow-y-auto p-[4px]">
            {children}
          </div>
          {footer}
        </div>
        <RadixPopover.Arrow className="fill-surface" width={12} height={6} />
      </RadixPopover.Content>
    </RadixPopover.Portal>
  </RadixPopover.Root>
);

export const PopoverClose = RadixPopover.Close;

export default Popover;
