import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ToastProvider } from '@/components/Toast';
import { createPageViewTracker, describeVisitor } from '@/lib/analytics';
import { reportError } from '@/lib/monitoring';
import { queryClient } from '@/lib/queryClient';
import { loadAllParts } from '@/lib/siteParts';
// Follows a change of the system's contrast setting, also before the visitor opens 外觀.
import '@/lib/contrast';
import { getThemePreference } from '@/lib/theme';
import { router } from '@/router';
import '@/index.css';

const root = document.getElementById('root');
if (!root) throw new Error('The page has no element with the id "root".');

describeVisitor(getThemePreference());
router.subscribe('onResolved', createPageViewTracker());

createRoot(root, {
  // React passes every other error to `window`, where Sentry finds it.
  onCaughtError: (error) => {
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

void loadAllParts();
