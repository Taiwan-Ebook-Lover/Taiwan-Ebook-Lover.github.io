import AppearanceOptions from '@/components/AppearanceOptions';
import { GetAppDialog } from '@/components/GetApp';
import { phoneCircleClassName } from '@/components/glass';
import { BookIcon, MoreIcon, ShareIcon } from '@/components/icons';
import Popover from '@/components/Popover';
import { track } from '@/lib/analytics';
import ShareButton from './ShareButton';
import { tabletToolClassName } from './toolStyles';

/*
 * ⋯ of a tablet and a phone, with the button of the prototype, until #197 replaces what it opens with
 * the panel of the prototype: sharing, the apps and the appearance. A phone has it in its header, a
 * tablet in a glass capsule with 篩選與排序. A phone loads it after the results, so that it shows the
 * books sooner.
 */

/** The look of the button: round glass on a phone, or in the capsule of a tablet. */
export type ToolLook = 'phone' | 'tablet';

const menuRowClassName =
  'flex h-[44px] w-full cursor-pointer items-center gap-[10px] rounded-sm px-[8px] text-left text-[16px] hover:bg-badge';

export const MoreMenu = ({ canShare, look }: { canShare: boolean; look: ToolLook }) => (
  <Popover
    label="更多操作"
    trigger={
      <button
        type="button"
        aria-label="更多操作"
        className={
          look === 'phone'
            ? `${phoneCircleClassName} size-[44px]`
            : `toolbar-divider ${tabletToolClassName}`
        }
      >
        <MoreIcon className="size-[1.22em]" />
      </button>
    }
  >
    <div className="flex w-[260px] flex-col gap-[4px]">
      {canShare && (
        <ShareButton className={menuRowClassName}>
          <ShareIcon className="size-[20px] shrink-0" />
          分享搜尋結果
        </ShareButton>
      )}
      <GetAppDialog
        trigger={
          <button
            type="button"
            onClick={() => track('open_get_app', {})}
            className={menuRowClassName}
          >
            <BookIcon className="size-[20px] shrink-0" />
            下載 App
          </button>
        }
      />
      <div className="mt-[6px] border-t border-border-subtle pt-[10px]">
        <AppearanceOptions />
      </div>
    </div>
  </Popover>
);
