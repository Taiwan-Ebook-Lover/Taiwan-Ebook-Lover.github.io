import type { FocusEvent } from 'react';

/** Scrolls smoothly, or at once for visitors who ask for less motion. */
export const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';

export const scrollToTop = () => window.scrollTo({ top: 0, behavior: scrollBehavior() });

/**
 * For the `onFocus` of an area that scrolls inside of a dialog. When the Tab key goes around from
 * one end of a dialog to the other, Radix moves the focus without scrolling to it.
 */
export const scrollToFocus = ({ target }: FocusEvent<HTMLElement>) =>
  target.scrollIntoView({ block: 'nearest' });
