import { RadioGroup } from 'radix-ui';
import { type Order, orderLabels, validateOrder } from '@/lib/searchParams';

interface OrderChoicesProps {
  value: Order | undefined;
  onChange: (value: Order | undefined) => void;
  /** The name of the group for screen readers. */
  label: string;
}

/** The orders of a sort dialog, each a row that is a radio button. */
const OrderChoices = ({ value, onChange, label }: OrderChoicesProps) => (
  <RadioGroup.Root
    aria-label={label}
    value={value ?? 'default'}
    onValueChange={(next) => onChange(validateOrder({ order: next }).order)}
    className="grid gap-[5px] md:gap-[9px]"
  >
    {Object.entries(orderLabels).map(([order, text]) => (
      <RadioGroup.Item
        key={order}
        value={order}
        className="popup-row h-[52px] text-[15px] md:h-auto md:text-[16px]"
      >
        {text}
        <span className="popup-radio ml-auto" />
      </RadioGroup.Item>
    ))}
  </RadioGroup.Root>
);

export default OrderChoices;
