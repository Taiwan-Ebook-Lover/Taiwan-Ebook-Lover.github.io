import { type ComponentType, type FocusEvent, type SVGProps, useState } from 'react';
import {
  FacebookShareButton,
  LineShareButton,
  LinkedinShareButton,
  RedditShareButton,
  TelegramShareButton,
  XShareButton,
} from 'react-share';
import { popupPrimaryActionClassName } from '@/components/glass';
import { type DialogLook, GlassDialogPanel } from '@/components/GlassDialog';
import { AlertIcon, CheckIcon, LinkIcon, ShareIcon, XLogo } from '@/components/icons';
import { track } from '@/lib/analytics';
import type { Order } from '@/lib/searchParams';
import { useCurrentOrder } from './currentSearch';
import { FacebookIcon, LineIcon, LinkedInIcon, RedditIcon, TelegramIcon } from './shareIcons';

const trackShare = (method: string) => track('share', { method, content_type: 'search_results' });

interface SiteProps {
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  colorClassName: string;
  name: string;
}

const Site = ({ Icon, colorClassName, name }: SiteProps) => (
  <>
    <span
      className={`mb-[8px] flex size-[46px] items-center justify-center rounded-full text-[20px] text-on-share ${colorClassName}`}
    >
      <Icon className="size-[1.22em]" />
    </span>
    {name}
  </>
);

/** Opens the site with the link in a small window. */
const ShareSites = ({ text, url }: { text: string; url: string }) => {
  const site = (method: string, name: string) => ({
    url,
    // Without it, the package names the button in English.
    'aria-label': name,
    resetButtonStyle: false,
    beforeOnClick: () => trackShare(method),
    className:
      'mx-auto flex cursor-pointer flex-col items-center rounded-[8px] text-[13px] leading-[18px] outline-offset-2 outline-focus hover:opacity-80 focus-visible:outline-2',
  });

  return (
    <div className="grid grid-cols-3 gap-y-[18px] px-[12px] py-[25px] md:grid-cols-6">
      <FacebookShareButton {...site('facebook', 'Facebook')}>
        <Site Icon={FacebookIcon} colorClassName="bg-share-facebook" name="Facebook" />
      </FacebookShareButton>
      <LineShareButton {...site('line', 'LINE')} text={text}>
        <Site Icon={LineIcon} colorClassName="bg-share-line" name="LINE" />
      </LineShareButton>
      <LinkedinShareButton {...site('linkedin', 'LinkedIn')}>
        <Site Icon={LinkedInIcon} colorClassName="bg-share-linkedin" name="LinkedIn" />
      </LinkedinShareButton>
      <RedditShareButton {...site('reddit', 'Reddit')} shareTitle={text}>
        <Site Icon={RedditIcon} colorClassName="bg-share-reddit" name="Reddit" />
      </RedditShareButton>
      <TelegramShareButton {...site('telegram', 'Telegram')} text={text}>
        <Site Icon={TelegramIcon} colorClassName="bg-share-telegram" name="Telegram" />
      </TelegramShareButton>
      <XShareButton {...site('x', 'X')} text={text}>
        <Site Icon={XLogo} colorClassName="bg-share-x" name="X" />
      </XShareButton>
    </div>
  );
};

/**
 * The address of the search record on the page, with only its order (ADR 0014): the address bar can
 * also have what another site added to a link, such as `fbclid`.
 */
const shareLink = (order: Order | undefined) => {
  const link = new URL(window.location.pathname, window.location.origin);
  if (order) link.searchParams.set('order', order);
  return link.href;
};

type CopyState = 'idle' | 'copying' | 'copied' | 'denied';

const selectText = ({ currentTarget }: FocusEvent) =>
  window.getSelection()?.selectAllChildren(currentTarget);

interface SharePanelProps {
  look: DialogLook;
  onCloseAutoFocus: (event: Event) => void;
  /** The search that is shared, below the title. */
  description: string;
}

/**
 * 分享搜尋結果 (docs/redesign-spec.md 2.3): six sites, and the link with 複製連結. The link is the
 * address of the record of the search, also after some of its bookstores were
 * searched again (#199). A copied link only turns the icon of the button into a check; when the
 * browser refuses, the link stays to be copied by hand, and the button tries again. Render it only
 * while it is open, so that it starts from `idle`.
 */
const SharePanel = ({ look, onCloseAutoFocus, description }: SharePanelProps) => {
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const url = shareLink(useCurrentOrder());

  const copyLink = async () => {
    if (copyState === 'copying') return;
    setCopyState('copying');
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      setCopyState('denied');
      return;
    }
    setCopyState('copied');
    trackShare('copy_link');
  };

  const CopyIcon = copyState === 'copied' ? CheckIcon : LinkIcon;

  return (
    <GlassDialogPanel
      look={look}
      onCloseAutoFocus={onCloseAutoFocus}
      Icon={ShareIcon}
      title="分享搜尋結果"
      description={description}
      width="medium"
      contentClassName=""
      primaryAction={
        <button
          type="button"
          onClick={() => void copyLink()}
          className={`${popupPrimaryActionClassName} gap-[6px] md:gap-[10px]`}
        >
          <CopyIcon className="h-[1.22em] w-[14px] shrink-0 md:ml-[4px] md:w-[16px]" />
          複製連結
        </button>
      }
    >
      <ShareSites text={document.title} url={url} />
      {/* The keyboard gets here too, and then the whole link is selected, to be copied by hand. */}
      <div
        role="textbox"
        aria-readonly="true"
        aria-label="分享連結"
        tabIndex={0}
        onFocus={selectText}
        className="mx-[20px] mb-[22px] rounded-[10px] border border-share-link-edge bg-share-link p-[12px] text-[14px] leading-[20px] break-all outline-offset-2 outline-focus select-all focus-visible:outline-2"
      >
        {url}
      </div>
      <p role="status" className="sr-only">
        {copyState === 'copied' && '連結已複製'}
      </p>
      <p
        role="alert"
        className="mx-[20px] mb-[20px] flex items-center gap-[9px] text-[15px] text-share-note empty:hidden"
      >
        {copyState === 'denied' && (
          <>
            <AlertIcon className="size-[1.22em] shrink-0" />
            複製失敗，請手動複製上方連結
          </>
        )}
      </p>
    </GlassDialogPanel>
  );
};

export default SharePanel;
