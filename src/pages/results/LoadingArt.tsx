import { lazy, Suspense, useCallback, useState } from 'react';
import miniSpines from '@/assets/loading/mini-spines.svg?raw';
import { sitePart } from '@/lib/siteParts';

/** Sizes the SVG to its host. The SVG files of the prototype stay as they are. */
const hostStyle = '<style>svg{display:block;width:100%;height:auto}</style>';

/**
 * Draws an SVG file of the prototype in a shadow root of its own (docs/redesign-spec.md 2.4): its
 * styles, its keyframes and the ids of its clip paths stay inside it, so that two of them on a page
 * never meet. The color comes from `--book-street-color`, which the host inherits from the page, so
 * a new theme recolors it at once. The SVG plays its own animation, and keeps a still picture when
 * the system asks for reduced motion. Screen readers skip it: the text beside it says the same.
 */
export const ShadowSvg = ({ svg, className }: { svg: string; className: string }) => {
  // A stable ref: drawing the SVG again would start its animation over at each render.
  const draw = useCallback(
    (host: HTMLSpanElement | null) => {
      if (!host) return;
      const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
      root.innerHTML = hostStyle + svg;
    },
    [svg],
  );
  return (
    <span
      ref={draw}
      aria-hidden="true"
      data-loading-art=""
      className={`loading-art block ${className}`}
    />
  );
};

/** Four spines that rise one after another, in 1.5 seconds: a bookstore that is still searched. */
export const MiniSpines = ({ className = '' }: { className?: string }) => (
  <ShadowSvg svg={miniSpines} className={`aspect-[48/28] w-[48px] shrink-0 ${className}`} />
);

const loadBookStreet = sitePart(() => import('@/assets/loading/book-street.svg?raw'));

/**
 * The large file of Book Street loads on its own, once the page with its place is painted: the
 * largest content of a page that opens with a search does not wait for it. Its place stays empty
 * when the file cannot load, such as without a connection: a picture is no reason to lose the page.
 */
const BookStreetArt = lazy(() =>
  loadBookStreet().then(
    ({ default: svg }) => ({
      default: ({ className }: { className: string }) => (
        <ShadowSvg svg={svg} className={className} />
      ),
    }),
    () => ({
      default: ({ className }: { className: string }) => <span className={`block ${className}`} />,
    }),
  ),
);

/** Book Street: a street of bookstores that a book flies over, in a loop of 6 seconds. */
export const BookStreet = ({ className = '' }: { className?: string }) => {
  const [isPainted, setIsPainted] = useState(false);
  const awaitPaint = useCallback((node: HTMLSpanElement | null) => {
    if (!node) return;
    // The next frame is the one after the paint that shows the place.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setIsPainted(true));
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const sizes = `mx-auto aspect-[348/204] w-[min(220px,54vw)] ${className}`;
  const place = <span className={`block ${sizes}`} />;

  return isPainted ? (
    <Suspense fallback={place}>
      <BookStreetArt className={sizes} />
    </Suspense>
  ) : (
    <span ref={awaitPaint} className={`block ${sizes}`} />
  );
};
