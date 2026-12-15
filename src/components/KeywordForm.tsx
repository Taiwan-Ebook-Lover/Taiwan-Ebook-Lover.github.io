import { faSearch } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { type FormEvent, useState } from 'react';

const hint = '搜尋您想比價的電子書名關鍵字或 ISBN';

interface KeywordFormProps {
  /** The text to start with. The input takes over a new value when it changes. */
  initialKeyword?: string;
  /** Called with a keyword that is never empty. */
  onSearch: (keyword: string) => void;
}

const KeywordForm = ({ initialKeyword = '', onSearch }: KeywordFormProps) => {
  const [keyword, setKeyword] = useState(initialKeyword);
  const [lastInitialKeyword, setLastInitialKeyword] = useState(initialKeyword);

  if (initialKeyword !== lastInitialKeyword) {
    setLastInitialKeyword(initialKeyword);
    setKeyword(initialKeyword);
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (keyword) onSearch(keyword);
  };

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className="flex w-full max-w-[50rem] items-center rounded-sm border border-border bg-surface px-[1.2rem] py-[6.5px] text-lg shadow-input outline-primary/20 transition-colors focus-within:border-primary-hover focus-within:outline-2 hover:border-primary-hover"
    >
      <input
        value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
        placeholder={hint}
        aria-label={hint}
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
