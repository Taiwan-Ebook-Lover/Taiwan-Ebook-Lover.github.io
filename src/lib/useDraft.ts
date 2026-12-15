import { useState } from 'react';

/** State that a visitor edits. It starts over from `source` every time `source` changes. */
export const useDraft = <T>(source: T) => {
  const [draft, setDraft] = useState(source);
  const [lastSource, setLastSource] = useState(source);

  // `String` compares lists of ids by content, and tells an empty list from `undefined`.
  if (String(source) !== String(lastSource)) {
    setLastSource(source);
    setDraft(source);
  }
  return [draft, setDraft] as const;
};
