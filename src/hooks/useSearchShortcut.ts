import { useEffect, useRef } from 'react';

/** Apple keyboards have ⌘, the others Ctrl. */
const isApple = /Mac|iPhone|iPad|iPod/.test(navigator.platform);

/** The shortcut that edits the keyword of the results page, as the wide toolbar shows it (#195). */
export const searchShortcutLabel = isApple ? '⌘ K' : 'Ctrl K';

/** The same, for `aria-keyshortcuts`. */
export const searchShortcutKeys = isApple ? 'Meta+K' : 'Control+K';

/**
 * ⌘ K, or Ctrl K, anywhere on the page: calls `onShortcut`, unless a dialog is open, which keeps
 * the focus inside of it.
 */
export const useSearchShortcut = (onShortcut: () => void) => {
  const latest = useRef(onShortcut);
  useEffect(() => {
    latest.current = onShortcut;
  });

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const hasModifier = isApple ? event.metaKey : event.ctrlKey;
      if (!hasModifier || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      event.preventDefault();
      latest.current();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
};
