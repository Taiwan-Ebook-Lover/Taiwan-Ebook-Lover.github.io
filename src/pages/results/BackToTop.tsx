import { faCircleChevronUp } from '@fortawesome/free-solid-svg-icons/faCircleChevronUp';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useSyncExternalStore } from 'react';
import { track } from '@/lib/analytics';
import { scrollToTop } from '@/lib/scroll';

const visibleFrom = 400;

const subscribe = (onChange: () => void) => {
  window.addEventListener('scroll', onChange, { passive: true });
  return () => window.removeEventListener('scroll', onChange);
};

const BackToTop = () => {
  const isVisible = useSyncExternalStore(subscribe, () => window.scrollY >= visibleFrom);

  if (!isVisible) return null;
  return (
    <button
      type="button"
      aria-label="回到頁首"
      onClick={() => {
        track('back_to_top', {});
        scrollToTop();
      }}
      className="fixed right-[25px] bottom-[55px] z-10 flex cursor-pointer rounded-full bg-surface text-[2.5rem] text-primary xs:right-[65px] md:right-[105px]"
    >
      <FontAwesomeIcon icon={faCircleChevronUp} widthAuto />
    </button>
  );
};

export default BackToTop;
