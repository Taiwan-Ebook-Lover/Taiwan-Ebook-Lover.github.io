import { faCircleCheck } from '@fortawesome/free-solid-svg-icons/faCircleCheck';
import { faCircleExclamation } from '@fortawesome/free-solid-svg-icons/faCircleExclamation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { type ReactNode, useCallback, useRef, useState } from 'react';
import { ToastContext, type ToastKind } from '@/lib/toast';

const visibleMs = 3000;

const icons = {
  warning: { icon: faCircleExclamation, className: 'text-warning' },
  success: { icon: faCircleCheck, className: 'text-success' },
};

// Radix Toast announces a message by rendering its text a second time. This region is
// always present, so screen readers announce the visible text itself.
export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [message, setMessage] = useState<{ text: string; kind: ToastKind } | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const showToast = useCallback((text: string, kind: ToastKind = 'warning') => {
    setMessage({ text, kind });
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setMessage(null), visibleMs);
  }, []);

  return (
    <ToastContext value={showToast}>
      {children}
      <div
        role="status"
        // An open dialog hides the rest of the page from screen readers, except for `aria-live`.
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-2 z-50 flex justify-center p-2"
      >
        {message && (
          <p className="rounded-sm bg-surface px-4 py-2.5 shadow-popup">
            <FontAwesomeIcon
              icon={icons[message.kind].icon}
              className={`mr-2 ${icons[message.kind].className}`}
            />
            {message.text}
          </p>
        )}
      </div>
    </ToastContext>
  );
};
