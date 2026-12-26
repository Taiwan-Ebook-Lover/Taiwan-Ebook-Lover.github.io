import { Dialog } from 'radix-ui';
import { type ComponentType, type ReactElement, type ReactNode, type SVGProps, useRef } from 'react';
import { CloseIcon } from '@/components/icons';
import { scrollToFocus } from '@/lib/scroll';

/**
 * Where a dialog opens, and with which glass (docs/redesign-spec.md 1.2):
 * - `home`: in the middle of the home page;
 * - `results`: in the middle of the results page;
 * - `anchored`: below the toolbar of the results page, which stays usable. It needs a
 *   `Dialog.Root` with `modal={false}`, and its place in `anchorClassName`;
 * - `sheet`: at the bottom of the results page on a phone.
 */
export type DialogLook = 'home' | 'results' | 'anchored' | 'sheet';

export interface GlassDialogPanelProps {
  look?: DialogLook;
  /** The place and the width of an `anchored` dialog. */
  anchorClassName?: string;
  /** Radix calls it when the dialog gives the focus back to its trigger. */
  onCloseAutoFocus?: (event: Event) => void;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  /**
   * The line below the title, such as how many bookstores are selected. Without one, the content
   * has a `Dialog.Description` of its own.
   */
  description?: ReactNode;
  /** `wide` for a list in two columns, `medium` for links, `narrow` for a short list in one. */
  width: 'wide' | 'medium' | 'narrow';
  /** The padding of the content, in place of the one for a list of options. */
  contentClassName?: string;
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
  /** The button on the end of the bottom bar, such as 套用篩選. Without one there is no bar. */
  primaryAction?: ReactNode;
}

interface GlassDialogProps extends GlassDialogPanelProps {
  /** The button that opens the dialog. The focus goes back to it when the dialog closes. */
  trigger: ReactElement;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}

const widths = { wide: 'md:w-[610px]', medium: 'md:w-[550px]', narrow: 'md:w-[450px]' };

const centeredClassName =
  'top-1/2 left-1/2 max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] -translate-1/2';

const looks = {
  home: {
    scrim: 'glass-scrim-home',
    panel: `glass-popup-home rounded-[15px] ${centeredClassName}`,
    header: 'px-[16px] py-[15px] md:px-[24px] md:py-[20px]',
    title: 'md:text-[21px]',
    close: 'size-[34px]',
  },
  results: {
    scrim: 'results-dialog-scrim',
    panel: `glass-popup-results popup-results rounded-[23px] ${centeredClassName}`,
    header: 'px-[16px] py-[15px] md:px-[24px] md:py-[20px]',
    title: 'md:text-[20px]',
    close: 'popup-close size-[40px]',
  },
  anchored: {
    scrim: '',
    panel: 'glass-popup-results popup-results max-h-[calc(100dvh-96px)] rounded-[23px]',
    header: 'px-[24px] py-[20px]',
    title: 'md:text-[20px]',
    close: 'popup-close size-[40px]',
  },
  sheet: {
    scrim: 'phone-sheet-scrim',
    panel:
      'glass-sheet-phone popup-results inset-x-[12px] bottom-[calc(14px+env(safe-area-inset-bottom))] max-h-[calc(100dvh-28px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] rounded-[26px]',
    header: 'px-[14px] py-[10px]',
    title: '',
    close: 'popup-close size-[44px]',
  },
} satisfies Record<DialogLook, Record<string, string>>;

/**
 * The inside of a `Dialog.Root`: the glass dialog of phase two: a title bar with a close button, the content, and a bottom bar
 * that keeps the secondary actions apart from the main one. The title bar and the bottom bar stay
 * in sight while a long content scrolls. Escape, the close button and a click outside close it,
 * and the focus goes back to the trigger. When it opens, the focus goes to the first control of
 * the content, such as the selected option.
 *
 * It does not keep any state of its own: keep a draft of the options in the component that uses it,
 * and commit it in the main action.
 */
export const GlassDialogPanel = ({
  look = 'home',
  anchorClassName = '',
  onCloseAutoFocus,
  Icon,
  title,
  description,
  width,
  notice,
  contentClassName = `p-[14px] md:px-[24px] md:py-[22px] ${notice ? 'pt-[12px] md:pt-[12px]' : ''}`,
  children,
  message,
  secondaryActions,
  primaryAction,
}: GlassDialogPanelProps) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const styles = looks[look];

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
    <Dialog.Portal>
      <Dialog.Overlay className={`fixed inset-0 z-40 ${styles.scrim}`} />
      <Dialog.Content
        onOpenAutoFocus={focusFirstControl}
        onCloseAutoFocus={onCloseAutoFocus}
        className={`fixed z-40 flex flex-col overflow-hidden outline-none ${styles.panel} ${look === 'anchored' ? anchorClassName : look === 'sheet' ? '' : widths[width]}`}
      >
        <header
          className={`popup-divider flex shrink-0 items-center gap-[12px] border-b md:gap-[16px] ${styles.header}`}
        >
          <Icon className="size-[27px] shrink-0" />
          <div className="min-w-0">
            <Dialog.Title className={`text-[19px] leading-[1.3] font-[650] ${styles.title}`}>
              {title}
            </Dialog.Title>
            {description && (
              <Dialog.Description className="mt-[4px] text-[14px] leading-[1.4] font-normal wrap-anywhere text-popup-text-muted md:text-[15px]">
                {description}
              </Dialog.Description>
            )}
          </div>
          <Dialog.Close
            aria-label="關閉"
            className={`ml-auto flex shrink-0 cursor-pointer items-center justify-center rounded-full text-[17px] outline-offset-2 outline-focus hover:bg-glass-hover focus-visible:outline-2 ${styles.close}`}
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
          className={`min-h-0 overflow-y-auto ${contentClassName}`}
        >
          {children}
        </div>
        <p role="alert" className="shrink-0 empty:hidden px-[16px] pb-[12px] text-[15px] font-semibold md:px-[24px]">
          {message}
        </p>
        {primaryAction && (
          <footer className="popup-divider flex shrink-0 items-center gap-[20px] border-t px-[14px] py-[13px] md:px-[24px] md:py-[16px]">
            {secondaryActions}
            <div className="ml-auto">{primaryAction}</div>
          </footer>
        )}
      </Dialog.Content>
    </Dialog.Portal>
  );
};

/** A `GlassDialogPanel` with the button that opens it. */
const GlassDialog = ({ trigger, isOpen, onOpenChange, ...panel }: GlassDialogProps) => (
  <Dialog.Root open={isOpen} onOpenChange={onOpenChange}>
    <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
    <GlassDialogPanel {...panel} />
  </Dialog.Root>
);

export const GlassDialogClose = Dialog.Close;

export default GlassDialog;
