import { type FormEvent, type KeyboardEvent, type MouseEvent, type RefObject, useRef } from 'react';
import { flushSync } from 'react-dom';
import { CloseIcon, SearchIcon } from '@/components/icons';
import { searchShortcutKeys, searchShortcutLabel } from '@/hooks/useSearchShortcut';
import type { KeywordEditing } from './keywordEditing';

/** The hint of the search field once its keyword is cleared. */
export const searchFieldHint = '書名或 ISBN';

interface SearchFieldProps {
  value: string;
  onChange: (keyword: string) => void;
  editing: KeywordEditing;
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
 * The search field of the results page (#195). A press, ⌘ K or typing starts the editing, and the
 * first two select the keyword; while it is edited, the field has 清除, and 取消 is next to it.
 * The Tab key only moves the focus to it, so that the tools that the editing hides stay in reach.
 * Enter, or ↵, sends it, but not while an input method still composes a word. Esc and 取消 go
 * back to the keyword that was sent.
 */
const SearchField = ({
  value,
  onChange,
  editing,
  look,
  hasKeyHints = false,
  placeholder = searchFieldHint,
  inputRef: input,
}: SearchFieldProps) => {
  const classNames = looks[look];
  const { isEditing } = editing;
  const isComposing = useRef(false);

  /**
   * The visitor is done. A phone or a tablet closes its keyboard, and so does a press on 取消.
   * After a key the focus stays in the field, after the keyword, for the next search.
   */
  const finish = (by: 'key' | 'pointer') => {
    const field = input.current;
    if (!field) return;
    if (by === 'pointer' || editing.dismissesKeyboard()) return field.blur();
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
  };

  const cancel = (by: 'key' | 'pointer') => {
    // The field shows the keyword that was sent before the cursor goes after it.
    flushSync(editing.cancel);
    finish(by);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (editing.submit()) finish('key');
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Safari ends the composition before the Enter that ends it, which then has the key code 229.
    const composes = isComposing.current || event.nativeEvent.isComposing || event.keyCode === 229;
    if (event.key === 'Enter' && composes) event.preventDefault();
    if (event.key === 'Escape' && !composes && isEditing) {
      event.preventDefault();
      cancel('key');
    }
  };

  return (
    <div
      className={`flex min-w-0 flex-1 items-center ${classNames.gap}`}
      onBlur={({ currentTarget, relatedTarget }) => {
        // A phone edits in a layer of its own, which only 取消 and a search close.
        if (look === 'toolbar' && isEditing && !currentTarget.contains(relatedTarget)) {
          editing.leave();
        }
      }}
    >
      <form
        role="search"
        onSubmit={handleSubmit}
        className={`flex min-w-0 flex-1 items-center outline-offset-2 outline-focus ${classNames.form} ${isEditing ? classNames.editing : classNames.idle}`}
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
          onKeyDown={handleKeyDown}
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
  );
};

export default SearchField;
