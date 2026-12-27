import { useCallback, useEffect, useState } from 'react';

/**
 * The focus outline of elements that a script focuses, such as tabs and menu options. The browser
 * also matches `:focus-visible` on them for the mouse, so this shows the outline only when a key
 * was pressed after the last use of the mouse. The key press can be anywhere on the page, because
 * the Tab key is pressed before the focus gets to the element.
 *
 * Give `onPointerUse` to everything that lets the mouse move the focus. `color` is the class of
 * the color of the outline.
 */
export const useKeyboardOutline = (color = 'outline-text') => {
  const [usesMouse, setUsesMouse] = useState(false);
  const onPointerUse = useCallback(() => setUsesMouse(true), []);

  useEffect(() => {
    const onKeyDown = () => setUsesMouse(false);
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const outline = usesMouse ? 'outline-none' : 'focus-visible:outline-2';
  return { outlineClassName: `-outline-offset-2 ${color} ${outline}`, onPointerUse };
};
