import { faSearch } from '@fortawesome/free-solid-svg-icons/faSearch';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { FormEvent } from 'react';
import { SearchIcon } from '@/components/icons';

/** The hint of every search field (docs/redesign-spec.md 1.1). */
export const keywordHint = '輸入書名、關鍵字或 ISBN';

interface KeywordFormProps {
  value: string;
  onChange: (keyword: string) => void;
  onSearch: () => void;
  /**
   * `glass` is the field in the toolbar of the wide results page (#192), until #195 gives it the
   * editing of the prototype. `box` is the look of phase one.
   */
  look?: 'box' | 'glass';
}

const KeywordForm = ({ value, onChange, onSearch, look = 'box' }: KeywordFormProps) => {
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSearch();
  };

  if (look === 'glass') {
    return (
      <form
        role="search"
        onSubmit={handleSubmit}
        className="glass-search-field flex h-[44px] w-full items-center gap-[9px] rounded-[30px] pr-[14px] pl-[4px] outline-offset-2 outline-focus has-[input:focus-visible]:outline-2"
      >
        <button
          type="submit"
          aria-label="搜尋"
          className="flex size-[34px] shrink-0 cursor-pointer items-center justify-center rounded-full outline-focus hover:bg-glass-hover focus-visible:outline-2"
        >
          <SearchIcon className="size-[1.22em]" />
        </button>
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={keywordHint}
          aria-label={keywordHint}
          className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-text-muted"
        />
      </form>
    );
  }

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className="flex w-full max-w-[50rem] items-center rounded-sm border border-border bg-surface px-[1.2rem] py-[6.5px] text-lg shadow-input outline-primary/20 transition-colors focus-within:border-primary-hover focus-within:outline-2 hover:border-primary-hover"
    >
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={keywordHint}
        aria-label={keywordHint}
        className="min-w-0 flex-1 outline-none placeholder:text-placeholder"
      />
      <button
        type="submit"
        aria-label="搜尋"
        className="ml-[1rem] flex size-[24px] cursor-pointer items-center justify-center text-base text-primary hover:text-primary-hover"
      >
        <FontAwesomeIcon icon={faSearch} />
      </button>
    </form>
  );
};

export default KeywordForm;
