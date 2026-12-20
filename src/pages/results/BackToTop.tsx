import { BackToTopIcon } from '@/components/icons';
import { track } from '@/lib/analytics';
import { useIsScrolledPast } from '@/lib/layout';
import { scrollToTop } from '@/lib/scroll';

/** How far the page scrolls before 回到頁首 shows. */
export const backToTopFrom = 400;

/** The heading at the start of the results, which gets the focus from 回到頁首. */
export const resultsHeadingId = 'results-heading';

/**
 * Only scrolls: the bookstore, the order and the search stay as they are. The button hides on the
 * way up, and Chrome stops a smooth scroll when it takes the focus from a hidden button. So the
 * focus goes first to the heading of the results, where the next Tab key continues from the top.
 */
const backToTop = () => {
  track('back_to_top', {});
  document.getElementById(resultsHeadingId)?.focus({ preventScroll: true });
  scrollToTop();
};

/** The glass button in the toolbar of the wide and the tablet layout, left of the other tools. */
export const ToolbarBackToTop = () => {
  const isVisible = useIsScrolledPast(backToTopFrom);

  return (
    <button
      type="button"
      aria-label="回到頁首"
      hidden={!isVisible}
      onClick={backToTop}
      className="glass-toolbar flex size-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full outline-offset-2 outline-focus focus-visible:outline-2"
    >
      <BackToTopIcon className="size-[1.22em]" />
    </button>
  );
};

/** The round button at the bottom left of a phone. The bar shows it once the page is scrolled. */
export const PhoneBackToTop = ({ className }: { className: string }) => (
  <button type="button" aria-label="回到頁首" onClick={backToTop} className={className}>
    <BackToTopIcon className="size-[1.22em]" />
  </button>
);
