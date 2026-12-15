import { createContext, useContext } from 'react';

export type ToastKind = 'warning' | 'success';

export const ToastContext = createContext<(text: string, kind?: ToastKind) => void>(() => {});

/** Returns a function that shows a short message at the top of the page, a warning by default. */
export const useToast = () => useContext(ToastContext);
