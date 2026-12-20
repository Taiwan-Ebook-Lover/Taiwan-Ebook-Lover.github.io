import { Select } from 'radix-ui';
import AppearanceMenu from '@/components/AppearanceMenu';
import BookstoreOptions from '@/components/BookstoreOptions';
import { GetAppDialog } from '@/components/GetApp';
import { BookIcon, FilterIcon, ShareIcon, SortIcon } from '@/components/icons';
import Popover, { PopoverClose } from '@/components/Popover';
import { useKeyboardOutline } from '@/hooks/useKeyboardOutline';
import { track } from '@/lib/analytics';
import type { BookstoreSelection } from '@/lib/bookstoreSelection';
import { type Order, orderLabels, validateOrder } from '@/lib/searchParams';
import ShareButton from './ShareButton';

/*
 * The tools of the wide toolbar until #196 and #197 replace them with 篩選與排序 and ⋯: the filter,
 * the order, sharing, the theme and the apps, in one glass capsule. They open the menus and
 * dialogs of phase one.
 */

const toolShape =
  'relative flex h-[42px] shrink-0 cursor-pointer items-center gap-[8px] rounded-full px-[11px] font-medium whitespace-nowrap outline-focus hover:bg-glass-hover focus-visible:outline-2 data-[state=open]:bg-glass-hover xl:px-[14px]';

const toolClassName = `${toolShape} text-[15px]`;

/** A tool after the first one, with a line before it. */
const nextToolClassName = `toolbar-divider ${toolClassName}`;

const iconClassName = 'size-[20px] shrink-0';

interface OrderToolProps {
  value: Order | undefined;
  onChange: (value: Order | undefined) => void;
}

/** The order, with its name from `xl`. The options are the ones of `OrderBySelect`. */
const OrderTool = ({ value, onChange }: OrderToolProps) => {
  const { outlineClassName, onPointerUse } = useKeyboardOutline();

  return (
    <Select.Root
      value={value ?? 'default'}
      onValueChange={(next) => onChange(validateOrder({ order: next }).order)}
    >
      <Select.Trigger
        aria-label="結果排序"
        onPointerDown={onPointerUse}
        className={nextToolClassName}
      >
        <SortIcon className={iconClassName} />
        <span className="hidden xl:inline">
          <Select.Value />
        </span>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          onPointerMove={onPointerUse}
          sideOffset={8}
          align="end"
          className="z-40 min-w-[10rem] rounded-sm bg-surface py-[4px] text-text shadow-popup"
        >
          <Select.Viewport>
            {Object.entries(orderLabels).map(([order, label]) => (
              <Select.Item
                key={order}
                value={order}
                className={`cursor-pointer px-[12px] py-[5px] data-highlighted:bg-page data-[state=checked]:bg-primary-soft data-[state=checked]:font-semibold ${outlineClassName}`}
              >
                <Select.ItemText>{label}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
};

interface ToolbarToolsProps {
  bookstores: BookstoreSelection;
  onBookstoresChange: (value: BookstoreSelection) => void;
  /** Searches again with the bookstores, when they changed. */
  onConfirmBookstores: () => void;
  order: Order | undefined;
  onOrderChange: (value: Order | undefined) => void;
  /** Sharing needs the results, so the tool waits for them. */
  canShare: boolean;
}

const ToolbarTools = ({
  bookstores,
  onBookstoresChange,
  onConfirmBookstores,
  order,
  onOrderChange,
  canShare,
}: ToolbarToolsProps) => (
  <div className="glass-toolbar flex h-[44px] shrink-0 items-center rounded-[30px] px-[1px]">
    <Popover
      label="篩選書店"
      trigger={
        <button type="button" className={toolClassName}>
          <FilterIcon className={iconClassName} />
          篩選書店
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
      <BookstoreOptions value={bookstores} onChange={onBookstoresChange} columns={2} />
    </Popover>
    <OrderTool value={order} onChange={onOrderChange} />
    {canShare && (
      <ShareButton className={nextToolClassName}>
        <ShareIcon className={iconClassName} />
        <span className="sr-only">分享</span>
      </ShareButton>
    )}
    {/* The icon of the theme is as large as the text. */}
    <AppearanceMenu triggerClassName={`toolbar-divider ${toolShape} text-[20px]`} />
    <GetAppDialog
      trigger={
        <button
          type="button"
          onClick={() => track('open_get_app', {})}
          className={nextToolClassName}
        >
          <BookIcon className={iconClassName} />
          <span className="sr-only">下載 App</span>
        </button>
      }
    />
  </div>
);

export default ToolbarTools;
