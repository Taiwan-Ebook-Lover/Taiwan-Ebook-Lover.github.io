import { faTwitter } from '@fortawesome/free-brands-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useBookstores } from '@/api/bookstores';
import logo from '@/assets/images/logo/ebook-logo-bg.svg';
import BookstoreFilter, { type BookstoreSelection } from '@/components/BookstoreFilter';
import GetApp from '@/components/GetApp';
import KeywordForm from '@/components/KeywordForm';
import OrderBySelect, { type OrderBy } from '@/components/OrderBySelect';
import ThemeSelect from '@/components/ThemeSelect';
import { useToast } from '@/lib/toast';
import BookstoreSupport from './BookstoreSupport';
import GitHubCorner from './GitHubCorner';

const TwitterLink = () => (
  <a
    href="https://twitter.com/TaiwanEBook"
    target="_blank"
    rel="noreferrer"
    className="flex items-center font-light text-text-muted transition-colors hover:text-primary-hover"
  >
    <FontAwesomeIcon icon={faTwitter} widthAuto className="mr-[0.75rem] text-[2em]" />
    在推特上追蹤我們
  </a>
);

const HomePage = () => {
  const navigate = useNavigate();
  const showToast = useToast();
  const { isError } = useBookstores();
  // TODO(#144): carry the order to the results page in the URL.
  const [bookstores, setBookstores] = useState<BookstoreSelection>();
  const [orderBy, setOrderBy] = useState<OrderBy>('default');

  useEffect(() => {
    if (isError) showToast('暫時無法取得書店列表。');
  }, [isError, showToast]);

  const handleSearch = (q: string) => {
    if (bookstores?.length === 0) return showToast('請選擇至少一家書店。');
    navigate({ to: '/searches', search: { q, bookstores } });
  };

  return (
    <div className="flex min-h-dvh flex-col bg-page">
      <header className="flex justify-end gap-[0.5rem] p-[1rem]">
        <ThemeSelect />
        <GetApp />
      </header>
      <main className="flex flex-1 flex-col items-center justify-center px-[1rem]">
        <img src={logo} alt="" className="w-full max-w-[40vw] sm:max-w-[16.4rem]" />
        <h1 className="mt-[1rem] mb-[3rem] text-title text-heading">台灣電子書搜尋</h1>
        <KeywordForm onSearch={handleSearch} />
        <div className="mt-[1.5rem] flex gap-[1rem]">
          <BookstoreFilter value={bookstores} onChange={setBookstores} />
          <OrderBySelect value={orderBy} onChange={setOrderBy} />
        </div>
        <div className="mt-[3rem] flex items-center">
          <div className="mr-[1rem] hidden border-r border-border pr-[1rem] sm:block">
            <TwitterLink />
          </div>
          <BookstoreSupport />
        </div>
      </main>
      <footer className="flex justify-center p-[2rem] sm:hidden">
        <TwitterLink />
      </footer>
      <GitHubCorner />
    </div>
  );
};

export default HomePage;
