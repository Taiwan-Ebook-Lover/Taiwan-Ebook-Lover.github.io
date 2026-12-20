import { faSearch } from '@fortawesome/free-solid-svg-icons/faSearch';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { FormEvent } from 'react';

/** The hint of every search field (docs/redesign-spec.md 1.1). */
export const keywordHint = '輸入書名、關鍵字或 ISBN';

interface KeywordFormProps {
  value: string;
  onChange: (keyword: string) => void;
  onSearch: () => void;
}

const KeywordForm = ({ value, onChange, onSearch }: KeywordFormProps) => {
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSearch();
  };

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
