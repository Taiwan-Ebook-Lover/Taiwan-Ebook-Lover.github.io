import { Dialog } from 'radix-ui';
import { useBookstores } from '@/api/bookstores';
import { popupPrimaryActionClassName } from '@/components/glass';
import { AlertIcon, StoreIcon } from '@/components/icons';

/**
 * The content of a `GlassDialogPanel` that needs the list of bookstores while there is none
 * (docs/redesign-spec.md 3.2): the list is on its way, or it cannot be read. It is the description
 * of the dialog too, which leaves out its own. An unknown list is never shown as 0 bookstores.
 */
const BookstoreListMessage = () => {
  const { isError, refetch } = useBookstores();
  const Icon = isError ? AlertIcon : StoreIcon;

  return (
    <div className="flex flex-col items-center py-[18px] text-center md:py-[26px]">
      <Icon className="size-[46px]" />
      <div role="status" className="mt-[10px]">
        <Dialog.Description className="text-[17px] leading-[1.4] font-semibold md:text-[19px]">
          {isError ? '暫時無法取得書店列表' : '正在取得書店列表'}
        </Dialog.Description>
      </div>
      <p className="mt-[4px] text-[14px] text-popup-text-muted md:text-[15px]">
        {isError ? '請稍後重試。' : '請稍候。'}
      </p>
      {isError && (
        <button
          type="button"
          onClick={() => void refetch()}
          className={`mt-[18px] ${popupPrimaryActionClassName}`}
        >
          重試
        </button>
      )}
    </div>
  );
};

export default BookstoreListMessage;
