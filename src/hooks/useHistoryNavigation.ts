import { useEffect, useEffectEvent } from 'react';

/** Calls `onNavigate` when the visitor goes back or forward in the history while `isActive`. */
export const useHistoryNavigation = (isActive: boolean, onNavigate: () => void) => {
  const navigated = useEffectEvent(onNavigate);

  useEffect(() => {
    if (!isActive) return;
    const handlePopState = () => navigated();
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isActive]);
};
