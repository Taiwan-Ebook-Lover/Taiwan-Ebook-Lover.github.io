import { useState } from 'react';
import { useBookstores } from '@/api/bookstores';
import BookstoreLogo from '@/components/BookstoreLogo';
import { glassButtonClassName, popupPrimaryActionClassName } from '@/components/glass';
import BookstoreListMessage from '@/components/BookstoreListMessage';
import GlassDialog, { GlassDialogClose } from '@/components/GlassDialog';
import { ChevronRightIcon, ExternalIcon, StoreIcon } from '@/components/icons';
import { outbound, track } from '@/lib/analytics';
import { withReferral } from '@/lib/referral';

/**
 * 查看支援書店: a dialog that lists the bookstores of the site, each a link to its website. It is
 * only a directory, so it leaves the search settings as they are.
 */
const BookstoreSupport = () => {
  const { data: bookstores } = useBookstores();
  const [isOpen, setIsOpen] = useState(false);

  const changeOpen = (next: boolean) => {
    if (next) track('view_supported_bookstores', {});
    setIsOpen(next);
  };

  return (
    <GlassDialog
      trigger={
        <button
          type="button"
          className={`${glassButtonClassName} h-[44px] gap-[10px] px-[20px] text-[15px] md:text-[16px]`}
        >
          <StoreIcon className="size-[1.22em] shrink-0" />
          查看支援書店
          <ChevronRightIcon className="-ml-[5px] size-[16px] shrink-0" />
        </button>
      }
      isOpen={isOpen}
      onOpenChange={changeOpen}
      Icon={StoreIcon}
      title="支援書店"
      description={bookstores && `共 ${bookstores.length} 間書店，點選即可前往`}
      width="wide"
      primaryAction={
        bookstores && (
          <GlassDialogClose className={popupPrimaryActionClassName}>完成</GlassDialogClose>
        )
      }
    >
      {bookstores ? (
        <ul className="grid gap-[5px] md:grid-cols-2 md:gap-[9px]">
          {bookstores.map(({ id, displayName, website }) => (
            <li key={id} className="grid">
              <a
                href={withReferral(website, 'supported_bookstores')}
                target="_blank"
                rel="noreferrer"
                onClick={() =>
                  track('click_bookstore_website', {
                    bookstore_id: id,
                    bookstore_name: displayName,
                    ...outbound(website),
                  })
                }
                className="popup-row text-[15px] md:text-[16px]"
              >
                <BookstoreLogo
                  id={id}
                  className="size-[26px] shrink-0 rounded-[7px] md:size-[30px]"
                />
                <span className="min-w-0 wrap-anywhere">{displayName}</span>
                <ExternalIcon className="ml-auto size-[1.22em] shrink-0 text-popup-link-icon" />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <BookstoreListMessage />
      )}
    </GlassDialog>
  );
};

export default BookstoreSupport;
