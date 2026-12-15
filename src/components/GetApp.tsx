import appStoreBadge from '@/assets/images/storeBadge/app-store-badge.svg';
import playStoreBadge from '@/assets/images/storeBadge/play-store-badge.svg';
import Dialog from '@/components/Dialog';

// The ratios keep the place of a badge until it loads, so that it does not push the other one.
const apps = [
  {
    name: 'App Store',
    badge: appStoreBadge,
    ratio: 'aspect-[119.7/40]',
    href: 'https://denkeni.medium.com/farewell-ebooktw-ios-dea6fd5e542b',
  },
  {
    name: 'Google Play Store',
    badge: playStoreBadge,
    ratio: 'aspect-[5435.8/1604]',
    href: 'https://play.google.com/store/apps/details?id=liou.rayyuan.ebooksearchtaiwan',
  },
];

const Badges = ({ imageClassName }: { imageClassName: string }) =>
  apps.map(({ name, badge, ratio, href }) => (
    <a key={name} href={href} target="_blank" rel="noreferrer">
      <img src={badge} alt={name} className={`${ratio} ${imageClassName}`} />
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
