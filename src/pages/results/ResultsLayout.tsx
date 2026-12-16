import { Link, Outlet, useNavigate, useParams } from '@tanstack/react-router';
import logo from '@/assets/images/logo/ebook-logo.svg';
import BookstoreFilter from '@/components/BookstoreFilter';
import BookstoreOptions from '@/components/BookstoreOptions';
import GetApp from '@/components/GetApp';
import KeywordForm from '@/components/KeywordForm';
import OrderBySelect from '@/components/OrderBySelect';
import ThemeSelect from '@/components/ThemeSelect';
import { isSameSelection } from '@/lib/bookstoreSelection';
import type { Order } from '@/lib/searchParams';
import { useDraft } from '@/lib/useDraft';
import { useStartSearch } from '@/lib/useStartSearch';
import BackToTop from './BackToTop';
import SearchPanel, { PanelSection } from './SearchPanel';
import { useCurrentSearch } from './useCurrentSearch';

const ResultsLayout = () => {
  const navigate = useNavigate();
  const startSearch = useStartSearch();
  const { searchId } = useParams({ strict: false });
  const current = useCurrentSearch();
  const { order } = current;
  const [keyword, setKeyword] = useDraft(current.q ?? '');
  const [bookstores, setBookstores] = useDraft(current.bookstores, isSameSelection);

  const searchIfEdited = () => {
    const isEdited =
      keyword !== (current.q ?? '') || !isSameSelection(bookstores, current.bookstores);
    if (isEdited) startSearch({ q: keyword, bookstores, order });
  };

  // The results of an unchanged search are already here. Without a record, the search is
  // still running or has failed, and then this tries it again.
  const search = () => {
    if (searchId) searchIfEdited();
    else startSearch({ q: keyword, bookstores, order });
  };

  const changeOrder = (next: Order | undefined) =>
    navigate({
      to: '.',
      search: (previous) => ({ ...previous, order: next }),
      state: { changesOnlyOrder: true },
      // The address of a running search is temporary, so it gets only one history entry.
      replace: !searchId,
    });

  const orderSelect = <OrderBySelect value={order} onChange={changeOrder} />;

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <header className="grid grid-cols-[1fr_auto_1fr] items-center bg-primary p-[1rem] text-on-primary shadow-header md:flex md:justify-between">
        <SearchPanel onConfirm={search} onDismiss={searchIfEdited}>
          {(confirm) => (
            <>
              <PanelSection title="「書名關鍵字」或「ISBN」">
                <KeywordForm value={keyword} onChange={setKeyword} onSearch={confirm} />
              </PanelSection>
              <PanelSection title="篩選書店">
                <BookstoreOptions value={bookstores} onChange={setBookstores} columns={1} />
              </PanelSection>
              <PanelSection title="結果排序">{orderSelect}</PanelSection>
            </>
          )}
        </SearchPanel>
        <Link to="/" className="flex w-fit items-center">
          <img src={logo} alt="回首頁" className="mx-[0.5rem] h-[2.5rem]" />
          <span className="hidden text-[1.5rem] leading-[1.5] font-light md:inline">
            台灣電子書搜尋
          </span>
        </Link>
        <div className="flex items-center gap-[0.5rem] justify-self-end whitespace-nowrap">
          <ThemeSelect triggerClassName="border-border-on-primary" />
          <GetApp triggerClassName="text-on-primary" />
        </div>
      </header>
      <div className="mx-auto mt-[1.5rem] mb-[1rem] hidden w-full max-w-[1200px] px-[1rem] md:flex xl:px-0">
        <KeywordForm value={keyword} onChange={setKeyword} onSearch={search} />
        <div className="ml-[1.5rem] flex shrink-0 gap-[1rem]">
          <BookstoreFilter value={bookstores} onChange={setBookstores} onConfirm={search} />
          {orderSelect}
        </div>
      </div>
      <main className="flex flex-1 flex-col overflow-x-clip">
        <h1 className="sr-only">{current.q ? `「${current.q}」的搜尋結果` : '搜尋結果'}</h1>
        <Outlet />
      </main>
      <BackToTop />
    </div>
  );
};

export default ResultsLayout;
