import type { Dispatch, SetStateAction } from 'react';
import type { FilterDraft } from '@/components/FilterDialog';
import type { Order } from '@/lib/searchParams';

/**
 * What is open over the results, one at a time, with the draft that it has (docs/redesign-spec.md 4,
 * `overlay`): the menu of 篩選與排序 (`tools`) and its two dialogs, the menu of ⋯ (`more`) and its two
 * dialogs, 切換書店, or 清除最近搜尋？ (`erase`), which is the only one of the editing.
 */
export type Overlay =
  | { type: 'tools' | 'more' | 'share' | 'app' | 'switcher' | 'erase' }
  | { type: 'filter'; draft?: FilterDraft }
  | { type: 'sort'; draft: Order | undefined };

/**
 * The page keeps the overlay, because every layout has buttons and panels of its own: a window that
 * is turned or resized shows the same one in the look of the new layout (#222).
 */
export interface OverlayState {
  overlay: Overlay | undefined;
  onOverlayChange: Dispatch<SetStateAction<Overlay | undefined>>;
}

/**
 * Closes the overlay, unless it is another one than these by now. Radix waits for the click before
 * it tells a menu about a press outside, and that click can open the next menu from its button.
 */
export const closeOverlay =
  (...types: Array<Overlay['type']>) =>
  (current: Overlay | undefined) =>
    current && types.includes(current.type) ? undefined : current;

/**
 * For `onCloseAutoFocus`: a panel gives the focus back to its button a moment after it closed, when
 * the next one, of the same button, another one or the next layout, may have the focus already. The
 * page knows by then; the component that closed is from before.
 */
export const keepFocusInNextOverlay = (event: Event) => {
  if (document.querySelector('[aria-haspopup=dialog][data-state=open]')) event.preventDefault();
};

/** The props of 切換書店, which each layout opens in its own way. */
export const switcherState = ({ overlay, onOverlayChange }: OverlayState) => ({
  isOpen: overlay?.type === 'switcher',
  onOpenChange: (isOpen: boolean) =>
    onOverlayChange(isOpen ? { type: 'switcher' } : closeOverlay('switcher')),
});
