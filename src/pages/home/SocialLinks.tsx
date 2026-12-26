import { faGithub } from '@fortawesome/free-brands-svg-icons/faGithub';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { XLogo } from '@/components/icons';
import { outbound, track } from '@/lib/analytics';

const links = [
  {
    label: '在 X 追蹤我們',
    icon: <XLogo className="size-[1.22em]" />,
    href: 'https://twitter.com/TaiwanEBook',
    event: 'click_x',
  },
  {
    label: 'GitHub 專案',
    icon: <FontAwesomeIcon icon={faGithub} className="text-[1.22em]" />,
    href: 'https://github.com/Taiwan-Ebook-Lover/Taiwan-Ebook-Lover.github.io',
    event: 'click_github',
  },
] as const;

/** X and GitHub in one glass capsule at the bottom of the home page, with a line between them. */
const SocialLinks = () => (
  <nav
    aria-label="社群連結"
    className="glass-button social-capsule flex items-center rounded-full px-[18px] py-[10px] text-[14px] leading-[22px] font-semibold md:px-[21px] md:py-[12px] md:text-[16px]"
  >
    {links.map(({ label, icon, href, event }, index) => (
      <a
        key={href}
        href={href}
        onClick={() => track(event, outbound(href))}
        target="_blank"
        rel="noreferrer"
        className={`flex items-center gap-[8px] rounded-sm py-[2px] whitespace-nowrap outline-offset-2 outline-focus hover:underline focus-visible:outline-2 md:gap-[10px] ${index > 0 ? 'ml-[14px] border-l border-social-rule pl-[14px] md:ml-[17px] md:pl-[17px]' : ''}`}
      >
        {icon}
        {label}
      </a>
    ))}
  </nav>
);

export default SocialLinks;
