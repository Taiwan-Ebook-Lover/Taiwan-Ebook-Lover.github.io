import { faChevronDown } from '@fortawesome/free-solid-svg-icons/faChevronDown';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Select } from 'radix-ui';
import { useKeyboardOutline } from '@/hooks/useKeyboardOutline';
import { type Order, orderLabels, validateOrder } from '@/lib/searchParams';

interface OrderBySelectProps {
  value: Order | undefined;
  onChange: (value: Order | undefined) => void;
}

const OrderBySelect = ({ value, onChange }: OrderBySelectProps) => {
  const { outlineClassName, onPointerUse } = useKeyboardOutline();

  return (
    <Select.Root
      value={value ?? 'default'}
      onValueChange={(next) => onChange(validateOrder({ order: next }).order)}
    >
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
      <Select.Portal>
        <Select.Content
          position="popper"
          onPointerMove={onPointerUse}
          sideOffset={4}
          className="z-40 w-(--radix-select-trigger-width) rounded-sm bg-surface py-[4px] shadow-popup"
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

export default OrderBySelect;
