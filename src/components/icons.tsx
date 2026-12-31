import type { SVGProps } from 'react';

/**
 * The line icons of the phase two prototype, drawn from its own SVG paths, so that they match it
 * exactly. They take the color of the text. Brand icons, such as X and GitHub, come from Font
 * Awesome.
 */

type IconProps = SVGProps<SVGSVGElement>;

const LineIcon = ({ strokeWidth = 1.9, children, ...props }: IconProps) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
    {...props}
  >
    {children}
  </svg>
);

export const SearchIcon = (props: IconProps) => (
  <LineIcon {...props}>
    <path d="M17 10a7 7 0 1 0 0 .1M15 15l6 6" />
  </LineIcon>
);

/** 篩選書店: two lines, each with a knob. */
export const FilterIcon = (props: IconProps) => (
  <LineIcon {...props}>
    <path d="M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1 0-.1M17 17a2 2 0 1 1 0-.1" />
  </LineIcon>
);

/** 排序: an arrow down beside lines that get shorter. */
export const SortIcon = (props: IconProps) => (
  <LineIcon {...props}>
    <path d="M6 4v16m-4-4 4 4 4-4M12 6h10m-10 5h7m-7 5h4" />
  </LineIcon>
);

/** 查看支援書店: a shop with an awning. */
export const StoreIcon = (props: IconProps) => (
  <LineIcon {...props}>
    <path d="M4 13v8h16v-8M2 10l2-7h16l2 7q-2.5 5-5 0-2.5 5-5 0-2.5 5-5 0-2.5 5-5 0M10 21v-6h4v6" />
  </LineIcon>
);

export const ChevronDownIcon = (props: IconProps) => (
  <LineIcon {...props}>
    <path d="M6 9l6 6 6-6" />
  </LineIcon>
);

export const ChevronRightIcon = (props: IconProps) => (
  <LineIcon {...props}>
    <path d="M9 6l6 6-6 6" />
  </LineIcon>
);

/** 淺色. */
export const SunIcon = (props: IconProps) => (
  <LineIcon strokeWidth={1.8} {...props}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
  </LineIcon>
);

/** 深色. */
export const MoonIcon = (props: IconProps) => (
  <LineIcon strokeWidth={1.8} {...props}>
    <path d="M20.9 14.1A9.2 9.2 0 0 1 9.9 3a9.2 9.2 0 1 0 11 11.1Z" />
  </LineIcon>
);

/** 跟隨系統. */
export const SystemIcon = (props: IconProps) => (
  <LineIcon strokeWidth={1.8} {...props}>
    <rect x="2.5" y="4" width="19" height="13" rx="2.5" />
    <path d="M12 17v3m-4 0h8" />
  </LineIcon>
);

/** The X logo of the prototype. */
export const XLogo = (props: IconProps) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
    <path d="M18.9 2H22l-7 8 8.2 12h-6.4l-5-7.1L5.6 22H2.4l8-9.2L2.4 2H9l4.5 6.4zM7.8 3.8H5.9l12 16.4h1.9z" />
  </svg>
);

/** Shows or hides the sidebar of the results page. */
export const SidebarIcon = (props: IconProps) => (
  <LineIcon strokeWidth={1.8} {...props}>
    <path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M9 4v16M5 8h1m-1 4h1" />
  </LineIcon>
);

/** A link that opens another site: a book at its bookstore, or the bookstore itself. */
export const ExternalIcon = (props: IconProps) => (
  <LineIcon {...props}>
    <path d="M6 18 18 6M7 6h11v11" />
  </LineIcon>
);

/** 回到頁首: an arrow up to a line. */
export const BackToTopIcon = (props: IconProps) => (
  <LineIcon strokeWidth={1.8} {...props}>
    <path d="M4 3h16M12 21V6M5.5 12.5 12 6l6.5 6.5" />
  </LineIcon>
);

/** 分享: an arrow up out of a box. */
export const ShareIcon = (props: IconProps) => (
  <LineIcon strokeWidth={1.8} {...props}>
    <path d="M12 15V2M7 7l5-5 5 5M6 10H4v11h16V10h-2" />
  </LineIcon>
);

/** 下載 App: an open book. */
export const BookIcon = (props: IconProps) => (
  <LineIcon strokeWidth={1.8} {...props}>
    <path d="M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2V21" />
  </LineIcon>
);

/** 最近搜尋. */
export const ClockIcon = (props: IconProps) => (
  <LineIcon {...props}>
    <path d="M22 12a10 10 0 1 0 0 .1M12 6v6l3 2" />
  </LineIcon>
);

/** 關閉 of a dialog. */
export const CloseIcon = (props: IconProps) => (
  <LineIcon {...props}>
    <path d="M6 6l12 12M6 18 18 6" />
  </LineIcon>
);

/** The mark of a checked checkbox. */
export const CheckIcon = (props: IconProps) => (
  <LineIcon {...props}>
    <path d="M5 12l5 5L20 7" />
  </LineIcon>
);

/** A bookstore that is out of service: a padlock, drawn without round ends as in the prototype. */
export const LockIcon = (props: IconProps) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden {...props}>
    <rect x="5" y="10" width="14" height="11" rx="2" />
    <path d="M8 10V7a4 4 0 1 1 8 0v3" />
  </svg>
);

/** 更多操作: three dots, drawn as round ends of short lines. */
export const MoreIcon = (props: IconProps) => (
  <LineIcon strokeWidth={3.4} {...props}>
    <path d="M5 12h.1m6.9 0h.1m6.9 0h.1" />
  </LineIcon>
);

/** 搜尋失敗 and the notice of a partial failure: an exclamation mark in a circle. */
export const AlertIcon = (props: IconProps) => (
  <LineIcon strokeWidth={1.8} {...props}>
    <path d="M12 7v6m0 4v.1M22 12a10 10 0 1 1 0-.1" />
  </LineIcon>
);

/** 找不到這筆搜尋紀錄: a link. */
export const LinkIcon = (props: IconProps) => (
  <LineIcon strokeWidth={1.8} {...props}>
    <path d="M9 15l6-6M7 11l-2 2a4.3 4.3 0 0 0 6 6l2-2m-2-10 2-2a4.3 4.3 0 0 1 6 6l-2 2" />
  </LineIcon>
);

/**
 * A bookstore that failed: the orange triangle of the prototype, in its own colors on any
 * background. In a list it is the only sign of the failure, so there it has a name.
 */
export const WarningIcon = ({ label, ...props }: IconProps & { label?: string }) => (
  <svg
    role={label ? 'img' : undefined}
    aria-label={label}
    aria-hidden={!label}
    viewBox="0 0 24 24"
    {...props}
  >
    <path className="fill-warning-mark" d="M10 3Q12 0 14 3L23 19Q24 22 21 22H3Q0 22 1 19Z" />
    <path
      className="stroke-on-warning-mark"
      strokeWidth={2.4}
      strokeLinecap="round"
      d="M12 8v5m0 4v.1"
    />
  </svg>
);
