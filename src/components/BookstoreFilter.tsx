import { faCheck, faFilter } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Checkbox } from 'radix-ui';
import type { ReactNode } from 'react';
import { useBookstores } from '@/api/bookstores';
import Popover, { PopoverClose } from '@/components/Popover';

/** The ids of the bookstores to search, or `undefined` for all of them. */
export type BookstoreSelection = string[] | undefined;

interface BookstoreFilterProps {
  value: BookstoreSelection;
  onChange: (value: BookstoreSelection) => void;
}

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

const BookstoreFilter = ({ value, onChange }: BookstoreFilterProps) => {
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
    <Popover
      label="篩選書店"
      trigger={
        <button
          type="button"
          className="flex h-[40px] cursor-pointer items-center rounded-sm border border-border bg-surface px-[1.2rem] text-lg shadow-button transition-colors hover:border-primary-hover hover:text-primary-hover data-[state=open]:border-primary-hover data-[state=open]:text-primary-hover"
        >
          <FontAwesomeIcon icon={faFilter} widthAuto className="mr-[0.5rem]" />
          篩選書店
        </button>
      }
    >
      <Option
        checked={value === undefined || (value.length > 0 && 'indeterminate')}
        onChange={(checked) => onChange(checked ? undefined : [])}
      >
        全選
      </Option>
      <div className="my-[1rem] grid w-[22.5rem] max-w-full grid-cols-2 gap-x-[1rem] gap-y-[1.5rem] border-y border-dashed border-border-subtle py-[1rem]">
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
      <PopoverClose className="h-[32px] cursor-pointer rounded-sm bg-primary px-[16px] text-on-primary hover:bg-primary-hover">
        確認
      </PopoverClose>
    </Popover>
  );
};

export default BookstoreFilter;
