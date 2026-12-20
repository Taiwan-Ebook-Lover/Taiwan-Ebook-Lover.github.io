import { Search } from 'lucide-react';
import type { FormEvent } from 'react';
import { keywordHint } from '@/components/KeywordForm';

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
      className="glass-field flex h-[55px] w-full items-center rounded-full p-[5px] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus md:h-[68px] md:max-w-[659px] md:p-[7px]"
    >
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={keywordHint}
        aria-label={keywordHint}
        enterKeyHint="search"
        className="h-full min-w-0 flex-1 bg-transparent pl-[12px] text-[16px] font-medium outline-none placeholder:text-field-text md:pl-[22px] md:text-[20px]"
      />
      {/* The field is light in both themes, so the focus outline takes the color of its text. */}
      <button
        type="submit"
        aria-label="搜尋"
        className="search-button flex aspect-square h-full shrink-0 cursor-pointer items-center justify-center rounded-full outline-offset-2 outline-field-text focus-visible:outline-2"
      >
        <Search aria-hidden className="size-[20px] md:size-[24px]" strokeWidth={2.25} />
      </button>
    </form>
  );
};

export default HomeSearch;
