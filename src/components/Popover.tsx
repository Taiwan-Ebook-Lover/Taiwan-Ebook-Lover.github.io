import { Popover as RadixPopover } from 'radix-ui';
import type { ReactElement, ReactNode } from 'react';

interface PopoverProps {
  trigger: ReactElement;
  label: string;
  children: ReactNode;
}

/** Wrap a button inside `children` in `PopoverClose` to close the popover with it. */
const Popover = ({ trigger, label, children }: PopoverProps) => (
  <RadixPopover.Root>
    <RadixPopover.Trigger asChild>{trigger}</RadixPopover.Trigger>
    <RadixPopover.Portal>
      <RadixPopover.Content
        aria-label={label}
        sideOffset={8}
        className="z-40 max-w-screen rounded-sm bg-surface px-[16px] py-[12px] shadow-popup outline-none"
      >
        {children}
        <RadixPopover.Arrow className="fill-surface" width={12} height={6} />
      </RadixPopover.Content>
    </RadixPopover.Portal>
  </RadixPopover.Root>
);

export const PopoverClose = RadixPopover.Close;

export default Popover;
