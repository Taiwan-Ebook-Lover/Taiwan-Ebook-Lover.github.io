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

interface GetAppProps {
  triggerClassName?: string;
  /** Shows both badges at every width, as the home page does, instead of a Get App button. */
  alwaysBadges?: boolean;
}

const GetApp = ({ triggerClassName = 'text-text-muted', alwaysBadges = false }: GetAppProps) =>
  alwaysBadges ? (
    <div className="flex h-[28px] gap-[8px] md:h-[40px] md:gap-[10px]">
      <Badges imageClassName="h-full" />
    </div>
  ) : (
    <>
      <div className="hidden h-[2.5rem] w-[16.5rem] gap-[0.5rem] md:flex">
        <Badges imageClassName="h-[2.5rem]" />
      </div>
      <div className="h-[2.5rem] md:hidden">
        <GetAppDialog
          trigger={
            <button
              type="button"
              onClick={() => track('open_get_app', {})}
              className={`h-[32px] cursor-pointer rounded-sm px-[16px] ${triggerClassName}`}
            >
              Get App
            </button>
          }
        />
      </div>
    </>
  );

export default GetApp;
