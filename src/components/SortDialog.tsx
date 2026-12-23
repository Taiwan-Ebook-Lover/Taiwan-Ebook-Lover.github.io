import { Dialog } from 'radix-ui';
import { type ReactElement, useState } from 'react';
import { popupPrimaryActionClassName, popupSecondaryActionClassName } from '@/components/glass';
import { type DialogLook, GlassDialogClose, GlassDialogPanel } from '@/components/GlassDialog';
import { SortIcon } from '@/components/icons';
import OrderChoices from '@/components/OrderChoices';
import type { Order } from '@/lib/searchParams';

interface SortPanelProps {
  /** The applied order. */
  value: Order | undefined;
  /** Called by 套用排序 with the draft. */
  onApply: (value: Order | undefined) => void;
  /** Called after `onApply`, to close the dialog. */
  onClose: () => void;
  look?: DialogLook;
  anchorClassName?: string;
  onCloseAutoFocus?: (event: Event) => void;
}

interface SortDialogProps extends Pick<SortPanelProps, 'value' | 'onApply'> {
  trigger: ReactElement;
}

/**
 * 排序方式: choosing a row only changes a draft, which 套用排序 commits. Render it in a `Dialog.Root`
 * only while it is open, so that every draft starts from `value`.
 */
export const SortPanel = ({ value, onApply, onClose, ...panel }: SortPanelProps) => {
  const [draft, setDraft] = useState(value);

  const apply = () => {
    onApply(draft);
    onClose();
  };

  return (
    <GlassDialogPanel
      {...panel}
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
    </GlassDialogPanel>
  );
};

/** 排序方式 of the home page, with the button that opens it. */
const SortDialog = ({ value, onApply, trigger }: SortDialogProps) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog.Root open={isOpen} onOpenChange={setIsOpen}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      {isOpen && <SortPanel value={value} onApply={onApply} onClose={() => setIsOpen(false)} />}
    </Dialog.Root>
  );
};

export default SortDialog;
