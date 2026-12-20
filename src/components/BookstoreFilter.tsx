import { faFilter } from '@fortawesome/free-solid-svg-icons/faFilter';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import BookstoreOptions, { type BookstoreOptionsProps } from '@/components/BookstoreOptions';
import Popover, { PopoverClose } from '@/components/Popover';

interface BookstoreFilterProps extends BookstoreOptionsProps {
  onConfirm?: () => void;
  onOpenChange?: (isOpen: boolean) => void;
}

const BookstoreFilter = ({
  value,
  onChange,
  onConfirm,
  onOpenChange,
}: BookstoreFilterProps) => (
  <Popover
    onOpenChange={onOpenChange}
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
