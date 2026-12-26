import { useEffect, useRef } from 'react';

/** Apple keyboards have ⌘, the others Ctrl. */
const isApple = /Mac|iPhone|iPad|iPod/.test(navigator.platform);

/** The shortcut that edits the keyword of the results page, as the wide toolbar shows it (#195). */
export const searchShortcutLabel = isApple ? '⌘ K' : 'Ctrl K';

/** The same, for `aria-keyshortcuts`. */
export const searchShortcutKeys = isApple ? 'Meta+K' : 'Control+K';

const editRequest = 'ebook-lover:edit-keyword';

/**
 * Asks the search field of the results page to edit its keyword, as ⌘ K does: 修改搜尋條件 of a
 * search without results. It runs at once, in the press, so that a phone opens its keyboard.
 */
export const requestKeywordEdit = () => window.dispatchEvent(new Event(editRequest));

/**
 * ⌘ K, or Ctrl K, anywhere on the page, and `requestKeywordEdit`: calls `onEdit`. The shortcut does
 * nothing while a dialog is open, which keeps the focus inside of it.
 */
export const useSearchShortcut = (onEdit: () => void) => {
  const latest = useRef(onEdit);
  useEffect(() => {
    latest.current = onEdit;
  });

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const hasModifier = isApple ? event.metaKey : event.ctrlKey;
      if (!hasModifier || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      event.preventDefault();
      latest.current();
    };
    const handleRequest = () => latest.current();
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener(editRequest, handleRequest);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener(editRequest, handleRequest);
    };
  }, []);
};
