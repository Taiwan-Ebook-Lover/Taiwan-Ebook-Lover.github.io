import AppearanceOptions from '@/components/AppearanceOptions';
import BookstoreOptions from '@/components/BookstoreOptions';
import { GetAppDialog } from '@/components/GetApp';
import { phoneCircleClassName } from '@/components/glass';
import { BookIcon, FilterIcon, MoreIcon, ShareIcon } from '@/components/icons';
import OrderBySelect from '@/components/OrderBySelect';
import Popover, { PopoverClose } from '@/components/Popover';
import { track } from '@/lib/analytics';
import type { BookstoreSelection } from '@/lib/bookstoreSelection';
import type { Order } from '@/lib/searchParams';
import ShareButton from './ShareButton';

/*
 * The tools of a tablet and a phone, with the buttons of the prototype, until #196 and #197 replace
 * what they open with the panels of the prototype: ⋯ opens sharing, the apps and the appearance,
 * and 篩選與排序 the filter and the order of phase one. A phone has ⋯ in its header and 篩選與排序 in
 * its bar; a tablet has both in a glass capsule. They are loaded after the results, so that a phone
 * shows the books sooner.
 */

/** The look of the buttons: round glass on a phone, or in the capsule of a tablet. */
export type ToolLook = 'phone' | 'tablet';

const tabletToolClassName =
  'relative flex h-[42px] min-w-[46px] shrink-0 cursor-pointer items-center justify-center rounded-full px-[12px] text-[20px] outline-focus hover:bg-glass-hover focus-visible:outline-2 data-[state=open]:bg-glass-hover';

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

interface FilterMenuProps {
  look: ToolLook;
  bookstores: BookstoreSelection;
  onBookstoresChange: (value: BookstoreSelection) => void;
  /** Searches again with the bookstores, when they changed. */
  onConfirmBookstores: () => void;
  order: Order | undefined;
  onOrderChange: (value: Order | undefined) => void;
  /** Whether the button shows that the visitor does not look at everything in the default order. */
  isApplied: boolean;
}

export const FilterMenu = ({
  look,
  bookstores,
  onBookstoresChange,
  onConfirmBookstores,
  order,
  onOrderChange,
  isApplied,
}: FilterMenuProps) => (
  <Popover
    label="篩選與排序"
    trigger={
      <button
        type="button"
        aria-label="篩選與排序"
        className={
          look === 'phone'
            ? `${phoneCircleClassName} size-[52px] ${isApplied ? 'phone-chosen' : ''}`
            : `${tabletToolClassName} ${isApplied ? 'text-tablet-tool-applied' : ''}`
        }
      >
        <FilterIcon className="size-[1.22em]" />
      </button>
    }
    footer={
      <div className="mt-[1rem] border-t border-dashed border-border-subtle pt-[1rem]">
        <PopoverClose
          onClick={onConfirmBookstores}
          className="h-[32px] cursor-pointer rounded-sm bg-primary px-[16px] text-on-primary hover:bg-primary-hover"
        >
          確認
        </PopoverClose>
      </div>
    }
  >
    <p className="mb-[8px] font-medium text-heading">結果排序</p>
    <OrderBySelect value={order} onChange={onOrderChange} />
    <p className="mt-[16px] mb-[8px] font-medium text-heading">篩選書店</p>
    <BookstoreOptions value={bookstores} onChange={onBookstoresChange} columns={1} />
  </Popover>
);
