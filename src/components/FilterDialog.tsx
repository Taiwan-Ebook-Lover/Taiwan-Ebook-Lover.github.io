import { Dialog } from 'radix-ui';
import { type ReactElement, useId, useState } from 'react';
import { useBookstores } from '@/api/bookstores';
import BookstoreChecklist from '@/components/BookstoreChecklist';
import BookstoreListMessage from '@/components/BookstoreListMessage';
import {
  popupPrimaryActionClassName,
  popupSecondaryActionClassName,
  popupTextActionClassName,
} from '@/components/glass';
import { type DialogLook, GlassDialogPanel } from '@/components/GlassDialog';
import { FilterIcon, LockIcon } from '@/components/icons';
import {
  type BookstoreSelection,
  canSearch,
  countSelected,
  noBookstoreMessage,
} from '@/lib/bookstoreSelection';

/** The changed selection in the dialog, until 套用篩選 commits it. */
export interface FilterDraft {
  selection: BookstoreSelection;
  /** 套用篩選 was pressed without any bookstore, which the dialog then says. */
  isEmptyApplied?: boolean;
}

interface FilterPanelProps {
  /** The applied selection. */
  value: BookstoreSelection;
  /**
   * The component that opens the dialog keeps the draft. There is none before the first change, and
   * the dialog follows `value`, which a record only has once the list of bookstores is here.
   */
  draft: FilterDraft | undefined;
  onDraftChange: (draft: FilterDraft) => void;
  /** Called by 套用篩選 with the draft, which is never empty. */
  onApply: (value: BookstoreSelection) => void;
  /** Called after `onApply`, to close the dialog. */
  onClose: () => void;
  look?: DialogLook;
  onCloseAutoFocus?: (event: Event) => void;
}

interface FilterDialogProps extends Pick<FilterPanelProps, 'value' | 'onApply'> {
  trigger: ReactElement;
}

/**
 * 篩選書店: a draft of the selection, which only 套用篩選 commits. Closing the dialog in any other
 * way drops the draft. 全選 selects every bookstore that is in service, 取消全選 clears the draft.
 * Render it in a `Dialog.Root` only while it is open. Without the list of bookstores there is nothing
 * to choose, only why.
 */
export const FilterPanel = ({
  value,
  draft,
  onDraftChange,
  onApply,
  onClose,
  ...panel
}: FilterPanelProps) => {
  const { data: bookstores } = useBookstores();
  const hintId = useId();
  const { selection, isEmptyApplied } = draft ?? { selection: value };

  const changeDraft = (next: BookstoreSelection) => onDraftChange({ selection: next });

  const apply = () => {
    if (!canSearch(selection)) return onDraftChange({ selection, isEmptyApplied: true });
    onApply(selection);
    onClose();
  };

  const frame = { ...panel, Icon: FilterIcon, title: '篩選書店', width: 'wide' } as const;

  if (!bookstores) {
    return (
      <GlassDialogPanel {...frame}>
        <BookstoreListMessage />
      </GlassDialogPanel>
    );
  }
  return (
    <GlassDialogPanel
      {...frame}
      description={`已選 ${countSelected(selection, bookstores)} 間書店，共 ${bookstores.length} 間`}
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
        value={selection}
        onChange={changeDraft}
        bookstores={bookstores}
        unavailableHintId={hintId}
      />
    </GlassDialogPanel>
  );
};

/** 篩選書店 of the home page, with the button that opens it. */
const FilterDialog = ({ value, onApply, trigger }: FilterDialogProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState<FilterDraft>();

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        setDraft(undefined);
      }}
    >
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      {isOpen && (
        <FilterPanel
          value={value}
          draft={draft}
          onDraftChange={setDraft}
          onApply={onApply}
          onClose={() => setIsOpen(false)}
        />
      )}
    </Dialog.Root>
  );
};

export default FilterDialog;
