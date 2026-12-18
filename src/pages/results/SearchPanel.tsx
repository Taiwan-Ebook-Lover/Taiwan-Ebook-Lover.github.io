import { faSearch } from '@fortawesome/free-solid-svg-icons/faSearch';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Dialog } from 'radix-ui';
import { type ReactNode, useState } from 'react';
import { track } from '@/lib/analytics';
import { scrollToFocus } from '@/lib/scroll';

interface SearchPanelProps {
  onConfirm: () => void;
  /** Called when the panel is closed in another way than with its button. */
  onDismiss: () => void;
  /** Gets a function that closes the panel and confirms. */
  children: (confirm: () => void) => ReactNode;
}

export const PanelSection = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="grid grid-cols-1">
    <h3 className="my-[16px] flex items-center gap-[1em] whitespace-nowrap before:flex-1 before:border-t before:border-border-subtle after:flex-1 after:border-t after:border-border-subtle">
      {title}
    </h3>
    {children}
  </section>
);

/** The button in the header of a phone, and the panel with the search settings it opens. */
const SearchPanel = ({ onConfirm, onDismiss, children }: SearchPanelProps) => {
  const [isOpen, setIsOpen] = useState(false);

  const confirm = () => {
    setIsOpen(false);
    onConfirm();
  };

  const changeOpen = (open: boolean) => {
    setIsOpen(open);
    if (open) track('open_search_panel', {});
    else onDismiss();
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={changeOpen}>
      <Dialog.Trigger
        aria-label="打開搜尋面板"
        className="flex h-[32px] cursor-pointer items-center justify-self-start px-[15px] text-[1.5rem] md:hidden"
      >
        <FontAwesomeIcon icon={faSearch} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-overlay" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 left-0 z-40 flex w-[26rem] max-w-[calc(100vw-1.5rem)] flex-col bg-surface shadow-popup outline-none"
        >
          <div className="flex items-center justify-between border-b border-border-subtle px-[24px] py-[16px]">
            <Dialog.Title className="text-[16px] leading-[22px] font-medium text-heading">
              搜尋
            </Dialog.Title>
            <button
              type="button"
              onClick={confirm}
              className="h-[32px] cursor-pointer rounded-sm bg-primary px-[16px] text-on-primary hover:bg-primary-hover"
            >
              確認
            </button>
          </div>
          <div onFocus={scrollToFocus} className="flex-1 overflow-y-auto p-[24px]">
            {children(confirm)}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default SearchPanel;
