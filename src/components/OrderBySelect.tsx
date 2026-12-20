import { faChevronDown } from '@fortawesome/free-solid-svg-icons/faChevronDown';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ArrowDownWideNarrow, ChevronDown } from 'lucide-react';
import { Select } from 'radix-ui';
import { glassButtonClassName } from '@/components/glass';
import { useKeyboardOutline } from '@/hooks/useKeyboardOutline';
import { type Order, validateOrder } from '@/lib/searchParams';

const labels: Record<Order | 'default', string> = {
  default: '綜合排序',
  priceAsc: '價格由低至高',
  priceDesc: '價格由高至低',
};

interface OrderBySelectProps {
  value: Order | undefined;
  onChange: (value: Order | undefined) => void;
  /** `glass` is the button of the home page (#188). The menu gets the new look in #190. */
  look?: 'box' | 'glass';
}

const OrderBySelect = ({ value, onChange, look = 'box' }: OrderBySelectProps) => {
  const { outlineClassName, onPointerUse } = useKeyboardOutline();

  return (
    <Select.Root
      value={value ?? 'default'}
      onValueChange={(next) => onChange(validateOrder({ order: next }).order)}
    >
      {look === 'glass' ? (
        <Select.Trigger
          aria-label="結果排序"
          onPointerDown={onPointerUse}
          className={`${glassButtonClassName} h-[45px] md:h-[48px]`}
        >
          <ArrowDownWideNarrow aria-hidden className="size-[18px] shrink-0 md:size-[20px]" />
          <Select.Value />
          <Select.Icon>
            <ChevronDown aria-hidden className="size-[16px] shrink-0 opacity-80" />
          </Select.Icon>
        </Select.Trigger>
      ) : (
        <Select.Trigger
          aria-label="結果排序"
          onPointerDown={onPointerUse}
          className="flex h-[40px] min-w-[10rem] cursor-pointer items-center justify-between rounded-sm border border-border bg-surface px-[11px] text-lg transition-colors hover:border-primary-hover data-[state=open]:border-primary-hover"
        >
          <Select.Value />
          <Select.Icon className="text-[10px] text-placeholder">
            <FontAwesomeIcon icon={faChevronDown} widthAuto />
          </Select.Icon>
        </Select.Trigger>
      )}
      <Select.Portal>
        <Select.Content
          position="popper"
          onPointerMove={onPointerUse}
          sideOffset={4}
          className="z-40 w-(--radix-select-trigger-width) rounded-sm bg-surface py-[4px] shadow-popup"
        >
          <Select.Viewport>
            {Object.entries(labels).map(([order, label]) => (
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

export default OrderBySelect;
