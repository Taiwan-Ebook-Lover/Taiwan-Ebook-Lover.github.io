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
 * The tools of a phone until #196 and #197 replace them with the panels of the prototype: ⋯ in the
 * header opens sharing, the apps and the appearance, and the button at the bottom right opens the
 * filter and the order of phase one. They are loaded after the results, so that a phone shows the
 * books sooner.
 */

const menuRowClassName =
  'flex h-[44px] w-full cursor-pointer items-center gap-[10px] rounded-sm px-[8px] text-left text-[16px] hover:bg-badge';

export const PhoneMoreMenu = ({ canShare }: { canShare: boolean }) => (
  <Popover
    label="更多操作"
    trigger={
      <button type="button" aria-label="更多操作" className={`${phoneCircleClassName} size-[44px]`}>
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

interface PhoneFilterMenuProps {
  bookstores: BookstoreSelection;
  onBookstoresChange: (value: BookstoreSelection) => void;
  /** Searches again with the bookstores, when they changed. */
  onConfirmBookstores: () => void;
  order: Order | undefined;
  onOrderChange: (value: Order | undefined) => void;
  /** Whether the search has a filter or an order, which the button shows. */
  isApplied: boolean;
}

export const PhoneFilterMenu = ({
  bookstores,
  onBookstoresChange,
  onConfirmBookstores,
  order,
  onOrderChange,
  isApplied,
}: PhoneFilterMenuProps) => (
  <Popover
    label="篩選與排序"
    trigger={
      <button
        type="button"
        aria-label="篩選與排序"
        className={`${phoneCircleClassName} size-[52px] ${isApplied ? 'phone-chosen' : ''}`}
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
