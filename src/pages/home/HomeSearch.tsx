import type { FormEvent } from 'react';
import { SearchIcon } from '@/components/icons';

/** The hint of the search field of the home page (docs/redesign-spec.md 1.1). */
const keywordHint = '輸入書名、關鍵字或 ISBN';

interface HomeSearchProps {
  value: string;
  onChange: (keyword: string) => void;
  onSearch: () => void;
}

/** The glass search field of the home page, with a round search button at its end. */
const HomeSearch = ({ value, onChange, onSearch }: HomeSearchProps) => {
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSearch();
  };

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className="glass-field flex h-[56px] w-full items-center rounded-full p-[5px] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus md:h-[70px] md:max-w-[min(660px,86vw)] md:p-[7px]"
    >
      {/* No width of its own: the bold text of a value would widen the page at 320px. */}
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={keywordHint}
        aria-label={keywordHint}
        enterKeyHint="search"
        className="h-full w-0 min-w-0 flex-1 bg-transparent pl-[11px] text-[16px] font-semibold text-field-value outline-none placeholder:font-medium placeholder:text-field-text md:pl-[21px] md:text-[20px]"
      />
      {/* The field is light in both themes, so the focus outline takes the color of its text. */}
      <button
        type="submit"
        aria-label="搜尋"
        className="search-button flex aspect-square h-full shrink-0 cursor-pointer items-center justify-center rounded-full outline-offset-2 outline-field-text focus-visible:outline-2"
      >
        <SearchIcon className="size-[22px] md:size-[27px]" />
      </button>
    </form>
  );
};

export default HomeSearch;
