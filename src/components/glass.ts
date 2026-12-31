/**
 * Class lists for the glass controls of phase two. The colors, the blur and the fallbacks are the
 * `glass-*` classes in src/index.css; these add the shape, the text and the states.
 */

/** A capsule button with text. Add the size, the padding, the gap and the font size. */
export const glassButtonClassName =
  'glass-button flex cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap outline-offset-2 outline-focus focus-visible:outline-2';

/** 篩選書店 and the order on the home page, side by side. */
export const homeOptionClassName = `${glassButtonClassName} h-[46px] gap-[6px] px-[8px] text-[15px] md:h-[50px] md:gap-[10px] md:px-[22px] md:text-[17px]`;

/** The two buttons once a search setting is applied: they show it, with a green tint. */
export const homeOptionAppliedClassName =
  'home-option-applied max-md:gap-[4px] max-md:px-[5px] max-md:text-[14px]';

/** The buttons of the bottom bar of a dialog (`GlassDialog`). */
const popupActionClassName =
  'flex h-[43px] cursor-pointer items-center rounded-[10px] px-[16px] text-[15px] font-semibold whitespace-nowrap outline-offset-2 outline-focus focus-visible:outline-2 md:px-[20px] md:text-[16px]';

/** The main action of a dialog, such as 套用篩選. */
export const popupPrimaryActionClassName = `popup-primary-action ${popupActionClassName}`;

/** The main action of a dialog that deletes something, such as 全部清除. */
export const popupDangerActionClassName = `popup-danger-action ${popupActionClassName}`;

/** A secondary action of a dialog with a border, such as 全選 and 取消. */
export const popupSecondaryActionClassName = `popup-secondary-action ${popupActionClassName}`;

/** A secondary action of a dialog with only its text, such as 取消全選. */
export const popupTextActionClassName =
  'cursor-pointer rounded-[4px] text-[15px] font-medium text-(--popup-text-action,var(--color-popup-note)) outline-offset-2 outline-focus hover:underline focus-visible:outline-2';

/** The round glass buttons of the results page on a phone. Add the size. */
export const phoneCircleClassName =
  'glass-phone flex shrink-0 cursor-pointer items-center justify-center rounded-full text-[20px] outline-offset-2 outline-focus focus-visible:outline-2 disabled:cursor-default';
