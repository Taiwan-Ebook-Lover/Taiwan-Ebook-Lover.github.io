/** Scrolls smoothly, or at once for visitors who ask for less motion. */
export const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';

export const scrollToTop = () => window.scrollTo({ top: 0, behavior: scrollBehavior() });
