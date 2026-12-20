import type { FormEvent, Ref } from 'react';
import { SearchIcon } from '@/components/icons';

/** The hint of every search field (docs/redesign-spec.md 1.1). */
export const keywordHint = '輸入書名、關鍵字或 ISBN';

interface KeywordFormProps {
  value: string;
  onChange: (keyword: string) => void;
  onSearch: () => void;
  /**
   * `toolbar` is the field in the toolbar of the wide results page (#192) and of a tablet, and
   * `phone` the one in the bar at the bottom of a phone (#193), until #195 gives them the editing
   * of the prototype.
   */
  look: 'toolbar' | 'phone';
  inputRef?: Ref<HTMLInputElement>;
}

const looks = {
  toolbar: {
    form: 'glass-search-field h-[44px] gap-[9px] rounded-[30px] pr-[14px] pl-[4px]',
    icon: 'size-[1.22em]',
    input: 'text-[16px] placeholder:text-text-muted',
  },
  phone: {
    form: 'phone-field h-[52px] gap-[3px] rounded-full pr-[17px] pl-[10px]',
    icon: 'size-[21px]',
    input: 'text-[17px] text-phone-field-text placeholder:text-phone-field-text',
  },
};

const KeywordForm = ({ value, onChange, onSearch, look, inputRef }: KeywordFormProps) => {
  const classNames = looks[look];

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSearch();
  };

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className={`flex w-full items-center outline-offset-2 outline-focus has-[input:focus-visible]:outline-2 ${classNames.form}`}
    >
      <button
        type="submit"
        aria-label="搜尋"
        className="flex size-[34px] shrink-0 cursor-pointer items-center justify-center rounded-full outline-focus hover:bg-glass-hover focus-visible:outline-2"
      >
        <SearchIcon className={classNames.icon} />
      </button>
      <input
        ref={inputRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={keywordHint}
        aria-label={keywordHint}
        className={`min-w-0 flex-1 bg-transparent outline-none ${classNames.input}`}
      />
    </form>
  );
};

export default KeywordForm;
