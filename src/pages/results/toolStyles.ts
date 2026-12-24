/**
 * The tools in the capsule of a toolbar. Add `leftToolClassName` or `rightToolClassName`: the fill
 * of a tool ends straight at the line between the two, and follows the capsule on its other side.
 */

/** A tool of the wide toolbar. */
export const wideToolClassName =
  'relative flex h-[42px] shrink-0 cursor-pointer items-center gap-[8px] px-[11px] font-medium text-[15px] whitespace-nowrap outline-focus hover:bg-glass-hover focus-visible:outline-2 data-[state=open]:bg-glass-hover xl:px-[14px]';

/** A tool of a tablet. */
export const tabletToolClassName =
  'relative flex h-[42px] min-w-[46px] shrink-0 cursor-pointer items-center justify-center px-[12px] text-[20px] outline-focus hover:bg-glass-hover focus-visible:outline-2 data-[state=open]:bg-glass-hover';

export const leftToolClassName = 'rounded-l-full';

/** The line is the left edge of this tool. */
export const rightToolClassName = 'toolbar-divider rounded-r-full';
