import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Tabs } from 'radix-ui';
import { useEffect, useRef, useState } from 'react';

interface BookstoreTabsProps {
  tabs: Array<{ id: string; displayName: string }>;
  currentTab: string;
}

/** The list of tabs, with buttons that scroll it when it is wider than the page. */
const BookstoreTabs = ({ tabs, currentTab }: BookstoreTabsProps) => {
  const listRef = useRef<HTMLDivElement>(null);
  const [hasMore, setHasMore] = useState({ left: false, right: false });

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const update = () =>
      setHasMore({
        left: list.scrollLeft > 0,
        // The scroll position can be a fraction of a pixel short of the end.
        right: list.scrollLeft + list.clientWidth < list.scrollWidth - 1,
      });
    const observer = new ResizeObserver(update);
    observer.observe(list);
    list.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      list.removeEventListener('scroll', update);
    };
  }, []);

  useEffect(() => {
    const list = listRef.current;
    const tab = list?.querySelector<HTMLElement>('[data-state=active]');
    if (!list || !tab) return;
    const left = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
    list.scrollTo({ left, behavior: 'smooth' });
  }, [currentTab]);

  const scroll = (direction: 1 | -1) =>
    listRef.current?.scrollBy({
      left: direction * listRef.current.clientWidth * 0.75,
      behavior: 'smooth',
    });

  // The arrow keys already move between the tabs, so these buttons are only for the mouse.
  const scrollButton = (direction: 1 | -1) => (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden="true"
      onClick={() => scroll(direction)}
      className={`absolute inset-y-0 w-[40px] cursor-pointer bg-surface shadow-popup hover:text-primary-hover ${direction === 1 ? 'right-0' : 'left-0'}`}
    >
      <FontAwesomeIcon icon={direction === 1 ? faChevronRight : faChevronLeft} />
    </button>
  );

  return (
    <div className="sticky top-0 z-10 border-b border-border-subtle bg-surface">
      <div className="relative mx-auto max-w-[1200px] overflow-hidden">
        <Tabs.List
          ref={listRef}
          aria-label="書店"
          className="relative flex gap-[28px] overflow-x-auto [scrollbar-width:none]"
        >
          {tabs.map(({ id, displayName }) => (
            <Tabs.Trigger
              key={id}
              value={id}
              className="shrink-0 cursor-pointer border-b-2 border-transparent px-[12px] pt-[12px] pb-[10px] transition-colors hover:text-primary-hover data-[state=active]:border-primary data-[state=active]:font-medium data-[state=active]:text-primary"
            >
              {displayName}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {hasMore.left && scrollButton(-1)}
        {hasMore.right && scrollButton(1)}
      </div>
    </div>
  );
};

export default BookstoreTabs;
