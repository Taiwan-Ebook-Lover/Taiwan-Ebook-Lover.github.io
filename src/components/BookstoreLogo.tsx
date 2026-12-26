import { StoreIcon } from '@/components/icons';
import { bookstoreLogo } from '@/lib/bookstoreLogo';

interface BookstoreLogoProps {
  id: string;
  className: string;
}

/**
 * The logo of a bookstore. The backend can add a bookstore before the site has its logo: it gets the
 * general icon until then.
 */
const BookstoreLogo = ({ id, className }: BookstoreLogoProps) => {
  const logo = bookstoreLogo(id);
  return logo ? (
    <img src={logo} alt="" className={`bg-logo-backdrop ${className}`} />
  ) : (
    <StoreIcon className={className} />
  );
};

export default BookstoreLogo;
