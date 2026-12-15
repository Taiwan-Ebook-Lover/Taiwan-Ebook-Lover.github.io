import { faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Dialog } from 'radix-ui';
import appStoreBadge from '@/assets/images/storeBadge/app-store-badge.svg';
import playStoreBadge from '@/assets/images/storeBadge/play-store-badge.svg';

const apps = [
  {
    name: 'App Store',
    badge: appStoreBadge,
    href: 'https://denkeni.medium.com/farewell-ebooktw-ios-dea6fd5e542b',
  },
  {
    name: 'Google Play Store',
    badge: playStoreBadge,
    href: 'https://play.google.com/store/apps/details?id=liou.rayyuan.ebooksearchtaiwan',
  },
];

const Badges = ({ imageClassName }: { imageClassName: string }) =>
  apps.map(({ name, badge, href }) => (
    <a key={name} href={href} target="_blank" rel="noreferrer">
      <img src={badge} alt={name} className={imageClassName} />
    </a>
  ));

const GetApp = ({ triggerClassName = 'text-text-muted' }: { triggerClassName?: string }) => (
  <>
    <div className="hidden h-[2.5rem] w-[16.5rem] gap-[0.5rem] md:flex">
      <Badges imageClassName="h-[2.5rem]" />
    </div>
    <div className="h-[2.5rem] md:hidden">
      <Dialog.Root>
        <Dialog.Trigger
          className={`h-[32px] cursor-pointer rounded-sm px-[16px] ${triggerClassName}`}
        >
          Get App
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-overlay" />
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed top-[calc(50%-12px)] left-1/2 z-40 w-[520px] max-w-[calc(100vw-16px)] -translate-1/2 rounded-sm bg-surface shadow-popup outline-none"
          >
            <Dialog.Title className="border-b border-border-subtle px-[24px] py-[16px] text-[16px] leading-[22px] font-medium text-heading">
              Get App
            </Dialog.Title>
            <div className="mx-auto flex w-[15rem] flex-col items-center gap-[1.5rem] py-[24px]">
              <Badges imageClassName="w-full" />
            </div>
            <Dialog.Close
              aria-label="關閉"
              className="absolute top-0 right-0 size-[56px] cursor-pointer text-[16px] text-text-muted hover:text-heading"
            >
              <FontAwesomeIcon icon={faXmark} />
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  </>
);

export default GetApp;
