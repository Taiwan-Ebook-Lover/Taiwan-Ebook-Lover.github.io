import { type ReactElement, useState } from 'react';
import { popupPrimaryActionClassName, popupSecondaryActionClassName } from '@/components/glass';
import GlassDialog, { GlassDialogClose } from '@/components/GlassDialog';
import { SortIcon } from '@/components/icons';
import OrderChoices from '@/components/OrderChoices';
import type { Order } from '@/lib/searchParams';

interface SortDialogProps {
  /** The applied order. */
  value: Order | undefined;
  /** Called by 套用排序 with the draft. */
  onApply: (value: Order | undefined) => void;
  trigger: ReactElement;
}

/** 排序方式: choosing a row only changes a draft, which 套用排序 commits. */
const SortDialog = ({ value, onApply, trigger }: SortDialogProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState(value);

  const changeOpen = (next: boolean) => {
    if (next) setDraft(value);
    setIsOpen(next);
  };

  const apply = () => {
    onApply(draft);
    setIsOpen(false);
  };

  return (
    <GlassDialog
      trigger={trigger}
      isOpen={isOpen}
      onOpenChange={changeOpen}
      Icon={SortIcon}
      title="排序方式"
      description="選擇搜尋結果的排列方式"
      width="narrow"
      secondaryActions={
        <GlassDialogClose className={popupSecondaryActionClassName}>取消</GlassDialogClose>
      }
      primaryAction={
        <button type="button" onClick={apply} className={popupPrimaryActionClassName}>
          套用排序
        </button>
      }
    >
      <OrderChoices value={draft} onChange={setDraft} label="排序方式" />
    </GlassDialog>
  );
};

export default SortDialog;
