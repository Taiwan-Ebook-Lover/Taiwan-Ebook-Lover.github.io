import { faCheck } from '@fortawesome/free-solid-svg-icons/faCheck';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Checkbox } from 'radix-ui';
import type { ReactNode } from 'react';
import { type BookstoreSelection, useBookstores } from '@/api/bookstores';

interface OptionProps {
  checked: Checkbox.CheckedState;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}

const Option = ({ checked, onChange, children }: OptionProps) => (
  <label className="flex cursor-pointer items-center">
    <Checkbox.Root
      checked={checked}
      onCheckedChange={(next) => onChange(next === true)}
      className="mx-0 mr-[8px] flex size-[16px] shrink-0 cursor-pointer items-center justify-center rounded-sm border border-border bg-surface hover:border-primary data-[state=checked]:border-primary data-[state=checked]:bg-primary"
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
  const options = bookstores.filter(({ isOnline }) => isOnline);
  const selected = value ?? options.map(({ id }) => id);

  const toggle = (id: string, checked: boolean) => {
    const next = options
      .map((option) => option.id)
      .filter((optionId) => (optionId === id ? checked : selected.includes(optionId)));
    onChange(next.length === options.length ? undefined : next);
  };

  return (
    <>
      <Option
        checked={value === undefined || (value.length > 0 && 'indeterminate')}
        onChange={(checked) => onChange(checked ? undefined : [])}
      >
        全選
      </Option>
      <div
        className={`mt-[1rem] grid w-[22.5rem] max-w-full gap-x-[1rem] gap-y-[1.5rem] border-t border-dashed border-border-subtle pt-[1rem] ${columns === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}
      >
        {options.map(({ id, displayName }) => (
          <Option
            key={id}
            checked={selected.includes(id)}
            onChange={(checked) => toggle(id, checked)}
          >
            {displayName}
          </Option>
        ))}
      </div>
    </>
  );
};

export default BookstoreOptions;
