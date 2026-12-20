import { useRef, useState } from 'react';
import { useBookstores } from '@/api/bookstores';
import logo from '@/assets/images/logo/ebook-logo-bg.svg';
import BookstoreFilter from '@/components/BookstoreFilter';
import GetApp from '@/components/GetApp';
import OrderBySelect from '@/components/OrderBySelect';
import ThemeSelect, { glassLook } from '@/components/ThemeSelect';
import { useToastOnError } from '@/hooks/useToastOnError';
import { filterParameters, orderName, track } from '@/lib/analytics';
import { type BookstoreSelection, isSameSelection } from '@/lib/bookstoreSelection';
import type { Order } from '@/lib/searchParams';
import { useStartSearch } from '@/lib/useStartSearch';
import BookstoreSupport from './BookstoreSupport';
import HomeSearch from './HomeSearch';
import SocialLinks from './SocialLinks';

const HomePage = () => {
  const startSearch = useStartSearch();
  const { isError } = useBookstores();
  const [keyword, setKeyword] = useState('');
  const [bookstores, setBookstores] = useState<BookstoreSelection>();
  const [order, setOrder] = useState<Order>();

  const bookstoresAtOpen = useRef(bookstores);

  useToastOnError(isError, '暫時無法取得書店列表。');

  // Counts a filter once it is closed with another selection, and not each checkbox.
  const trackFilter = (isOpen: boolean) => {
    if (isOpen) bookstoresAtOpen.current = bookstores;
    else if (!isSameSelection(bookstores, bookstoresAtOpen.current)) {
      track('filter_bookstores', filterParameters(bookstores));
    }
  };

  const changeOrder = (next: Order | undefined) => {
    setOrder(next);
    track('change_order', { order: orderName(next) });
  };

  // The rows above and below the main content are as tall as each other, so that the content is in
  // the middle of the window, as in the prototype.
  return (
    <div className="shelf-backdrop home-vignette grid min-h-dvh grid-rows-[1fr_auto_1fr] text-text">
      <header className="flex items-start justify-end gap-[10px] px-[16px] pt-[20px] pb-[24px] md:px-[24px] md:pt-[31px] lg:px-[36px] lg:pt-[32px]">
        <ThemeSelect triggerClassName={glassLook} />
        <GetApp alwaysBadges />
      </header>
      <main className="flex flex-col items-center px-[18px]">
        <img src={logo} alt="" className="w-[109px] md:w-[136px]" />
        <h1 className="mt-[13px] text-[32px] leading-[1.2] font-extrabold tracking-[0.06em] text-heading home-title md:mt-[20px] md:text-[46px]">
          台灣電子書搜尋
        </h1>
        <div className="mt-[30px] flex w-full justify-center md:mt-[37px]">
          <HomeSearch
            value={keyword}
            onChange={setKeyword}
            onSearch={() => startSearch({ q: keyword, bookstores, order }, 'home')}
          />
        </div>
        <div className="mt-[19px] grid w-full grid-cols-2 gap-[10px] md:mt-[26px] md:flex md:w-auto md:justify-center md:gap-[16px] md:*:w-[173px]">
          <BookstoreFilter
            value={bookstores}
            onChange={setBookstores}
            onOpenChange={trackFilter}
            look="glass"
          />
          <OrderBySelect value={order} onChange={changeOrder} look="glass" />
        </div>
        <div className="mt-[19px] md:mt-[23px]">
          <BookstoreSupport />
        </div>
      </main>
      <footer className="flex items-end justify-center px-[16px] pt-[24px] pb-[30px] md:pb-[35px]">
        <SocialLinks />
      </footer>
    </div>
  );
};

export default HomePage;
