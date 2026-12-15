import { faCircleExclamation } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { ToastContext } from '@/lib/toast';

const visibleMs = 3000;

// Radix Toast announces a message by rendering its text a second time. This region is
// always present, so screen readers announce the visible text itself.
export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [message, setMessage] = useState<{ text: string } | null>(null);
  const showToast = useCallback((text: string) => setMessage({ text }), []);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), visibleMs);
    return () => clearTimeout(timer);
  }, [message]);

  return (
    <ToastContext value={showToast}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 top-2 z-50 flex justify-center p-2"
      >
        {message && (
          <p className="rounded-sm bg-surface px-4 py-2.5 shadow-popup">
            <FontAwesomeIcon icon={faCircleExclamation} className="mr-2 text-warning" />
            {message.text}
          </p>
        )}
      </div>
    </ToastContext>
  );
};
