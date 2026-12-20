import { Dialog } from 'radix-ui';
import { type ComponentType, type ReactElement, type ReactNode, type SVGProps, useRef } from 'react';
import { CloseIcon } from '@/components/icons';
import { scrollToFocus } from '@/lib/scroll';

interface GlassDialogProps {
  /** The button that opens the dialog. The focus goes back to it when the dialog closes. */
  trigger: ReactElement;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  /** The line below the title, such as how many bookstores are selected. */
  description: ReactNode;
  /** `wide` for a list in two columns, `narrow` for a short list in one. */
  width: 'wide' | 'narrow';
  /**
   * A short line above the content, which stays when the content scrolls, such as why some options
   * cannot be chosen. It can start with an icon.
   */
  notice?: ReactNode;
  /** The options. They scroll when they are too long for the window. */
  children: ReactNode;
  /**
   * A message above the bottom bar, such as why the main action did nothing. Screen readers read it
   * as soon as it appears.
   */
  message?: ReactNode;
  /** Buttons on the start of the bottom bar, before the main action. */
  secondaryActions?: ReactNode;
  /** The button on the end of the bottom bar, such as 套用篩選. */
  primaryAction: ReactNode;
}

const widths = { wide: 'md:w-[610px]', narrow: 'md:w-[450px]' };

/**
 * The glass dialog of phase two: a title bar with a close button, the content, and a bottom bar
 * that keeps the secondary actions apart from the main one. The title bar and the bottom bar stay
 * in sight while a long content scrolls. Escape, the close button and a click outside close it,
 * and the focus goes back to the trigger. When it opens, the focus goes to the first control of
 * the content, such as the selected option.
 *
 * The dialog does not keep any state of its own: keep a draft of the options in the component that
 * uses it, start the draft when `onOpenChange(true)`, and commit it in the main action.
 */
const GlassDialog = ({
  trigger,
  isOpen,
  onOpenChange,
  Icon,
  title,
  description,
  width,
  notice,
  children,
  message,
  secondaryActions,
  primaryAction,
}: GlassDialogProps) => {
  const contentRef = useRef<HTMLDivElement>(null);

  const focusFirstControl = (event: Event) => {
    const control = contentRef.current?.querySelector<HTMLElement>(
      // In a group of radio buttons, only the checked one.
      '[role=radio][aria-checked=true], button:not(:disabled, [role=radio]), input:not(:disabled)',
    );
    if (!control) return;
    event.preventDefault();
    control.focus();
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="glass-scrim-home fixed inset-0 z-40" />
        <Dialog.Content
          onOpenAutoFocus={focusFirstControl}
          className={`glass-popup-home fixed top-1/2 left-1/2 z-40 flex max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] -translate-1/2 flex-col overflow-hidden rounded-[15px] outline-none ${widths[width]}`}
        >
          <header className="popup-divider flex shrink-0 items-center gap-[12px] border-b px-[16px] py-[15px] md:gap-[16px] md:px-[24px] md:py-[20px]">
            <Icon className="size-[27px] shrink-0" />
            <div className="min-w-0">
              <Dialog.Title className="text-[19px] leading-[1.3] font-[650] md:text-[21px]">{title}</Dialog.Title>
              <Dialog.Description className="mt-[4px] text-[14px] leading-[1.4] font-normal text-popup-text-muted md:text-[15px]">
                {description}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="關閉"
              className="ml-auto flex size-[34px] shrink-0 cursor-pointer items-center justify-center rounded-full text-[17px] outline-offset-2 outline-focus hover:bg-glass-hover focus-visible:outline-2"
            >
              <CloseIcon className="size-[1.22em]" />
            </Dialog.Close>
          </header>
          {notice && (
            <p className="flex shrink-0 items-center gap-[7px] px-[16px] pt-[12px] text-[13px] text-popup-note md:px-[24px] md:pt-[16px] md:text-[14px]">
              {notice}
            </p>
          )}
          {/* The padding is also room for the focus outlines, which the scroll area would cut off. */}
          <div
            ref={contentRef}
            onFocus={scrollToFocus}
            className={`min-h-0 overflow-y-auto p-[14px] md:px-[24px] md:py-[22px] ${notice ? 'pt-[12px] md:pt-[12px]' : ''}`}
          >
            {children}
          </div>
          <p role="alert" className="shrink-0 empty:hidden px-[16px] pb-[12px] text-[15px] font-semibold md:px-[24px]">
            {message}
          </p>
          <footer className="popup-divider flex shrink-0 items-center gap-[20px] border-t px-[14px] py-[13px] md:px-[24px] md:py-[16px]">
            {secondaryActions}
            <div className="ml-auto">{primaryAction}</div>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export const GlassDialogClose = Dialog.Close;

export default GlassDialog;
