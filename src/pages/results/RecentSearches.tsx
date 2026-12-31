import { Dialog } from 'radix-ui';
import { type MouseEvent, type Ref, useId } from 'react';
import { popupPrimaryActionClassName, popupSecondaryActionClassName } from '@/components/glass';
import { GlassDialogClose, GlassDialogPanel } from '@/components/GlassDialog';
import { ClockIcon, CloseIcon } from '@/components/icons';
import { clearRecentSearches, removeRecentSearch } from '@/lib/recentSearches';

const looks = {
  // Below the field, 10px from it, and as wide.
  toolbar: {
    panel:
      'glass-popup-results popup-results absolute inset-x-0 top-[calc(100%+10px)] max-h-[calc(100dvh-96px)] rounded-[23px] px-[18px] pt-[12px] pb-[10px]',
    header: 'h-[44px]',
    title: 'text-[16px]',
    clear: 'text-[14px]',
    row: 'h-[46px] border-t border-results-rule',
    icon: '',
    removeIcon: 'text-text-muted',
  },
  // Between the title 搜尋 and the bar with the field, which is above the keyboard of the system.
  phone: {
    panel:
      'fixed inset-x-0 top-[72px] bottom-[calc(var(--keyboard-inset)+56px+max(10px,env(safe-area-inset-bottom)))] px-[20px]',
    header: 'h-[47px] pt-[13px]',
    title: 'text-[17px] text-sidebar-caption dark:text-heading',
    clear: 'text-[15px]',
    row: 'h-[57px] border-b border-results-rule',
    icon: 'text-sidebar-caption dark:text-text-muted',
    removeIcon: 'text-sidebar-caption dark:text-text-muted',
  },
};

interface RecentSearchesProps {
  look: keyof typeof looks;
  keywords: string[];
  /** Whether the keywords are the ones that contain what is in the field. */
  isFiltered: boolean;
  /** Searches the keyword. */
  onChoose: (keyword: string) => void;
  /** A key removed a keyword, and its button had the focus. */
  onFocusLost: () => void;
  onClear: () => void;
  /** 清除, which gets the focus back from 清除最近搜尋？. */
  clearRef: Ref<HTMLButtonElement>;
}

/** Keeps the focus in the field, so that a press on the panel does not end the editing. */
const keepFocus = (event: MouseEvent) => event.preventDefault();

/**
 * 最近搜尋 (#29, docs/redesign-spec.md 2.2) while the keyword is edited: a glass panel below the
 * field of a toolbar, and on a phone a list in the place of the page.
 */
const RecentSearches = ({
  look,
  keywords,
  isFiltered,
  onChoose,
  onFocusLost,
  onClear,
  clearRef,
}: RecentSearchesProps) => {
  const titleId = useId();
  const classNames = looks[look];

  return (
    <div role="presentation" onMouseDown={keepFocus}>
      <section
        aria-labelledby={titleId}
        className={`overflow-y-auto overscroll-contain text-text ${classNames.panel}`}
      >
        <div className={`flex items-center justify-between ${classNames.header}`}>
          <h3 id={titleId} className={`font-semibold ${classNames.title}`}>
            {isFiltered ? '符合的紀錄' : '最近搜尋'}
          </h3>
          <button
            type="button"
            // 清除 of the field only empties the field.
            aria-label="清除最近搜尋"
            ref={clearRef}
            onClick={onClear}
            className={`press-area cursor-pointer rounded-[4px] font-semibold text-accent outline-offset-2 outline-focus focus-visible:outline-2 ${classNames.clear}`}
          >
            清除
          </button>
        </div>
        <ul>
          {keywords.map((keyword) => (
            <li key={keyword} className={`flex items-center ${classNames.row}`}>
              <button
                type="button"
                onClick={() => onChoose(keyword)}
                className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-[11px] rounded-[8px] text-start text-[16px] font-medium -outline-offset-2 outline-focus hover:opacity-80 focus-visible:outline-2"
              >
                <ClockIcon className={`size-[20px] shrink-0 ${classNames.icon}`} />
                <span className="truncate">{keyword}</span>
              </button>
              <button
                type="button"
                aria-label={`刪除「${keyword}」`}
                onClick={({ currentTarget }) => {
                  if (currentTarget === document.activeElement) onFocusLost();
                  removeRecentSearch(keyword);
                }}
                className={`-mr-[12px] flex h-full w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[8px] -outline-offset-2 outline-focus hover:opacity-80 focus-visible:outline-2 ${classNames.removeIcon}`}
              >
                <CloseIcon className="size-[20px]" />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};

interface ClearRecentSearchesProps {
  look: keyof typeof looks;
  isOpen: boolean;
  onClose: () => void;
  onCloseAutoFocus: () => void;
}

/** Asks before all keywords are removed. */
export const ClearRecentSearches = ({
  look,
  isOpen,
  onClose,
  onCloseAutoFocus,
}: ClearRecentSearchesProps) => (
  <Dialog.Root open={isOpen} onOpenChange={onClose}>
    <GlassDialogPanel
      look={look === 'phone' ? 'sheet' : 'results'}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        onCloseAutoFocus();
      }}
      Icon={ClockIcon}
      title="清除最近搜尋？"
      description="這會刪除此裝置上的搜尋紀錄。"
      width="medium"
      contentClassName=""
      secondaryActions={
        <GlassDialogClose className={popupSecondaryActionClassName}>取消</GlassDialogClose>
      }
      primaryAction={
        <GlassDialogClose className={popupPrimaryActionClassName} onClick={clearRecentSearches}>
          全部清除
        </GlassDialogClose>
      }
    >
      {null}
    </GlassDialogPanel>
  </Dialog.Root>
);

export default RecentSearches;
