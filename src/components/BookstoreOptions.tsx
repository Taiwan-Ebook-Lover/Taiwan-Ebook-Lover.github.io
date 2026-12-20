import { faCheck } from '@fortawesome/free-solid-svg-icons/faCheck';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Checkbox } from 'radix-ui';
import type { ReactNode } from 'react';
import { useBookstores } from '@/api/bookstores';
import {
  allCheckedState,
  type BookstoreSelection,
  listOptions,
  toggleAll,
  toggleBookstore,
} from '@/lib/bookstoreSelection';

interface OptionProps {
  checked: Checkbox.CheckedState;
  onChange: () => void;
  children: ReactNode;
}

const Option = ({ checked, onChange, children }: OptionProps) => (
  <label className="flex cursor-pointer items-center">
    <Checkbox.Root
      checked={checked}
      onCheckedChange={onChange}
      className="mx-0 mr-[8px] flex size-[16px] shrink-0 cursor-pointer items-center justify-center rounded-sm border border-border bg-surface outline-offset-2 outline-text hover:border-primary focus-visible:outline-2 data-[state=checked]:border-primary data-[state=checked]:bg-primary"
    >
      <Checkbox.Indicator className="flex">
        {checked === 'indeterminate' ? (
          <span className="size-[8px] bg-primary" />
        ) : (
          <FontAwesomeIcon icon={faCheck} className="text-[11px] text-on-primary" />
        )}
      </Checkbox.Indicator>
    </Checkbox.Root>
    {children}
  </label>
);

export interface BookstoreOptionsProps {
  value: BookstoreSelection;
  onChange: (value: BookstoreSelection) => void;
}

interface Props extends BookstoreOptionsProps {
  columns: 1 | 2;
}

const BookstoreOptions = ({ value, onChange, columns }: Props) => {
  const { data: bookstores = [] } = useBookstores();

  return (
    <>
      <Option checked={allCheckedState(value)} onChange={() => onChange(toggleAll(value))}>
        全選
      </Option>
      <div
        className={`mt-[1rem] grid w-[22.5rem] max-w-full gap-x-[1rem] gap-y-[1.5rem] border-t border-dashed border-border-subtle pt-[1rem] ${columns === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}
      >
        {listOptions(value, bookstores).map(({ id, displayName, isSelected }) => (
          <Option
            key={id}
            checked={isSelected}
            onChange={() => onChange(toggleBookstore(value, id, bookstores))}
          >
            {displayName}
          </Option>
        ))}
      </div>
    </>
  );
};

export default BookstoreOptions;
