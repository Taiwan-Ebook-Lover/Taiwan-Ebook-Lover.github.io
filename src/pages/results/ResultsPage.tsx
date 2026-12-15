import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import logo from '@/assets/images/logo/ebook-logo.svg';
import KeywordForm from '@/components/KeywordForm';
import ThemeSelect from '@/components/ThemeSelect';

// TODO(#143): load the search and list its books.
const ResultsPage = () => {
  const navigate = useNavigate();
  const { q } = useSearch({ strict: false });

  return (
    <div className="min-h-dvh bg-surface">
      <header className="flex justify-between bg-primary p-[1rem] text-on-primary shadow-header">
        <Link to="/" className="flex w-fit items-center">
          <img src={logo} alt="回首頁" className="mx-[0.5rem] h-[2.5rem]" />
          <span className="hidden text-[1.5rem] leading-[1.5] font-light md:inline">
            台灣電子書搜尋
          </span>
        </Link>
        <ThemeSelect triggerClassName="border-border-on-primary" />
      </header>
      <main className="mx-auto flex max-w-[1200px] px-[1rem] pt-[1.5rem]">
        <KeywordForm
          key={q}
          initialKeyword={q}
          onSearch={(keyword) => navigate({ to: '/searches', search: { q: keyword } })}
        />
      </main>
    </div>
  );
};

export default ResultsPage;
