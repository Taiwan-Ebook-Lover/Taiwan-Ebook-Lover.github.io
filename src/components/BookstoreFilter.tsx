import { faFilter } from '@fortawesome/free-solid-svg-icons/faFilter';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ChevronDown, Settings2 } from 'lucide-react';
import BookstoreOptions, { type BookstoreOptionsProps } from '@/components/BookstoreOptions';
import { glassButtonClassName } from '@/components/glass';
import Popover, { PopoverClose } from '@/components/Popover';

interface BookstoreFilterProps extends BookstoreOptionsProps {
  onConfirm?: () => void;
  onOpenChange?: (isOpen: boolean) => void;
  /** `glass` is the button of the home page (#188). The popover gets the new look in #190. */
  look?: 'box' | 'glass';
}

const BookstoreFilter = ({
  value,
  onChange,
  onConfirm,
  onOpenChange,
  look = 'box',
}: BookstoreFilterProps) => (
  <Popover
    onOpenChange={onOpenChange}
    label="篩選書店"
    trigger={
      look === 'glass' ? (
        <button type="button" className={`${glassButtonClassName} h-[45px] md:h-[48px]`}>
          <Settings2 aria-hidden className="size-[18px] shrink-0 -scale-x-100 md:size-[20px]" />
          篩選書店
          <ChevronDown aria-hidden className="size-[16px] shrink-0 opacity-80" />
        </button>
      ) : (
        <button
          type="button"
          className="flex h-[40px] cursor-pointer items-center rounded-sm border border-border bg-surface px-[1.2rem] text-lg shadow-button transition-colors hover:border-primary-hover hover:text-primary-hover data-[state=open]:border-primary-hover data-[state=open]:text-primary-hover"
        >
          <FontAwesomeIcon icon={faFilter} widthAuto className="mr-[0.5rem]" />
          篩選書店
        </button>
      )
    }
    footer={
      <div className="mt-[1rem] border-t border-dashed border-border-subtle pt-[1rem]">
        <PopoverClose
          onClick={onConfirm}
          className="h-[32px] cursor-pointer rounded-sm bg-primary px-[16px] text-on-primary hover:bg-primary-hover"
        >
          確認
        </PopoverClose>
      </div>
    }
  >
    <BookstoreOptions value={value} onChange={onChange} columns={2} />
  </Popover>
);

export default BookstoreFilter;
