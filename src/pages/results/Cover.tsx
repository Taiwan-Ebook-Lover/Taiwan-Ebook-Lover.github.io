import { useState } from 'react';
import { BookIcon } from '@/components/icons';

interface CoverProps {
  src: string | undefined;
  width: number;
  height: number;
  loading: 'eager' | 'lazy';
  /** The size and the shape, which the placeholder keeps too. */
  className: string;
}

/**
 * The cover of a book. A cover that does not load, or that the bookstore does not give, leaves a
 * book in its place, at the same size (`missing` of the prototype); the rest of the row stays.
 */
const Cover = ({ src, className, ...props }: CoverProps) => {
  const [failedSrc, setFailedSrc] = useState<string>();

  if (!src || failedSrc === src) {
    return (
      <span
        aria-hidden="true"
        className={`cover-placeholder flex shrink-0 items-center justify-center text-text ${className}`}
      >
        <BookIcon className="size-[18px]" />
      </span>
    );
  }
  return (
    <img
      src={src}
      alt=""
      onError={() => setFailedSrc(src)}
      className={`results-cover ${className}`}
      {...props}
    />
  );
};

export default Cover;
