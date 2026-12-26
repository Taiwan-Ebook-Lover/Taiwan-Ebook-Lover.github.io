import { Dialog } from 'radix-ui';
import AppearanceOptions from '@/components/AppearanceOptions';
import { AppBadges } from '@/components/GetApp';
import { phoneCircleClassName, popupPrimaryActionClassName } from '@/components/glass';
import { GlassDialogClose, GlassDialogPanel } from '@/components/GlassDialog';
import { BookIcon, MoreIcon, ShareIcon } from '@/components/icons';
import { track } from '@/lib/analytics';
import { closeOverlay, keepFocusInNextOverlay, type OverlayState } from './overlay';
import SharePanel from './SharePanel';
import { MenuRow, ToolMenuPanel } from './ToolMenu';
import { rightToolClassName, tabletToolClassName, wideToolClassName } from './toolStyles';

interface MoreMenuProps extends OverlayState {
  look: 'wide' | 'tablet' | 'phone';
  /** Without a record there is nothing to share, so the menu leaves it out. */
  canShare: boolean;
  /** The search, below the title of 分享搜尋結果, and of the menu on a phone. */
  description: string;
  /** Where the menu opens on the wide layout and a tablet, as for `FilterSortMenu`. */
  anchorClassName?: string;
}

const buttonClassNames = {
  wide: `${rightToolClassName} ${wideToolClassName} min-w-[46px] justify-center`,
  tablet: `${rightToolClassName} ${tabletToolClassName}`,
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
  overlay,
  onOverlayChange,
  canShare,
  description,
  anchorClassName = '',
}: MoreMenuProps) => {
  const isPhone = look === 'phone';
  const type = overlay?.type;
  const isOpen = type === 'more' || type === 'share' || type === 'app';

  const dialogLook = isPhone ? 'sheet' : 'results';

  return (
    <Dialog.Root
      open={isOpen}
      modal={isPhone || type !== 'more'}
      onOpenChange={(open) =>
        onOverlayChange(open ? { type: 'more' } : closeOverlay('more', 'share', 'app'))
      }
    >
      <Dialog.Trigger
        aria-label="更多操作"
        className={buttonClassNames[look]}
      >
        <MoreIcon className={look === 'wide' ? 'size-[20px]' : 'size-[1.22em]'} />
      </Dialog.Trigger>
      {type === 'more' && (
        <ToolMenuPanel
          isPhone={isPhone}
          onCloseAutoFocus={keepFocusInNextOverlay}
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
              onClick={() => onOverlayChange({ type: 'share' })}
            />
          )}
          <MenuRow
            Icon={BookIcon}
            label="下載 App"
            isPhone={isPhone}
            onClick={() => {
              track('open_get_app', {});
              onOverlayChange({ type: 'app' });
            }}
          />
          <div
            className={`text-shadow-none ${isPhone ? 'px-[4px] pt-[14px] pb-[3px]' : 'menu-divider border-t px-[9px] pt-[10px] pb-[2px]'}`}
          >
            <AppearanceOptions />
          </div>
        </ToolMenuPanel>
      )}
      {type === 'share' && (
        <SharePanel
          look={dialogLook}
          onCloseAutoFocus={keepFocusInNextOverlay}
          description={description}
        />
      )}
      {type === 'app' && (
        <GlassDialogPanel
          look={dialogLook}
          onCloseAutoFocus={keepFocusInNextOverlay}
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
