import appStoreBadge from '@/assets/images/storeBadge/app-store-badge.svg';
import playStoreBadge from '@/assets/images/storeBadge/play-store-badge.svg';
import Dialog from '@/components/Dialog';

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
      <Dialog
        title="Get App"
        trigger={
          <button
            type="button"
            className={`h-[32px] cursor-pointer rounded-sm px-[16px] ${triggerClassName}`}
          >
            Get App
          </button>
        }
      >
        <div className="mx-auto flex w-[15rem] flex-col items-center gap-[1.5rem] py-[24px]">
          <Badges imageClassName="w-full" />
        </div>
      </Dialog>
    </div>
  </>
);

export default GetApp;
