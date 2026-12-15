import { faXmark } from '@fortawesome/free-solid-svg-icons/faXmark';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Dialog as RadixDialog } from 'radix-ui';
import type { ReactElement, ReactNode } from 'react';

interface DialogProps {
  /** Opens the dialog, unless its `onClick` prevents the default of the event. */
  trigger: ReactElement;
  title: string;
  children: ReactNode;
}

const Dialog = ({ trigger, title, children }: DialogProps) => (
  <RadixDialog.Root>
    <RadixDialog.Trigger asChild>{trigger}</RadixDialog.Trigger>
    <RadixDialog.Portal>
      <RadixDialog.Overlay className="fixed inset-0 z-40 bg-overlay" />
      <RadixDialog.Content
        aria-describedby={undefined}
        className="fixed top-[calc(50%-12px)] left-1/2 z-40 max-h-[calc(100dvh-40px)] w-[520px] max-w-[calc(100vw-16px)] -translate-1/2 overflow-y-auto rounded-sm bg-surface shadow-popup outline-none"
      >
        <RadixDialog.Title className="border-b border-border-subtle px-[24px] py-[16px] text-[16px] leading-[22px] font-medium text-heading">
          {title}
        </RadixDialog.Title>
        {children}
        <RadixDialog.Close
          aria-label="關閉"
          className="absolute top-0 right-0 size-[56px] cursor-pointer text-[16px] text-text-muted hover:text-heading"
        >
          <FontAwesomeIcon icon={faXmark} />
        </RadixDialog.Close>
      </RadixDialog.Content>
    </RadixDialog.Portal>
  </RadixDialog.Root>
);

export default Dialog;
