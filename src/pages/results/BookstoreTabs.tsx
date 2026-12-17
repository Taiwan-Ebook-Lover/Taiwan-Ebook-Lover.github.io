import { faChevronLeft } from '@fortawesome/free-solid-svg-icons/faChevronLeft';
import { faChevronRight } from '@fortawesome/free-solid-svg-icons/faChevronRight';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Tabs } from 'radix-ui';
import { useCallback, useRef, useState } from 'react';
import { useKeyboardOutline } from '@/hooks/useKeyboardOutline';
import { scrollBehavior } from '@/lib/scroll';

interface BookstoreTabsProps {
  tabs: Array<{ id: string; displayName: string }>;
  currentTab: string;
}

/** Tells on which sides the list has more tabs than it shows. */
const findHiddenTabs = ({ scrollLeft, clientWidth, scrollWidth }: HTMLElement) => ({
  left: scrollLeft > 0,
  // The scroll position can be a fraction of a pixel short of the end.
  right: scrollLeft + clientWidth < scrollWidth - 1,
});

/** Scrolls the list so that the tab is in the middle. React calls this when the tab is chosen. */
const scrollToTab = (tab: HTMLButtonElement | null) => {
  const list = tab?.closest('[role=tablist]');
  if (!list || !tab) return;
  const left = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
  list.scrollTo({ left, behavior: scrollBehavior() });
};

/** The list of tabs, with buttons that scroll it when it is wider than the page. */
const BookstoreTabs = ({ tabs, currentTab }: BookstoreTabsProps) => {
  const listRef = useRef<HTMLDivElement>(null);
  const { outlineClassName, onPointerUse } = useKeyboardOutline();
  const [hasMore, setHasMore] = useState({ left: false, right: false });

  const observeSize = useCallback((list: HTMLDivElement) => {
    listRef.current = list;
    // The observer also reports the size once when it starts.
    const observer = new ResizeObserver(() => setHasMore(findHiddenTabs(list)));
    observer.observe(list);
    return () => observer.disconnect();
  }, []);

  const scroll = (direction: 1 | -1) =>
    listRef.current?.scrollBy({
      left: direction * listRef.current.clientWidth * 0.75,
      behavior: scrollBehavior(),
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
          ref={observeSize}
          aria-label="書店"
          onPointerDown={onPointerUse}
          // Radix focuses the clicked tab itself. Without this, it also remembers the click, and
          // the next Tab key stops at the list, where the arrow keys do nothing.
          onMouseDown={(event) => event.preventDefault()}
          onScroll={({ currentTarget }) => setHasMore(findHiddenTabs(currentTarget))}
          className="relative flex gap-[28px] overflow-x-auto [scrollbar-width:none]"
        >
          {tabs.map(({ id, displayName }) => (
            <Tabs.Trigger
              key={id}
              value={id}
              // The results page finds the tab with this, to move the focus to it.
              data-tab={id}
              ref={id === currentTab ? scrollToTab : undefined}
              className={`shrink-0 cursor-pointer border-b-2 border-transparent px-[12px] pt-[12px] pb-[10px] transition-colors hover:text-primary-hover data-[state=active]:border-primary data-[state=active]:font-medium data-[state=active]:text-primary ${outlineClassName}`}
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
