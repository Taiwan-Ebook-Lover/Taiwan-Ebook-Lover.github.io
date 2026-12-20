import { Link, Outlet } from '@tanstack/react-router';
import logo from '@/assets/images/logo/ebook-logo.svg';
import BookstoreFilter from '@/components/BookstoreFilter';
import BookstoreOptions from '@/components/BookstoreOptions';
import GetApp from '@/components/GetApp';
import KeywordForm from '@/components/KeywordForm';
import OrderBySelect from '@/components/OrderBySelect';
import ThemeSelect, { boxLook } from '@/components/ThemeSelect';
import { track } from '@/lib/analytics';
import BackToTop from './BackToTop';
import { useCurrentSearch } from './currentSearch';
import SearchPanel, { PanelSection } from './SearchPanel';

const ResultsLayout = () => {
  const {
    searchedKeyword,
    keyword,
    setKeyword,
    bookstores,
    setBookstores,
    order,
    changeOrder,
    search,
    searchIfEdited,
  } = useCurrentSearch();

  const orderSelect = <OrderBySelect value={order} onChange={changeOrder} />;

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <header className="grid grid-cols-[1fr_auto_1fr] items-center bg-primary p-[1rem] text-on-primary shadow-header md:flex md:justify-between">
        <SearchPanel
          onConfirm={() => search('results_panel')}
          onDismiss={() => searchIfEdited('results_panel')}
        >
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
        <Link to="/" onClick={() => track('click_logo', {})} className="flex w-fit items-center">
          <img src={logo} alt="回首頁" className="mx-[0.5rem] h-[2.5rem]" />
          <span className="hidden text-[1.5rem] leading-[1.5] font-light md:inline">
            台灣電子書搜尋
          </span>
        </Link>
        <div className="flex items-center gap-[0.5rem] justify-self-end whitespace-nowrap">
          <ThemeSelect triggerClassName={`${boxLook} border-border-on-primary`} />
          <GetApp triggerClassName="text-on-primary" />
        </div>
      </header>
      <div className="mx-auto mt-[1.5rem] mb-[1rem] hidden w-full max-w-[1200px] px-[1rem] md:flex xl:px-0">
        <KeywordForm
          value={keyword}
          onChange={setKeyword}
          onSearch={() => search('results_bar')}
        />
        <div className="ml-[1.5rem] flex shrink-0 gap-[1rem]">
          <BookstoreFilter
            value={bookstores}
            onChange={setBookstores}
            onConfirm={() => search('results_bar')}
          />
          {orderSelect}
        </div>
      </div>
      <main className="flex flex-1 flex-col overflow-x-clip">
        <h1 className="sr-only">
          {searchedKeyword ? `「${searchedKeyword}」的搜尋結果` : '搜尋結果'}
        </h1>
        <Outlet />
      </main>
      <BackToTop />
    </div>
  );
};

export default ResultsLayout;
