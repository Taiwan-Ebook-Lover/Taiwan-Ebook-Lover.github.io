import { faGithub } from '@fortawesome/free-brands-svg-icons/faGithub';
import { faXTwitter } from '@fortawesome/free-brands-svg-icons/faXTwitter';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { outbound, track } from '@/lib/analytics';

const links = [
  {
    label: '在 X 追蹤我們',
    icon: faXTwitter,
    href: 'https://twitter.com/TaiwanEBook',
    event: 'click_x',
  },
  {
    label: 'GitHub 專案',
    icon: faGithub,
    href: 'https://github.com/Taiwan-Ebook-Lover/Taiwan-Ebook-Lover.github.io',
    event: 'click_github',
  },
] as const;

/** X and GitHub in one capsule at the bottom of the home page, with a line between them. */
const SocialLinks = () => (
  <nav
    aria-label="社群連結"
    className="glass-button flex items-center rounded-full p-[4px] text-[15px] font-semibold md:text-[16px]"
  >
    {links.map(({ label, icon, href, event }, index) => (
      <a
        key={href}
        href={href}
        onClick={() => track(event, outbound(href))}
        target="_blank"
        rel="noreferrer"
        className={`flex h-[37px] items-center gap-[8px] rounded-full px-[12px] whitespace-nowrap max-[22rem]:px-[8px] outline-offset-0 outline-focus hover:bg-glass-hover focus-visible:outline-2 md:h-[41px] md:px-[18px] ${index > 0 ? 'relative before:absolute before:inset-y-[10px] before:left-0 before:w-px before:bg-current before:opacity-40' : ''}`}
      >
        <FontAwesomeIcon icon={icon} className="text-[18px] md:text-[20px]" />
        {label}
      </a>
    ))}
  </nav>
);

export default SocialLinks;
