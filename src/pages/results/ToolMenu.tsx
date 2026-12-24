import { Dialog } from 'radix-ui';
import type { ComponentType, ReactNode, SVGProps } from 'react';
import { GlassDialogPanel } from '@/components/GlassDialog';
import { ChevronRightIcon } from '@/components/icons';

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

interface MenuRowProps {
  Icon: Icon;
  label: string;
  /** The applied setting, on the right. */
  value?: string;
  isPhone: boolean;
  onClick: () => void;
}

/**
 * A row of a menu of the results page, which goes on to a dialog. The fill and the focus outline of
 * the first and the last row are round where the menu is (#230): 13px is the radius of the menu
 * without its border and the space beside the row, 23 - 1 - 9, and 26 - 1 - 12 on a phone.
 */
export const MenuRow = ({ Icon, label, value, isPhone, onClick }: MenuRowProps) => (
  <button
    type="button"
    aria-label={value ? `${label}：${value}` : undefined}
    onClick={onClick}
    className={`flex w-full cursor-pointer items-center gap-[10px] border-results-rule px-[13px] text-left text-[16px] first:rounded-t-[13px] -outline-offset-2 outline-focus hover:bg-glass-hover focus-visible:outline-2 ${
      isPhone
        ? // The line under the last row would bend with round corners, so it makes way for the fill.
          'h-[54px] border-b font-normal last:hover:rounded-b-[13px] last:hover:border-transparent last:focus-visible:rounded-b-[13px] last:focus-visible:border-transparent'
        : 'h-[50px] not-first:border-t last:rounded-b-[13px]'
    }`}
  >
    <Icon className="size-[1.22em] shrink-0" />
    {label}
    <span className="ml-auto text-[14px] text-menu-value">{value}</span>
    <ChevronRightIcon className="size-[16px] shrink-0" />
  </button>
);

interface ToolMenuPanelProps {
  isPhone: boolean;
  onCloseAutoFocus: (event: Event) => void;
  Icon: Icon;
  title: string;
  /** The line below the title on a phone. */
  description?: ReactNode;
  /** The place and the width on the other layouts. */
  anchorClassName: string;
  children: ReactNode;
}

/**
 * The menu that a button of the toolbar opens, inside its `Dialog.Root`: a bottom sheet on a phone,
 * and on the other layouts a panel without a title bar below the toolbar, which stays usable.
 */
export const ToolMenuPanel = ({
  isPhone,
  onCloseAutoFocus,
  Icon,
  title,
  description,
  anchorClassName,
  children,
}: ToolMenuPanelProps) =>
  isPhone ? (
    <GlassDialogPanel
      look="sheet"
      onCloseAutoFocus={onCloseAutoFocus}
      Icon={Icon}
      title={title}
      description={description}
      width="narrow"
    >
      <div className="-mx-[2px]">{children}</div>
    </GlassDialogPanel>
  ) : (
    <Dialog.Portal>
      <Dialog.Content
        aria-describedby={undefined}
        onCloseAutoFocus={onCloseAutoFocus}
        className={`glass-popup-results popup-results fixed z-40 rounded-[23px] p-[9px] outline-none ${anchorClassName}`}
      >
        <Dialog.Title className="sr-only">{title}</Dialog.Title>
        <div>{children}</div>
      </Dialog.Content>
    </Dialog.Portal>
  );
