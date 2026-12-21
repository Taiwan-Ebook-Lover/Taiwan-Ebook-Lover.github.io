import { type ErrorComponentProps, Link } from '@tanstack/react-router';
import { Tabs } from 'radix-ui';
import type { ReactNode } from 'react';
import { AlertIcon, LinkIcon, SearchIcon, StoreIcon, WarningIcon } from '@/components/icons';
import { SearchRecordNotFoundError } from '@/api/searches';
import type { BookstoreEntry } from './bookstoreEntries';
import { allBookstores, useResultsView } from './resultsView';

const actionClassName =
  'message-action mx-auto mt-[24px] flex w-fit cursor-pointer items-center rounded-[28px] px-[17px] py-[10px] text-[15px] font-bold outline-offset-2 outline-focus hover:opacity-85 focus-visible:outline-2';

interface ResultsMessageProps {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}

/**
 * Takes the place of the books when there are none to show (docs/redesign-spec.md 1.2): an icon,
 * what happened, and what the visitor can do next. It is the card of a running search: glass on the
 * dark tablet and wide layouts, as in the prototype.
 */
const ResultsMessage = ({ icon, title, children, action }: ResultsMessageProps) => (
  <div className="loading-card mx-auto mt-[23vh] w-full max-w-[490px] px-[16px] text-center text-[14px] leading-[1.5] md:py-[42px] md:text-[16px] lg:mt-[16vh]">
    <div aria-hidden="true" className="flex justify-center text-message-icon">
      {icon}
    </div>
    <h2 className="mt-[7px] mb-[3px] text-[20px] leading-[1.4] font-bold text-loading-title md:mt-[15px] md:mb-[11px] md:text-[24px] md:leading-[1.45]">
      {title}
    </h2>
    <p>{children}</p>
    {action}
  </div>
);

const iconClassName = 'size-[46px]';

/** `empty`: every bookstore answered, and none has a book. */
export const NoResults = ({ onEdit }: { onEdit: () => void }) => (
  <ResultsMessage
    icon={<SearchIcon className={iconClassName} />}
    title="查無搜尋結果"
    action={
      <button type="button" onClick={onEdit} className={actionClassName}>
        修改搜尋條件
      </button>
    }
  >
    試著縮短關鍵字，或改用 ISBN 搜尋。
  </ResultsMessage>
);

/** `none`: the chosen bookstore answered without books. 查看全部結果 goes back to the whole search. */
export const NoBooksInBookstore = ({ name, total }: { name: string; total: number }) => {
  const { selectView } = useResultsView();
  return (
    <ResultsMessage
      icon={<StoreIcon className={iconClassName} />}
      title={`${name} 查無結果`}
      action={
        <button type="button" onClick={() => selectView(allBookstores)} className={actionClassName}>
          查看全部結果
        </button>
      }
    >
      其他書店共有 {total} 筆搜尋結果。
    </ResultsMessage>
  );
};

/**
 * `unavailable` and `fail-{id}`: the chosen bookstore failed. Retrying it is #199, which adds the
 * action of the prototype here.
 */
export const BookstoreFailed = ({ name }: { name: string }) => (
  <ResultsMessage
    icon={<WarningIcon className="size-[41px]" />}
    title={`${name} 查詢失敗`}
  >
    無法取得這間書店的資料，請稍後重試。
  </ResultsMessage>
);

/** `error`: every bookstore failed, or the search could not run. Retrying it is #199. */
export const SearchFailed = () => (
  <ResultsMessage icon={<AlertIcon className={iconClassName} />} title="搜尋失敗">
    暫時無法取得搜尋結果，請稍後再試。
  </ResultsMessage>
);

/**
 * `expired`: a shared link whose search record is gone. Nothing is known about its results, so it
 * never says that the search found nothing.
 */
export const RecordNotFound = () => (
  <ResultsMessage
    icon={<LinkIcon className={iconClassName} />}
    title="找不到這筆搜尋紀錄"
    action={
      <Link to="/" className={actionClassName}>
        回首頁搜尋
      </Link>
    }
  >
    分享連結可能已失效，請重新搜尋。
  </ResultsMessage>
);

/**
 * A search without a record: `expired` for a shared link whose record is gone, and `error` for a
 * search that could not run. Its bookstores cannot be chosen, so it is the panel of 全部書店.
 */
export const FailedSearch = ({ error }: ErrorComponentProps) => (
  <Tabs.Content value={allBookstores}>
    {error instanceof SearchRecordNotFoundError ? <RecordNotFound /> : <SearchFailed />}
  </Tabs.Content>
);

/**
 * The notice of `partial` above the books (docs/redesign-spec.md 1.2): some bookstores failed, and
 * the books of the others stay. Retrying them is #199.
 */
export const PartialFailureNotice = ({ entries }: { entries: BookstoreEntry[] }) => {
  const failed = entries.filter(({ status }) => status.type === 'failed').length;
  return (
    <p className="results-notice flex items-center gap-[6px] rounded-[14px] p-[10px] text-[13px] leading-[1.4] md:gap-[10px] md:px-[16px] md:text-[15px]">
      <AlertIcon className="size-[1.22em] shrink-0 max-md:hidden" />
      {failed} 間書店查詢失敗，僅顯示已取得的結果。
    </p>
  );
};

export default ResultsMessage;
