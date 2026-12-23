import { Dialog } from 'radix-ui';
import { type ReactNode, type Ref, useRef, useState } from 'react';
import { FilterPanel } from '@/components/FilterDialog';
import { phoneCircleClassName } from '@/components/glass';
import { GlassDialogPanel } from '@/components/GlassDialog';
import { ChevronRightIcon, FilterIcon, SortIcon } from '@/components/icons';
import { SortPanel } from '@/components/SortDialog';
import type { BookstoreSelection } from '@/lib/bookstoreSelection';
import { type Order, orderLabel } from '@/lib/searchParams';
import { describeApplied, isAnyApplied } from './searchSummary';
import { tabletToolClassName, wideToolClassName } from './toolStyles';

type Panel = 'options' | 'filter' | 'sort';

interface FilterSortMenuProps {
  look: 'wide' | 'tablet' | 'phone';
  bookstores: BookstoreSelection;
  onApplyBookstores: (value: BookstoreSelection) => void;
  order: Order | undefined;
  onApplyOrder: (value: Order | undefined) => void;
  /**
   * Where the menu and 排序方式 open on the wide layout and a tablet: the `top` class, and the
   * distances to the right edge of the window in --menu-right and --sort-right.
   */
  anchorClassName?: string;
  /** Whether the button of a phone is green, which also depends on the bookstore in view (#210). */
  isHighlighted?: boolean;
  /** The line below the title of the menu on a phone. */
  description?: ReactNode;
  buttonRef?: Ref<HTMLButtonElement>;
}

interface MenuRowsProps {
  bookstores: BookstoreSelection;
  order: Order | undefined;
  isPhone: boolean;
  onChoose: (panel: 'filter' | 'sort') => void;
}

/** The rows of the menu always show both settings, also when the button has no room for them. */
const MenuRows = ({ bookstores, order, isPhone, onChoose }: MenuRowsProps) => {
  const rows = [
    {
      panel: 'filter',
      Icon: FilterIcon,
      label: '篩選書店',
      value: bookstores ? `已選 ${bookstores.length} 間` : '全部書店',
    },
    { panel: 'sort', Icon: SortIcon, label: '排序方式', value: orderLabel(order) },
  ] as const;

  return rows.map(({ panel, Icon, label, value }) => (
    <button
      key={panel}
      type="button"
      aria-label={`${label}：${value}`}
      onClick={() => onChoose(panel)}
      className={`flex w-full cursor-pointer items-center gap-[10px] border-results-rule px-[13px] text-left text-[16px] -outline-offset-2 outline-focus hover:bg-glass-hover focus-visible:outline-2 ${
        isPhone ? 'h-[54px] border-b font-normal' : 'h-[50px] not-first:border-t'
      }`}
    >
      <Icon className="size-[1.22em] shrink-0" />
      {label}
      <span className="ml-auto text-[14px] text-menu-value">{value}</span>
      <ChevronRightIcon className="size-[16px] shrink-0" />
    </button>
  ));
};

/**
 * 篩選與排序 (#196, docs/redesign-spec.md 3.3): the button of the toolbar opens a menu with the
 * applied bookstores and order, and each row goes on to its dialog. The three are one dialog that
 * changes its content, so that closing any of them drops its draft and gives the focus back to the
 * button. On a phone all of them are bottom sheets. On the other layouts the menu and 排序方式 hang
 * below the toolbar, and 篩選書店 is in the middle of the page.
 */
const FilterSortMenu = ({
  look,
  bookstores,
  onApplyBookstores,
  order,
  onApplyOrder,
  anchorClassName = '',
  isHighlighted = false,
  description,
  buttonRef,
}: FilterSortMenuProps) => {
  const [panel, setPanel] = useState<Panel>();
  // A panel gives the focus back a moment after it closed, when the next one may have it already.
  const openPanel = useRef<Panel>(undefined);
  const isPhone = look === 'phone';

  const show = (next: Panel | undefined) => {
    openPanel.current = next;
    setPanel(next);
  };
  const close = () => show(undefined);
  const keepFocusInNextPanel = (event: Event) => {
    if (openPanel.current) event.preventDefault();
  };

  const applied = describeApplied({ bookstores, order });
  const isApplied = isAnyApplied({ bookstores, order });
  const appliedClassName = isApplied ? 'text-tool-applied' : '';

  const rows = <MenuRows bookstores={bookstores} order={order} isPhone={isPhone} onChoose={show} />;

  return (
    <Dialog.Root
      open={Boolean(panel)}
      modal={isPhone || panel === 'filter'}
      onOpenChange={(isOpen) => show(isOpen ? 'options' : undefined)}
    >
      <Dialog.Trigger asChild>
        <button
          ref={buttonRef}
          type="button"
          aria-label={applied ? `篩選與排序：${applied}` : '篩選與排序'}
          className={
            {
              wide: `${wideToolClassName} ${appliedClassName}`,
              tablet: `${tabletToolClassName} ${appliedClassName}`,
              phone: `${phoneCircleClassName} size-[52px] ${isHighlighted ? 'phone-chosen' : ''}`,
            }[look]
          }
        >
          <FilterIcon className={look === 'wide' ? 'size-[20px] shrink-0' : 'size-[1.22em]'} />
          {look === 'wide' && (applied || '篩選與排序')}
        </button>
      </Dialog.Trigger>
      {panel === 'options' &&
        (isPhone ? (
          <GlassDialogPanel
            look="sheet"
            onCloseAutoFocus={keepFocusInNextPanel}
            Icon={FilterIcon}
            title="篩選與排序"
            description={description}
            width="narrow"
          >
            <div className="-mx-[2px]">{rows}</div>
          </GlassDialogPanel>
        ) : (
          <Dialog.Portal>
            <Dialog.Content
              aria-describedby={undefined}
              onCloseAutoFocus={keepFocusInNextPanel}
              className={`glass-popup-results popup-results fixed right-(--menu-right) z-40 w-[342px] rounded-[23px] p-[9px] outline-none ${anchorClassName}`}
            >
              <Dialog.Title className="sr-only">篩選與排序</Dialog.Title>
              <div>{rows}</div>
            </Dialog.Content>
          </Dialog.Portal>
        ))}
      {panel === 'filter' && (
        <FilterPanel
          look={isPhone ? 'sheet' : 'results'}
          onCloseAutoFocus={keepFocusInNextPanel}
          value={bookstores}
          onApply={onApplyBookstores}
          onClose={close}
        />
      )}
      {panel === 'sort' && (
        <SortPanel
          look={isPhone ? 'sheet' : 'anchored'}
          anchorClassName={`right-(--sort-right) w-[356px] ${anchorClassName}`}
          onCloseAutoFocus={keepFocusInNextPanel}
          value={order}
          onApply={onApplyOrder}
          onClose={close}
        />
      )}
    </Dialog.Root>
  );
};

export default FilterSortMenu;
