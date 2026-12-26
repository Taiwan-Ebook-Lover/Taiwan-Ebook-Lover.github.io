import { useSearch } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { BookStreet } from './LoadingArt';

interface LoadingMessageProps {
  title: string;
  children?: ReactNode;
}

/**
 * The results area while something in it is searched (docs/redesign-spec.md 2.4): Book Street above
 * the message, in a glass card from a tablet up. It stays until the request ends, without waiting
 * for the loop of the animation.
 */
const LoadingMessage = ({ title, children }: LoadingMessageProps) => (
  <div
    role="status"
    className="loading-card mx-auto mt-[18vh] w-full max-w-[490px] px-[16px] py-[15px] text-center text-[14px] leading-normal md:mt-[23vh] md:text-[16px] lg:mt-[16vh]"
  >
    <BookStreet className="mb-[10px]" />
    <h2 className="text-[20px] leading-[1.36] font-semibold text-loading-title md:my-[11px] md:text-[24px] md:leading-[1.45] md:font-bold">
      {title}
    </h2>
    {children && <p>{children}</p>}
  </div>
);

/** `loading`: the whole search runs, for the first time or again after all of it failed. */
export const KeywordLoading = ({ keyword }: { keyword: string }) => (
  <LoadingMessage title={`正在搜尋「${keyword}」`}>正在查詢各書店的電子書與價格。</LoadingMessage>
);

/** `retry-{id}`: only what the message names is searched again. */
export const RetryLoading = ({ target }: { target: string }) => (
  <LoadingMessage title="正在重新查詢">{target}</LoadingMessage>
);

/** While a route loads: a search, or a record from its address, which has no keyword yet. */
const SearchLoading = () => {
  const { q } = useSearch({ strict: false });
  return q ? <KeywordLoading keyword={q} /> : <LoadingMessage title="正在開啟搜尋結果" />;
};

export default SearchLoading;
