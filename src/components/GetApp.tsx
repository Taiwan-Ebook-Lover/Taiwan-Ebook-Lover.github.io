import type { ReactElement } from 'react';
import appStoreBadge from '@/assets/images/storeBadge/app-store-badge.svg';
import playStoreBadge from '@/assets/images/storeBadge/play-store-badge.svg';
import Dialog from '@/components/Dialog';
import { outbound, track } from '@/lib/analytics';

// The ratios keep the place of a badge until it loads, so that it does not push the other one.
const apps = [
  {
    name: 'App Store',
    event: 'click_app_store',
    badge: appStoreBadge,
    ratio: 'aspect-[119.7/40]',
    href: 'https://denkeni.medium.com/farewell-ebooktw-ios-dea6fd5e542b',
  },
  {
    name: 'Google Play Store',
    event: 'click_google_play',
    badge: playStoreBadge,
    ratio: 'aspect-[5435.8/1604]',
    href: 'https://play.google.com/store/apps/details?id=liou.rayyuan.ebooksearchtaiwan',
  },
] as const;

const Badges = ({ imageClassName }: { imageClassName: string }) =>
  apps.map(({ name, event, badge, ratio, href }) => (
    <a
      key={name}
      href={href}
      target="_blank"
      rel="noreferrer"
      onClick={() => track(event, outbound(href))}
    >
      <img src={badge} alt={name} className={`${ratio} ${imageClassName}`} />
    </a>
  ));

/** The dialog with both badges, opened by `trigger`, which must send `open_get_app`. */
export const GetAppDialog = ({ trigger }: { trigger: ReactElement }) => (
  <Dialog title="Get App" trigger={trigger}>
    <div className="mx-auto flex w-[15rem] flex-col items-center gap-[1.5rem] py-[24px]">
      <Badges imageClassName="w-full" />
    </div>
  </Dialog>
);

/** Both badges, as the home page shows them at every width. */
const GetApp = () => (
  <div className="flex h-[28px] gap-[8px] md:h-[40px] md:gap-[10px]">
    <Badges imageClassName="h-full" />
  </div>
);

export default GetApp;
