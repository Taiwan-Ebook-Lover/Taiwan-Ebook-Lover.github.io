import { type ReactElement, useId, useState } from 'react';
import { useBookstores } from '@/api/bookstores';
import BookstoreChecklist from '@/components/BookstoreChecklist';
import {
  popupPrimaryActionClassName,
  popupSecondaryActionClassName,
  popupTextActionClassName,
} from '@/components/glass';
import GlassDialog from '@/components/GlassDialog';
import { FilterIcon, LockIcon } from '@/components/icons';
import {
  type BookstoreSelection,
  canSearch,
  countSelected,
  noBookstoreMessage,
} from '@/lib/bookstoreSelection';

interface FilterDialogProps {
  /** The applied selection. */
  value: BookstoreSelection;
  /** Called by 套用篩選 with the draft, which is never empty. */
  onApply: (value: BookstoreSelection) => void;
  trigger: ReactElement;
}

/**
 * 篩選書店: a draft of the selection, which only 套用篩選 commits. Closing the dialog in any other
 * way drops the draft. 全選 selects every bookstore that is in service, 取消全選 clears the draft.
 */
const FilterDialog = ({ value, onApply, trigger }: FilterDialogProps) => {
  const { data: bookstores = [] } = useBookstores();
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [isEmptyApplied, setIsEmptyApplied] = useState(false);
  const hintId = useId();

  const changeDraft = (next: BookstoreSelection) => {
    setDraft(next);
    setIsEmptyApplied(false);
  };

  const changeOpen = (next: boolean) => {
    if (next) changeDraft(value);
    setIsOpen(next);
  };

  const apply = () => {
    if (!canSearch(draft)) return setIsEmptyApplied(true);
    onApply(draft);
    setIsOpen(false);
  };

  return (
    <GlassDialog
      trigger={trigger}
      isOpen={isOpen}
      onOpenChange={changeOpen}
      Icon={FilterIcon}
      title="篩選書店"
      description={`已選 ${countSelected(draft, bookstores)} 間書店，共 ${bookstores.length} 間`}
      width="wide"
      // Always there, as in the prototype, so that the list does not move when a bookstore stops.
      notice={
        <>
          <LockIcon className="size-[16px] shrink-0" />
          <span id={hintId}>無法勾選的書店目前暫停服務。</span>
        </>
      }
      secondaryActions={
        <>
          <button
            type="button"
            onClick={() => changeDraft(undefined)}
            className={popupSecondaryActionClassName}
          >
            全選
          </button>
          <button type="button" onClick={() => changeDraft([])} className={popupTextActionClassName}>
            取消全選
          </button>
        </>
      }
      message={isEmptyApplied && noBookstoreMessage}
      primaryAction={
        <button type="button" onClick={apply} className={popupPrimaryActionClassName}>
          套用篩選
        </button>
      }
    >
      <BookstoreChecklist
        value={draft}
        onChange={changeDraft}
        bookstores={bookstores}
        unavailableHintId={hintId}
      />
    </GlassDialog>
  );
};

export default FilterDialog;
