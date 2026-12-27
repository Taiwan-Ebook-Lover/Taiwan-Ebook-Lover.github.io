import { CloseIcon } from '@/components/icons';
import type { BookstoreSelection } from '@/lib/bookstoreSelection';
import { type Order, orderLabel } from '@/lib/searchParams';

interface AppliedTokensProps {
  bookstores: BookstoreSelection;
  order: Order | undefined;
  /** Searches all bookstores again. */
  onRemoveBookstores: () => void;
  /** Back to 綜合排序. */
  onRemoveOrder: () => void;
}

/**
 * What is applied on a tablet, below its header: one token for the bookstores and one for the order,
 * each of which a press takes away on its own.
 */
const AppliedTokens = ({
  bookstores,
  order,
  onRemoveBookstores,
  onRemoveOrder,
}: AppliedTokensProps) => {
  const tokens = [
    bookstores && { text: `已選 ${bookstores.length} 間書店`, remove: onRemoveBookstores },
    order && { text: orderLabel(order), remove: onRemoveOrder },
  ].filter((token) => !!token);

  return (
    tokens.length > 0 && (
      <div className="mt-[14px] flex flex-wrap gap-[8px]">
        {tokens.map(({ text, remove }) => (
          <button
            key={text}
            type="button"
            aria-label={`移除條件：${text}`}
            onClick={remove}
            className="applied-token flex cursor-pointer items-center gap-[7px] rounded-[25px] px-[12px] py-[5px] text-[14px] outline-offset-2 outline-focus focus-visible:outline-2"
          >
            {text}
            <CloseIcon className="size-[1.22em] shrink-0" />
          </button>
        ))}
      </div>
    )
  );
};

export default AppliedTokens;
