import { faChevronDown } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Select } from 'radix-ui';

const labels = {
  default: '綜合排序',
  priceAsc: '價格由低至高',
  priceDesc: '價格由高至低',
};

export type OrderBy = keyof typeof labels;

interface OrderBySelectProps {
  value: OrderBy;
  onChange: (value: OrderBy) => void;
}

const OrderBySelect = ({ value, onChange }: OrderBySelectProps) => (
  <Select.Root value={value} onValueChange={(next) => onChange(next as OrderBy)}>
    <Select.Trigger
      aria-label="結果排序"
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
        sideOffset={4}
        className="z-40 w-(--radix-select-trigger-width) rounded-sm bg-surface py-[4px] shadow-popup"
      >
        <Select.Viewport>
          {Object.entries(labels).map(([order, label]) => (
            <Select.Item
              key={order}
              value={order}
              className="cursor-pointer px-[12px] py-[5px] outline-none data-highlighted:bg-page data-[state=checked]:bg-primary-soft data-[state=checked]:font-semibold"
            >
              <Select.ItemText>{label}</Select.ItemText>
            </Select.Item>
          ))}
        </Select.Viewport>
      </Select.Content>
    </Select.Portal>
  </Select.Root>
);

export default OrderBySelect;
