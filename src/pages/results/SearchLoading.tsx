import { useSearch } from '@tanstack/react-router';
import { BookStreet } from './LoadingArt';

/**
 * The results area while a search runs (`loading` in docs/redesign-spec.md 2.4): Book Street above
 * the message, in a glass card from a tablet up. It stays until the request ends, without waiting
 * for the loop of the animation. A record that is opened from its address has no keyword yet.
 */
const SearchLoading = () => {
  const { q } = useSearch({ strict: false });

  return (
    <div
      role="status"
      className="loading-card mx-auto mt-[18vh] w-full max-w-[490px] px-[16px] py-[15px] text-center text-[14px] leading-normal md:mt-[23vh] md:text-[16px] lg:mt-[16vh]"
    >
      <BookStreet className="mb-[10px]" />
      <h2 className="text-[20px] leading-[1.36] font-semibold text-loading-title md:my-[11px] md:text-[24px] md:leading-[1.45] md:font-bold">
        {q ? `正在搜尋「${q}」` : '正在開啟搜尋結果'}
      </h2>
      {q && <p>正在查詢各書店的電子書與價格。</p>}
    </div>
  );
};

export default SearchLoading;
