import { Link } from '@tanstack/react-router';
import logo from '@/assets/images/logo/ebook-logo-bg.svg';
import { track } from '@/lib/analytics';

/** The logo of the results page, which goes back to the home page. `className` sizes the logo. */
const LogoLink = ({ className }: { className: string }) => (
  <Link
    to="/"
    onClick={() => track('click_logo', {})}
    className="flex shrink-0 rounded-[12px] outline-offset-2 outline-focus focus-visible:outline-2"
  >
    <img src={logo} alt="回首頁" className={className} />
  </Link>
);

export default LogoLink;
