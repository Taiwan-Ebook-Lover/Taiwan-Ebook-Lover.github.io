import { faCircleChevronUp } from '@fortawesome/free-solid-svg-icons/faCircleChevronUp';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { BackToTopIcon } from '@/components/icons';
import { track } from '@/lib/analytics';
import { useIsScrolledPast } from '@/lib/layout';
import { scrollToTop } from '@/lib/scroll';

const visibleFrom = 400;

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

/** The round button in the corner of the narrow layout. */
const BackToTop = () => {
  const isVisible = useIsScrolledPast(visibleFrom);

  if (!isVisible) return null;
  return (
    <button
      type="button"
      aria-label="回到頁首"
      onClick={backToTop}
      className="fixed right-[25px] bottom-[55px] z-10 flex cursor-pointer rounded-full bg-surface text-[2.5rem] text-primary xs:right-[65px] md:right-[105px]"
    >
      <FontAwesomeIcon icon={faCircleChevronUp} widthAuto />
    </button>
  );
};

/** The glass button in the toolbar of the wide layout, left of the other tools. */
export const ToolbarBackToTop = () => {
  const isVisible = useIsScrolledPast(visibleFrom);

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

export default BackToTop;
