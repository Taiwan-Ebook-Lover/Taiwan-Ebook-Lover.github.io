import { useState } from 'react';

/**
 * State that a visitor edits. It starts over from `source` every time `source` changes, which
 * `isSame` decides.
 */
export const useDraft = <T>(source: T, isSame: (a: T, b: T) => boolean = Object.is) => {
  const [draft, setDraft] = useState(source);
  const [lastSource, setLastSource] = useState(source);

  if (!isSame(source, lastSource)) {
    setLastSource(source);
    setDraft(source);
  }
  return [draft, setDraft] as const;
};
