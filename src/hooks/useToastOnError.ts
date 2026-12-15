import { useEffect } from 'react';
import { useToast } from '@/lib/toast';

/**
 * Shows a toast when a query fails while this component is on the page. A query runs outside of
 * React and reports no event to the component that uses it, so this watches its state.
 */
export const useToastOnError = (isError: boolean, text: string) => {
  const showToast = useToast();

  useEffect(() => {
    if (isError) showToast(text);
  }, [isError, text, showToast]);
};
