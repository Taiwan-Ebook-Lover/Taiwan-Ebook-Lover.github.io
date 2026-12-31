import { parseUrl } from '@/lib/parseUrl';
import type { Contrast } from '@/lib/contrast';
import type { ThemePreference } from '@/lib/theme';

/**
 * Where a visitor started a search. `link` is an address that already holds the search, and `retry`
 * the 重試 of a search that could not run.
 */
export type SearchOrigin = 'home' | 'results_bar' | 'link' | 'retry';

type OrderName = 'default' | 'priceAsc' | 'priceDesc';

/** The address of another site that a click opens. Analytics has its own reports for these. */
interface Outbound {
  link_url: string;
  link_domain: string;
  outbound: true;
}

/** The parameters of every event. docs/analytics.md says what each one counts. */
interface Events {
  page_view: { page_location: string; page_referrer: string; page_title: string };
  search: {
    search_term: string;
    search_origin: SearchOrigin;
    bookstore_filter: 'all' | 'some';
    bookstore_count?: number;
    order: OrderName;
  };
  view_search_results: {
    search_term: string;
    result_count: number;
    bookstore_count: number;
    failed_bookstore_count: number;
  };
  search_error: { search_term: string };
  /** `tab` is the bookstore that is searched again, or `all` for every one that failed. */
  retry_bookstores: { tab: string; bookstore_count: number };
  click_book: Outbound & {
    bookstore_id: string;
    bookstore_name: string;
    /** The place of the book in the list, from 1. */
    position: number;
    tab: string;
    has_price: boolean;
  };
  select_bookstore_tab: { tab: string };
  change_order: { order: OrderName };
  filter_bookstores: { bookstore_filter: 'all' | 'some'; bookstore_count?: number };
  view_supported_bookstores: object;
  click_bookstore_website: Outbound & { bookstore_id: string; bookstore_name: string };
  click_github: Outbound;
  click_x: Outbound;
  open_get_app: object;
  click_app_store: Outbound;
  click_google_play: Outbound;
  click_logo: object;
  share: { method: string; content_type: 'search_results' };
  change_theme: { theme_preference: ThemePreference };
  change_contrast: { contrast: Contrast };
  back_to_top: object;
  toggle_sidebar: { sidebar: 'collapsed' | 'expanded' };
  open_bookstore_switcher: object;
}

declare global {
  interface Window {
    /** Defined in index.html. Without VITE_GTAG_ID it only fills a list that nothing reads. */
    gtag: (...command: unknown[]) => void;
  }
}

const gtag: Window['gtag'] = (...command) => window.gtag(...command);

const inAppBrowsers: Array<[name: string, userAgent: RegExp]> = [
  ['facebook', /FBAN|FBAV|FB_IAB/],
  ['instagram', /Instagram/],
  ['threads', /Barcelona/],
  ['line', /\bLine\//],
  ['wechat', /MicroMessenger/],
  ['x', /Twitter/],
  ['linkedin', /LinkedInApp/],
  ['tiktok', /musical_ly|BytedanceWebview|TikTok/],
  ['telegram', /Telegram/],
  // An Android WebView, and an iOS one, which leaves out the name of Safari.
  ['other', /; wv\)|(iPhone|iPad|iPod)(?!.*Safari\/)/],
];

/** How the site is opened: installed as an app, inside another app, or in a browser. */
export const detectSurface = (userAgent: string, isStandalone: boolean): Record<string, string> => {
  if (isStandalone) return { app_surface: 'pwa' };
  const inApp = inAppBrowsers.find(([, pattern]) => pattern.test(userAgent));
  return inApp ? { app_surface: 'in_app', in_app_browser: inApp[0] } : { app_surface: 'browser' };
};

const setUserProperties = (properties: Record<string, string>) =>
  gtag('set', 'user_properties', properties);

export const track = <Name extends keyof Events>(name: Name, parameters: Events[Name]) =>
  gtag('event', name, {
    content_group: window.location.pathname === '/' ? 'home' : 'results',
    ...parameters,
  });

export const outbound = (address: string): Outbound => ({
  link_url: address,
  link_domain: parseUrl(address)?.hostname ?? '',
  outbound: true,
});

export const orderName = (order: string | undefined): OrderName =>
  order === 'priceAsc' || order === 'priceDesc' ? order : 'default';

export const filterParameters = (selection: string[] | undefined) =>
  selection
    ? { bookstore_filter: 'some' as const, bookstore_count: selection.length }
    : { bookstore_filter: 'all' as const };

/** Tells Analytics about the visitor's setup. The properties go with every later event. */
export const describeVisitor = (themePreference: ThemePreference) => {
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    ('standalone' in navigator && navigator.standalone === true);
  setUserProperties({
    ...detectSurface(navigator.userAgent, isStandalone),
    theme_preference: themePreference,
    // What the visitor sees, also when the preference follows the system.
    theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
    // Also when the system turned it on.
    contrast: document.documentElement.dataset.contrast === 'more' ? 'more' : 'normal',
  });
};

export const trackThemeChange = (themePreference: ThemePreference) => {
  describeVisitor(themePreference);
  track('change_theme', { theme_preference: themePreference });
};

export const trackContrastChange = (contrast: Contrast, themePreference: ThemePreference) => {
  describeVisitor(themePreference);
  track('change_contrast', { contrast });
};

interface Navigation {
  fromLocation?: unknown;
  pathChanged: boolean;
}

/**
 * Counts one page view for each page a visitor opens. The site sends these itself, because
 * the automatic ones count a search twice: once for the temporary address while it runs and
 * once for the address of its record. A new order of the same results is not a new page.
 */
export const createPageViewTracker = () => {
  let previousAddress = document.referrer;
  return ({ fromLocation, pathChanged }: Navigation) => {
    if (fromLocation && !pathChanged) return;
    const address = window.location.href;
    track('page_view', {
      page_location: address,
      page_referrer: previousAddress,
      page_title: document.title,
    });
    previousAddress = address;
  };
};
