import { faCircleCheck } from '@fortawesome/free-solid-svg-icons/faCircleCheck';
import { faCircleXmark } from '@fortawesome/free-solid-svg-icons/faCircleXmark';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useBookstores } from '@/api/bookstores';
import Popover from '@/components/Popover';
import { outbound, track } from '@/lib/analytics';
import { bookstoreLogo } from '@/lib/bookstoreLogo';

const StatusIcon = ({ isOnline }: { isOnline: boolean }) => (
  <FontAwesomeIcon
    icon={isOnline ? faCircleCheck : faCircleXmark}
    widthAuto
    className={isOnline ? 'text-success' : 'text-error'}
  />
);

const BookstoreSupport = () => {
  const { data: bookstores } = useBookstores();

  return (
    <p className="font-light text-text-muted">
      看看支援
      <Popover
        label="支援的書店"
        onOpenChange={(isOpen) => {
          if (isOpen) track('view_supported_bookstores', {});
        }}
        trigger={
          <button type="button" className="ml-[0.2rem] cursor-pointer text-primary-hover">
            {`哪${bookstores ? ` ${bookstores.length} ` : '幾'}間台灣線上電子書店`}
          </button>
        }
      >
        <div className="grid grid-cols-2 gap-[2rem] py-[0.3rem] font-light text-text-muted">
          {bookstores?.map(({ id, displayName, website, isOnline }) => (
            <div key={id} className="flex items-center">
              <img
                src={bookstoreLogo(id)}
                alt=""
                className="size-[2.5rem] shrink-0 rounded-full border border-border-subtle bg-logo-backdrop"
              />
              <a
                href={website}
                onClick={() =>
                  track('click_bookstore_website', {
                    bookstore_id: id,
                    bookstore_name: displayName,
                    ...outbound(website),
                  })
                }
                target="_blank"
                rel="noreferrer"
                className="mx-[0.5rem] wrap-anywhere hover:text-primary-hover"
              >
                {displayName}
              </a>
              <StatusIcon isOnline={isOnline} />
            </div>
          ))}
          <div className="col-span-2 flex items-center border-t border-border-subtle pt-[1rem]">
            <StatusIcon isOnline />
            <span className="mr-[1rem]">：服務中</span>
            <StatusIcon isOnline={false} />
            <span>：暫停服務</span>
          </div>
        </div>
      </Popover>
    </p>
  );
};

export default BookstoreSupport;
