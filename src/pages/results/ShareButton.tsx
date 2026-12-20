import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
// One file per icon. The index of the package is one module, so the home page would load every
// icon that any page takes from it.
import { faFacebook } from '@fortawesome/free-brands-svg-icons/faFacebook';
import { faLine } from '@fortawesome/free-brands-svg-icons/faLine';
import { faLinkedin } from '@fortawesome/free-brands-svg-icons/faLinkedin';
import { faReddit } from '@fortawesome/free-brands-svg-icons/faReddit';
import { faTelegram } from '@fortawesome/free-brands-svg-icons/faTelegram';
import { faTwitter } from '@fortawesome/free-brands-svg-icons/faTwitter';
import { faLink } from '@fortawesome/free-solid-svg-icons/faLink';
import { faShare } from '@fortawesome/free-solid-svg-icons/faShare';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { MouseEvent, ReactNode } from 'react';
import {
  FacebookShareButton,
  LineShareButton,
  LinkedinShareButton,
  RedditShareButton,
  TelegramShareButton,
  XShareButton,
} from 'react-share';
import Dialog from '@/components/Dialog';
import { track } from '@/lib/analytics';
import { useToast } from '@/lib/toast';

const currentPage = () => ({ text: document.title, url: window.location.href });

const trackShare = (method: string) => track('share', { method, content_type: 'search_results' });

const SiteIcon = ({ icon, className }: { icon: IconDefinition; className: string }) => (
  <FontAwesomeIcon icon={icon} widthAuto className={`mr-[0.7rem] text-[2rem] ${className}`} />
);

const ShareOptions = () => {
  const showToast = useToast();
  const { text, url } = currentPage();

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      trackShare('copy_link');
      showToast('連結已複製！', 'success');
    } catch {
      showToast('複製失敗。');
    }
  };

  const site = {
    url,
    resetButtonStyle: false,
    className:
      'flex cursor-pointer items-center justify-center rounded-[0.5rem] border border-border p-[0.8rem] transition-colors duration-300 hover:bg-badge',
  };

  return (
    <div className="grid grid-cols-2 gap-[2rem] p-[24px] text-[1.2rem]">
      <FacebookShareButton {...site} beforeOnClick={() => trackShare('facebook')}>
        <SiteIcon icon={faFacebook} className="text-facebook" />
        Facebook
      </FacebookShareButton>
      <LineShareButton {...site} text={text} beforeOnClick={() => trackShare('line')}>
        <SiteIcon icon={faLine} className="text-line" />
        Line
      </LineShareButton>
      <LinkedinShareButton {...site} beforeOnClick={() => trackShare('linkedin')}>
        <SiteIcon icon={faLinkedin} className="text-linkedin" />
        Linkedin
      </LinkedinShareButton>
      <RedditShareButton {...site} shareTitle={text} beforeOnClick={() => trackShare('reddit')}>
        <SiteIcon icon={faReddit} className="text-reddit" />
        Reddit
      </RedditShareButton>
      <TelegramShareButton {...site} text={text} beforeOnClick={() => trackShare('telegram')}>
        <SiteIcon icon={faTelegram} className="text-telegram" />
        Telegram
      </TelegramShareButton>
      <XShareButton {...site} text={text} beforeOnClick={() => trackShare('x')}>
        <SiteIcon icon={faTwitter} className="text-twitter" />
        Twitter
      </XShareButton>
      <button
        type="button"
        onClick={copyLink}
        className="col-span-2 flex cursor-pointer items-center justify-center rounded-[0.5rem] bg-primary p-[0.8rem] text-on-primary transition-opacity duration-300 hover:opacity-80"
      >
        <FontAwesomeIcon icon={faLink} widthAuto className="mr-[0.5rem]" />
        複製連結
      </button>
    </div>
  );
};

const phaseOneLook =
  'flex h-[32px] cursor-pointer items-center rounded-full bg-primary px-[17px] text-on-primary shadow-button-primary transition-colors hover:bg-primary-hover';

interface ShareButtonProps {
  /** The look of the button. Without it, the button of phase one. */
  className?: string;
  /** The content of the button, which must name it 分享. */
  children?: ReactNode;
}

/** Shares the current page with the system, or with a dialog where the browser cannot do that. */
const ShareButton = ({ className = phaseOneLook, children }: ShareButtonProps) => {
  const shareWithSystem = (event: MouseEvent) => {
    if (!navigator.share) return;
    event.preventDefault();
    // It also rejects when the visitor cancels, which needs no message.
    navigator
      .share(currentPage())
      .then(() => trackShare('system'))
      .catch(() => {});
  };

  return (
    <Dialog
      title="分享"
      trigger={
        <button type="button" onClick={shareWithSystem} className={className}>
          {children ?? (
            <>
              分享
              <FontAwesomeIcon icon={faShare} widthAuto className="ml-[0.5rem]" />
            </>
          )}
        </button>
      }
    >
      <ShareOptions />
    </Dialog>
  );
};

export default ShareButton;
