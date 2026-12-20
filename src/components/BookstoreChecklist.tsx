import { Checkbox } from 'radix-ui';
import type { Bookstore } from '@/api/bookstores';
import { CheckIcon, LockIcon } from '@/components/icons';
import { bookstoreLogo } from '@/lib/bookstoreLogo';
import {
  type BookstoreSelection,
  listAllOptions,
  toggleBookstore,
} from '@/lib/bookstoreSelection';

interface BookstoreChecklistProps {
  value: BookstoreSelection;
  onChange: (value: BookstoreSelection) => void;
  bookstores: Bookstore[];
  /** The id of the text that says why a bookstore out of service cannot be chosen. */
  unavailableHintId: string;
}

/**
 * The bookstores of a filter dialog, each a row that is a checkbox. A bookstore out of service is
 * shown but cannot be checked. Two columns from the `md` breakpoint, one below it.
 */
const BookstoreChecklist = ({
  value,
  onChange,
  bookstores,
  unavailableHintId,
}: BookstoreChecklistProps) => (
  <div className="grid gap-[5px] md:grid-cols-2 md:gap-[9px]">
    {listAllOptions(value, bookstores).map(({ id, displayName, isAvailable, isSelected }) => (
      <Checkbox.Root
        key={id}
        checked={isSelected}
        disabled={!isAvailable}
        aria-describedby={isAvailable ? undefined : unavailableHintId}
        onCheckedChange={() => onChange(toggleBookstore(value, id, bookstores))}
        className="popup-row text-[15px] md:text-[16px]"
      >
        <img
          src={bookstoreLogo(id)}
          alt=""
          className="size-[26px] shrink-0 rounded-[7px] bg-logo-backdrop md:size-[30px]"
        />
        <span className="min-w-0 wrap-anywhere">{displayName}</span>
        {isAvailable ? (
          <span className="popup-check ml-auto">
            <Checkbox.Indicator className="flex">
              <CheckIcon className="size-[1.22em]" />
            </Checkbox.Indicator>
          </span>
        ) : (
          <LockIcon className="ml-auto size-[1.22em] shrink-0 text-popup-note" />
        )}
      </Checkbox.Root>
    ))}
  </div>
);

export default BookstoreChecklist;
