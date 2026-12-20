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
    <div className="shelf-backdrop home-shade grid min-h-dvh grid-rows-[1fr_auto_1fr] text-[17px] font-medium text-text">
      <header className="flex items-start justify-end gap-[7px] px-[16px] pt-[20px] pb-[24px] md:gap-[10px] md:px-[24px] md:pt-[30px] lg:px-[36px]">
        <span className="mr-[2px] md:mr-[4px]">
          <ThemeSelect triggerClassName={glassLook} />
        </span>
        <GetApp alwaysBadges />
      </header>
      <main className="flex flex-col items-center px-[18px]">
        <img src={logo} alt="" className="home-logo w-[108px] md:w-[136px]" />
        <h1 className="home-title mt-[14px] text-[31px] leading-[1.3] font-bold tracking-[0.055em] text-heading md:mt-[16px] md:text-[46px]">
          台灣電子書搜尋
        </h1>
        <div className="mt-[28px] flex w-full justify-center md:mt-[36px]">
          <HomeSearch
            value={keyword}
            onChange={setKeyword}
            onSearch={() => startSearch({ q: keyword, bookstores, order }, 'home')}
          />
        </div>
        <div className="mt-[18px] grid w-full grid-cols-2 gap-[10px] md:mt-[24px] md:flex md:w-auto md:justify-center md:gap-[16px]">
          <BookstoreFilter
            value={bookstores}
            onChange={setBookstores}
            onOpenChange={trackFilter}
            look="glass"
          />
          <OrderBySelect value={order} onChange={changeOrder} look="glass" />
        </div>
        <div className="mt-[18px] md:mt-[22px]">
          <BookstoreSupport />
        </div>
      </main>
      <footer className="flex items-end justify-center px-[16px] pt-[24px] pb-[30px] md:pb-[34px]">
        <SocialLinks />
      </footer>
    </div>
  );
};

export default HomePage;
