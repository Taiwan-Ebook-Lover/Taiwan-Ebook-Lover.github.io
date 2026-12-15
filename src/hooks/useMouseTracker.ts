import { useCallback, useEffect, useState } from 'react';

/**
 * Tells whether an element was used with the mouse after the last key press. The key press can
 * be anywhere on the page, because the Tab key is pressed before the focus gets to the element.
 */
export const useMouseTracker = () => {
  const [usesMouse, setUsesMouse] = useState(false);
  const onPointerDown = useCallback(() => setUsesMouse(true), []);

  useEffect(() => {
    const onKeyDown = () => setUsesMouse(false);
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  return { usesMouse, onPointerDown };
};
