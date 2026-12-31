import { useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import type { useCurrentSearch } from './currentSearch';

/*
 * Editing the keyword on the results page (#195, docs/redesign-spec.md 2.2 and 4.1): `focus` keeps
 * where the visitor was, `clear` and `type` change only the draft, 取消 or Esc go back to where the
 * visitor was, and only a search that is sent starts a new one.
 */

const coarsePointer = window.matchMedia('(pointer: coarse)');

/**
 * Whether the device shows a keyboard of its own, which a search that is sent or canceled closes.
 * With a mouse and a keyboard the focus stays in the field.
 */
export const hasScreenKeyboard = () => coarsePointer.matches;

/**
 * The editing of the search field. The draft is the keyword of `useCurrentSearch`; this keeps whether
 * the visitor edits it, and where the page was scrolled when they started. The page keeps both, so
 * that they outlive a switch of the layout (#222). The bookstore that they look at does not change while they edit: the
 * tools are hidden, and on a phone the page is.
 */
export const useKeywordEditing = (search: ReturnType<typeof useCurrentSearch>) => {
  const [isEditing, setIsEditing] = useState(false);
  // Read and written in the same event more than once, before the next render.
  const editing = useRef({ isEditing: false, scrollTop: 0 });

  const setEditing = (next: boolean) => {
    editing.current.isEditing = next;
    setIsEditing(next);
  };

  /** The visitor went to another search in the history: the draft was for the one before. */
  const drop = () => {
    search.setKeyword(search.searchedKeyword);
    setEditing(false);
  };

  return {
    isEditing,
    drop,
    /** `focus`: keeps where the page was. The field selects the keyword. */
    begin: () => {
      if (editing.current.isEditing) return;
      editing.current.scrollTop = window.scrollY;
      setEditing(true);
    },
    /** The focus left the field for another part of the page. The draft stays as it is. */
    leave: () => setEditing(false),
    /** `cancel`: the keyword that was sent, and the page where it was. Nothing is searched. */
    cancel: () => {
      drop();
      window.scrollTo({ top: editing.current.scrollTop, behavior: 'instant' });
    },
    /**
     * Sends the search. A new keyword starts a new search, whose list shows from the top; the
     * keyword that was sent already goes back to where the page was, as 取消. Returns whether the
     * editing ended: a field without a keyword stays open. A keyword of 最近搜尋 takes the place of
     * the draft.
     */
    submit: (keyword = search.keyword) => {
      if (!keyword.trim()) return false;
      const isNewSearch = search.search('results_bar', keyword);
      setEditing(false);
      window.scrollTo({ top: isNewSearch ? 0 : editing.current.scrollTop, behavior: 'instant' });
      return true;
    },
  };
};

export type KeywordEditing = ReturnType<typeof useKeywordEditing>;

/** For ⌘ K: edits the keyword of this field, which selects it, also when the field has the focus. */
export const editField = (field: HTMLInputElement | null, editing: KeywordEditing) => {
  if (!field) return;
  field.focus();
  // The field of a phone shows the draft only once the editing starts.
  flushSync(editing.begin);
  field.select();
};

const viewport = window.visualViewport;

const subscribeToViewport = (onChange: () => void) => {
  viewport?.addEventListener('resize', onChange);
  viewport?.addEventListener('scroll', onChange);
  return () => {
    viewport?.removeEventListener('resize', onChange);
    viewport?.removeEventListener('scroll', onChange);
  };
};

/**
 * How much of the bottom of the window the keyboard of the system covers. The browser shrinks the
 * visual viewport for it, and leaves fixed elements where they were.
 */
export const useKeyboardInset = () =>
  useSyncExternalStore(subscribeToViewport, () =>
    viewport
      ? Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop))
      : 0,
  );
