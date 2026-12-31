import { type FormEvent, type KeyboardEvent, type MouseEvent, type RefObject, useRef } from 'react';
import { flushSync } from 'react-dom';
import { CloseIcon, SearchIcon } from '@/components/icons';
import { useHistoryNavigation } from '@/hooks/useHistoryNavigation';
import { searchShortcutKeys, searchShortcutLabel } from '@/hooks/useSearchShortcut';
import { useRecentSearches } from '@/lib/recentSearches';
import { hasScreenKeyboard, type KeywordEditing } from './keywordEditing';
import { closeOverlay, type OverlayState } from './overlay';
import RecentSearches, { ClearRecentSearches } from './RecentSearches';

/** The hint of the search field once its keyword is cleared. */
export const searchFieldHint = '書名或 ISBN';

interface SearchFieldProps {
  value: string;
  onChange: (keyword: string) => void;
  editing: KeywordEditing;
  overlays: OverlayState;
  /**
   * `toolbar` is the field in the toolbar of the wide layout (#192) and of a tablet, and `phone`
   * the one in the bar at the bottom of a phone (#193).
   */
  look: 'toolbar' | 'phone';
  /** The wide toolbar shows ⌘ K, and ↵ while the field is edited, to a mouse and a keyboard. */
  hasKeyHints?: boolean;
  /** The hint when the field is empty. */
  placeholder?: string;
  inputRef: RefObject<HTMLInputElement | null>;
  /** The button that takes the place of the field on a phone that is scrolled. */
  collapsedRef?: RefObject<HTMLButtonElement | null>;
}

const looks = {
  toolbar: {
    form: 'glass-search-field h-[44px] gap-[9px] rounded-[30px] px-[14px]',
    idle: 'has-[input:focus-visible]:outline-2',
    // The border and the shade of the editing show where the focus is.
    editing: 'search-field-editing',
    icon: 'size-[20px]',
    input: 'text-[16px] placeholder:text-text-muted',
    clear: 'size-[18px]',
    clearIcon: 'size-[13px]',
    cancel: 'text-[16px] font-semibold',
    gap: 'gap-[14px]',
  },
  phone: {
    form: 'phone-field rounded-full',
    idle: 'h-[52px] gap-[9px] px-[17px] has-[input:focus-visible]:outline-2',
    editing: 'has-[input:focus]:phone-field-editing h-[46px] gap-[6px] px-[12px]',
    icon: 'size-[21px]',
    input: 'text-[17px] text-phone-field-text placeholder:text-phone-field-text',
    clear: 'size-[19px]',
    clearIcon: 'size-[15px]',
    cancel: 'text-[17px] font-medium',
    gap: 'gap-[12px]',
  },
};

/** Keeps the focus in the field when one of its buttons is pressed. */
const keepFocus = (event: MouseEvent) => event.preventDefault();

/**
 * A ref for the field while it is edited. The field of another layout takes over the editing, with
 * the cursor after the draft.
 */
const resumeEditing = (container: HTMLDivElement | null) => {
  if (!container || container.contains(document.activeElement)) return;
  const field = container.querySelector('input');
  field?.focus({ preventScroll: true });
  field?.setSelectionRange(field.value.length, field.value.length);
};

/**
 * The search field of the results page (#195). A press, ⌘ K or typing starts the editing, and the
 * first two select the keyword; while it is edited, the field has 清除, and 取消 is next to it.
 * The Tab key only moves the focus to it, so that the tools that the editing hides stay in reach.
 * Enter, or ↵, sends it, but not while an input method still composes a word. Esc and 取消 go
 * back to the keyword that was sent, and so does going back or forward in the history. The
 * keywords of 最近搜尋 that match the draft show with it (#29).
 */
const SearchField = ({
  value,
  onChange,
  editing,
  overlays,
  look,
  hasKeyHints = false,
  placeholder = searchFieldHint,
  inputRef: input,
  collapsedRef,
}: SearchFieldProps) => {
  const classNames = looks[look];
  const { isEditing } = editing;
  const isComposing = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const clearRecentRef = useRef<HTMLButtonElement>(null);
  const recentSearches = useRecentSearches(value);
  const isErasing = overlays.overlay?.type === 'erase';

  /**
   * The visitor is done, and the focus stays in the field, after the keyword, for the next search.
   * A press on 取消 of a toolbar takes it away. The keyboard of the system closes once the focus is
   * on the form around the input, where the Tab key and a screen reader go on from.
   */
  const finish = (by: 'key' | 'pointer' | 'submit') => {
    const field = input.current;
    if (!field) return collapsedRef?.current?.focus();
    if (hasScreenKeyboard() || (look === 'phone' && by === 'submit')) {
      return formRef.current?.focus({ preventScroll: true });
    }
    if (look === 'toolbar' && by === 'pointer') return field.blur();
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
  };

  const cancel = (by: 'key' | 'pointer') => {
    // The field shows the keyword that was sent before the cursor goes after it.
    flushSync(editing.cancel);
    finish(by);
  };

  useHistoryNavigation(isEditing, () => {
    flushSync(editing.drop);
    finish('key');
  });

  const submit = (keyword?: string) => {
    // A phone that is scrolled shows the magnifier again before it gets the focus.
    if (flushSync(() => editing.submit(keyword))) finish('submit');
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit();
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    // Safari ends the composition before the Enter that ends it, which then has the key code 229.
    const composes = isComposing.current || event.nativeEvent.isComposing || event.keyCode === 229;
    if (event.key === 'Enter' && event.target === input.current && composes) event.preventDefault();
    if (event.key === 'Escape' && !composes && isEditing) {
      event.preventDefault();
      cancel('key');
    }
  };

  return (
    <>
      <div
        role="presentation"
        ref={isEditing ? resumeEditing : undefined}
        className={`flex min-w-0 flex-1 items-center ${classNames.gap}`}
        // Also from 最近搜尋 and 取消, where the Tab key goes.
        onKeyDown={handleKeyDown}
        onBlur={({ currentTarget, relatedTarget }) => {
          // A phone edits in a layer of its own, which only 取消 and a search close. 清除最近搜尋？ takes
          // the focus and gives it back.
          if (look === 'toolbar' && isEditing && !isErasing && !currentTarget.contains(relatedTarget)) {
            editing.leave();
          }
        }}
      >
        <div className="relative min-w-0 flex-1">
          <form
            ref={formRef}
            role="search"
            tabIndex={-1}
            onSubmit={handleSubmit}
            className={`flex items-center outline-offset-2 outline-focus ${classNames.form} ${isEditing ? classNames.editing : classNames.idle}`}
          >
            <SearchIcon className={`shrink-0 ${classNames.icon}`} />
            <input
              ref={input}
              value={value}
              onChange={(event) => {
                editing.begin();
                onChange(event.target.value);
              }}
              onClick={(event) => {
                if (isEditing) return;
                // The field of a phone shows the draft only once the editing starts.
                flushSync(editing.begin);
                event.currentTarget.select();
              }}
              onCompositionStart={() => {
                isComposing.current = true;
              }}
              onCompositionEnd={() => {
                isComposing.current = false;
              }}
              placeholder={placeholder}
              aria-label={`搜尋${searchFieldHint}`}
              aria-keyshortcuts={searchShortcutKeys}
              enterKeyHint="search"
              autoComplete="off"
              className={`min-w-0 flex-1 bg-transparent caret-accent outline-none selection:bg-search-selection selection:text-on-search-selection ${classNames.input}`}
            />
            {isEditing && value && (
              <button
                type="button"
                aria-label="清除"
                onMouseDown={keepFocus}
                onClick={() => {
                  onChange('');
                  input.current?.focus();
                }}
                className={`search-clear press-area flex shrink-0 cursor-pointer items-center justify-center rounded-full outline-offset-2 outline-focus focus-visible:outline-2 ${classNames.clear}`}
              >
                <CloseIcon className={classNames.clearIcon} />
              </button>
            )}
            {hasKeyHints &&
              (isEditing ? (
                <button
                  type="submit"
                  aria-label="搜尋"
                  onMouseDown={keepFocus}
                  className="search-key hidden shrink-0 cursor-pointer outline-offset-2 outline-focus focus-visible:outline-2 pointer-fine:block"
                >
                  ↵
                </button>
              ) : (
                <kbd aria-hidden="true" className="search-key hidden shrink-0 pointer-fine:block @max-[200px]:hidden!">
                  {searchShortcutLabel}
                </kbd>
              ))}
          </form>
          {isEditing && recentSearches.length > 0 && (
            <RecentSearches
              look={look}
              keywords={recentSearches}
              isFiltered={Boolean(value.trim())}
              clearRef={clearRecentRef}
              onChoose={submit}
              onFocusLost={() => input.current?.focus()}
              onClear={() => overlays.onOverlayChange({ type: 'erase' })}
            />
          )}
        </div>
        {isEditing && (
          <button
            type="button"
            onMouseDown={keepFocus}
            // A key that presses 取消 has no pointer, and keeps the focus in the field.
            onClick={(event) => cancel(event.detail === 0 ? 'key' : 'pointer')}
            className={`shrink-0 cursor-pointer rounded-[6px] text-accent outline-offset-2 outline-focus focus-visible:outline-2 ${classNames.cancel}`}
          >
            取消
          </button>
        )}
      </div>
      <ClearRecentSearches
        look={look}
        isOpen={isErasing}
        onClose={() => overlays.onOverlayChange(closeOverlay('erase'))}
        // 清除 is gone once there is nothing to clear.
        onCloseAutoFocus={() => (clearRecentRef.current ?? input.current)?.focus()}
      />
    </>
  );
};

export default SearchField;
