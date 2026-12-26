import { Dialog } from 'radix-ui';
import type { ReactNode, Ref } from 'react';
import { FilterPanel } from '@/components/FilterDialog';
import { phoneCircleClassName } from '@/components/glass';
import { FilterIcon, SortIcon } from '@/components/icons';
import { SortPanel } from '@/components/SortDialog';
import type { BookstoreSelection } from '@/lib/bookstoreSelection';
import { type Order, orderLabel } from '@/lib/searchParams';
import { closeOverlay, keepFocusInNextOverlay, type OverlayState } from './overlay';
import { describeApplied, describeAppliedBriefly, isAnyApplied } from './searchSummary';
import { MenuRow, ToolMenuPanel } from './ToolMenu';
import { leftToolClassName, tabletToolClassName, wideToolClassName } from './toolStyles';

interface FilterSortMenuProps extends OverlayState {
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

  return rows.map(({ panel, ...row }) => (
    <MenuRow key={panel} {...row} isPhone={isPhone} onClick={() => onChoose(panel)} />
  ));
};

/**
 * 篩選與排序 (#196, docs/redesign-spec.md 3.3): the button of the toolbar opens a menu with the
 * applied bookstores and order, and each row goes on to its dialog. The three are one dialog that
 * changes its content, so that closing any of them drops its draft and gives the focus back to the
 * button. The page keeps which one is open, and its draft (`Overlay`). On a phone all of them are bottom sheets. On the other layouts the menu and 排序方式 hang
 * below the toolbar, and 篩選書店 is in the middle of the page.
 */
const FilterSortMenu = ({
  look,
  overlay,
  onOverlayChange,
  bookstores,
  onApplyBookstores,
  order,
  onApplyOrder,
  anchorClassName = '',
  isHighlighted = false,
  description,
  buttonRef,
}: FilterSortMenuProps) => {
  const isPhone = look === 'phone';
  const isOpen =
    overlay?.type === 'tools' || overlay?.type === 'filter' || overlay?.type === 'sort';
  const close = () => onOverlayChange(closeOverlay('tools', 'filter', 'sort'));

  const applied = describeApplied({ bookstores, order });
  const brief = describeAppliedBriefly({ bookstores, order });
  const isApplied = isAnyApplied({ bookstores, order });
  const appliedClassName = isApplied ? 'text-tool-applied' : '';

  return (
    <Dialog.Root
      open={isOpen}
      modal={isPhone || overlay?.type === 'filter'}
      onOpenChange={(open) => (open ? onOverlayChange({ type: 'tools' }) : close())}
    >
      <Dialog.Trigger asChild>
        <button
          ref={buttonRef}
          type="button"
          aria-label={applied ? `篩選與排序：${applied}` : '篩選與排序'}
          className={
            {
              wide: `${leftToolClassName} ${wideToolClassName} ${appliedClassName}`,
              tablet: `${leftToolClassName} ${tabletToolClassName} ${appliedClassName}`,
              phone: `${phoneCircleClassName} size-[52px] ${isHighlighted ? 'phone-chosen' : ''}`,
            }[look]
          }
        >
          <FilterIcon className={look === 'wide' ? 'size-[20px] shrink-0' : 'size-[1.22em]'} />
          {look === 'wide' && (
            <>
              {/* Below 1100px, the name of the bookstore needs the room (#197). */}
              <span className="max-[68.75rem]:hidden">{applied || '篩選與排序'}</span>
              <span className="min-[68.75rem]:hidden">{brief || '篩選與排序'}</span>
            </>
          )}
        </button>
      </Dialog.Trigger>
      {overlay?.type === 'tools' && (
        <ToolMenuPanel
          isPhone={isPhone}
          onCloseAutoFocus={keepFocusInNextOverlay}
          Icon={FilterIcon}
          title="篩選與排序"
          description={description}
          anchorClassName={`right-(--menu-right) w-[342px] ${anchorClassName}`}
        >
          <MenuRows bookstores={bookstores} order={order} isPhone={isPhone} onChoose={(panel) =>
              onOverlayChange(
                panel === 'filter'
                  ? { type: 'filter' }
                  : { type: 'sort', draft: order },
              )
            }
          />
        </ToolMenuPanel>
      )}
      {overlay?.type === 'filter' && (
        <FilterPanel
          look={isPhone ? 'sheet' : 'results'}
          onCloseAutoFocus={keepFocusInNextOverlay}
          value={bookstores}
          draft={overlay.draft}
          onDraftChange={(draft) => onOverlayChange({ type: 'filter', draft })}
          onApply={onApplyBookstores}
          onClose={close}
        />
      )}
      {overlay?.type === 'sort' && (
        <SortPanel
          look={isPhone ? 'sheet' : 'anchored'}
          anchorClassName={`right-(--sort-right) w-[356px] ${anchorClassName}`}
          onCloseAutoFocus={keepFocusInNextOverlay}
          draft={overlay.draft}
          onDraftChange={(draft) => onOverlayChange({ type: 'sort', draft })}
          onApply={onApplyOrder}
          onClose={close}
        />
      )}
    </Dialog.Root>
  );
};

export default FilterSortMenu;
