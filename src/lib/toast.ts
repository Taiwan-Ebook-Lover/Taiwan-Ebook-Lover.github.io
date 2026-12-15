import { createContext, useContext } from 'react';

export const ToastContext = createContext<(text: string) => void>(() => {});

/** Returns a function that shows a short warning at the top of the page. */
export const useToast = () => useContext(ToastContext);
