/**
 * Class lists for the glass controls of phase two. The colors, the blur and the fallbacks are the
 * `glass-*` classes in src/index.css; these add the shape, the text and the states.
 */

/** A capsule button with text. Add the size, the padding, the gap and the font size. */
export const glassButtonClassName =
  'glass-button flex cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap outline-offset-2 outline-focus focus-visible:outline-2';

/** 篩選書店 and the order on the home page, side by side. */
export const homeOptionClassName = `${glassButtonClassName} h-[46px] gap-[6px] px-[8px] text-[15px] md:h-[50px] md:gap-[10px] md:px-[22px] md:text-[17px]`;
