import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ToastProvider } from '@/components/Toast';
import { reportError } from '@/lib/monitoring';
import { queryClient } from '@/lib/queryClient';
import { router } from '@/router';
import '@/index.css';

createRoot(document.getElementById('root')!, {
  // React passes every other error to `window`, where Sentry finds it.
  onCaughtError: (error) => {
    // eslint-disable-next-line no-console
    console.error(error);
    reportError(error);
  },
}).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>,
);
