import { Dialog } from 'radix-ui';
import { useRef, useState } from 'react';
import AppearanceOptions from '@/components/AppearanceOptions';
import { AppBadges } from '@/components/GetApp';
import { phoneCircleClassName, popupPrimaryActionClassName } from '@/components/glass';
import { GlassDialogClose, GlassDialogPanel } from '@/components/GlassDialog';
import { BookIcon, MoreIcon, ShareIcon } from '@/components/icons';
import { track } from '@/lib/analytics';
import SharePanel from './SharePanel';
import { MenuRow, ToolMenuPanel } from './ToolMenu';
import { tabletToolClassName, wideToolClassName } from './toolStyles';

export type MoreDialog = 'share' | 'app';

/** The dialog that is open. The page keeps it, because every layout has a menu of its own. */
export interface MoreMenuState {
  dialog: MoreDialog | undefined;
  onDialogChange: (dialog: MoreDialog | undefined) => void;
}

interface MoreMenuProps extends MoreMenuState {
  look: 'wide' | 'tablet' | 'phone';
  /** Without a record there is nothing to share, so the menu leaves it out. */
  canShare: boolean;
  /** The search, below the title of 分享搜尋結果, and of the menu on a phone. */
  description: string;
  /** Where the menu opens on the wide layout and a tablet, as for `FilterSortMenu`. */
  anchorClassName?: string;
}

const buttonClassNames = {
  wide: `toolbar-divider ${wideToolClassName} min-w-[46px] justify-center`,
  tablet: `toolbar-divider ${tabletToolClassName}`,
  phone: `${phoneCircleClassName} size-[44px]`,
};

/**
 * 更多操作 (#197, docs/redesign-spec.md 2.3): ⋯ opens a menu with 分享搜尋結果, 下載 App and 外觀.
 * The first two go on to their dialog. As in `FilterSortMenu`, the menu and the dialogs are one
 * dialog that changes its content, so that closing any of them gives the focus back to ⋯. Choosing
 * an appearance leaves the menu open, so that the visitor sees the change. A phone loads this after
 * its results, so that it shows the books sooner.
 */
const MoreMenu = ({
  look,
  dialog,
  onDialogChange,
  canShare,
  description,
  anchorClassName = '',
}: MoreMenuProps) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const isPhone = look === 'phone';
  const shown = dialog ?? (isMenuOpen ? 'options' : undefined);

  const show = (next: MoreDialog | 'options' | undefined) => {
    setIsMenuOpen(next === 'options');
    onDialogChange(next === 'options' ? undefined : next);
  };

  // A panel gives the focus back a moment after it closed, when the next one may have it already.
  // The button knows whether one is open by then; this function is from before.
  const triggerRef = useRef<HTMLButtonElement>(null);
  const keepFocusInNextPanel = (event: Event) => {
    if (triggerRef.current?.dataset.state === 'open') event.preventDefault();
  };

  const dialogLook = isPhone ? 'sheet' : 'results';

  return (
    <Dialog.Root
      open={Boolean(shown)}
      modal={isPhone || shown !== 'options'}
      onOpenChange={(isOpen) => show(isOpen ? 'options' : undefined)}
    >
      <Dialog.Trigger
        ref={triggerRef}
        aria-label="更多操作"
        className={buttonClassNames[look]}
      >
        <MoreIcon className={look === 'wide' ? 'size-[20px]' : 'size-[1.22em]'} />
      </Dialog.Trigger>
      {shown === 'options' && (
        <ToolMenuPanel
          isPhone={isPhone}
          onCloseAutoFocus={keepFocusInNextPanel}
          Icon={MoreIcon}
          title="更多操作"
          description={description}
          anchorClassName={`right-(--sort-right) w-[320px] ${anchorClassName}`}
        >
          {canShare && (
            <MenuRow
              Icon={ShareIcon}
              label="分享搜尋結果"
              isPhone={isPhone}
              onClick={() => show('share')}
            />
          )}
          <MenuRow
            Icon={BookIcon}
            label="下載 App"
            isPhone={isPhone}
            onClick={() => {
              track('open_get_app', {});
              show('app');
            }}
          />
          <div
            className={`text-shadow-none ${isPhone ? 'px-[4px] pt-[14px] pb-[3px]' : 'menu-divider border-t px-[9px] pt-[10px] pb-[2px]'}`}
          >
            <AppearanceOptions />
          </div>
        </ToolMenuPanel>
      )}
      {shown === 'share' && (
        <SharePanel
          look={dialogLook}
          onCloseAutoFocus={keepFocusInNextPanel}
          description={description}
        />
      )}
      {shown === 'app' && (
        <GlassDialogPanel
          look={dialogLook}
          onCloseAutoFocus={keepFocusInNextPanel}
          Icon={BookIcon}
          title="下載 App"
          description="選擇下載平台"
          width="medium"
          contentClassName="py-[38px]"
          primaryAction={
            <GlassDialogClose className={popupPrimaryActionClassName}>完成</GlassDialogClose>
          }
        >
          <div className="flex h-[36px] justify-center gap-[10px] md:h-[40px] md:gap-[12px]">
            <AppBadges />
          </div>
        </GlassDialogPanel>
      )}
    </Dialog.Root>
  );
};

export default MoreMenu;
