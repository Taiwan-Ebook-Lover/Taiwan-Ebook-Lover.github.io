import { useQuery } from '@tanstack/react-query';
import { Link, Outlet, useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { searchRecordQuery } from '@/api/searches';
import logo from '@/assets/images/logo/ebook-logo.svg';
import GetApp from '@/components/GetApp';
import KeywordForm from '@/components/KeywordForm';
import ThemeSelect from '@/components/ThemeSelect';
import BackToTop from './BackToTop';

const ResultsLayout = () => {
  const navigate = useNavigate();
  const { q } = useSearch({ strict: false });
  const { searchId = '' } = useParams({ strict: false });
  // The route loader fetches the record. This only reads it from the cache.
  const { data: record } = useQuery({ ...searchRecordQuery(searchId), enabled: false });
  const keyword = q ?? record?.keywords;

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <header className="flex items-center justify-between bg-primary p-[1rem] text-on-primary shadow-header">
        <Link to="/" className="flex w-fit items-center">
          <img src={logo} alt="回首頁" className="mx-[0.5rem] h-[2.5rem]" />
          <span className="hidden text-[1.5rem] leading-[1.5] font-light md:inline">
            台灣電子書搜尋
          </span>
        </Link>
        <div className="flex items-center gap-[0.5rem]">
          <ThemeSelect triggerClassName="border-border-on-primary" />
          <GetApp triggerClassName="text-on-primary" />
        </div>
      </header>
      {/* TODO(#144): add the filter and the order, keep the filter of the record in the next
          search, and move all of it to a panel on phones. */}
      <div className="mx-auto mt-[1.5rem] mb-[1rem] flex w-full max-w-[1200px] px-[1rem] xl:px-0">
        <KeywordForm
          initialKeyword={keyword}
          onSearch={(next) => navigate({ to: '/searches', search: { q: next } })}
        />
      </div>
      <main className="flex flex-1 flex-col overflow-x-clip">
        <h1 className="sr-only">{keyword ? `「${keyword}」的搜尋結果` : '搜尋結果'}</h1>
        <Outlet />
      </main>
      <BackToTop />
    </div>
  );
};

export default ResultsLayout;
