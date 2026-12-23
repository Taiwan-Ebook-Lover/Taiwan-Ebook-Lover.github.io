import type { ReactNode } from 'react';
import AppearanceMenu from '@/components/AppearanceMenu';
import { GetAppDialog } from '@/components/GetApp';
import { BookIcon, ShareIcon } from '@/components/icons';
import { track } from '@/lib/analytics';
import ShareButton from './ShareButton';
import { wideToolClassName, wideToolShape } from './toolStyles';

/** A tool after the first one, with a line before it. */
const nextToolClassName = `toolbar-divider ${wideToolClassName}`;

const iconClassName = 'size-[20px] shrink-0';

interface ToolbarToolsProps {
  /** 篩選與排序, the first tool. */
  children: ReactNode;
  /** Sharing needs the results, so the tool waits for them. */
  canShare: boolean;
}

/**
 * The tools of the wide toolbar in one glass capsule: 篩選與排序, and until #197 replaces them with ⋯,
 * sharing, the appearance and the apps.
 */
const ToolbarTools = ({ children, canShare }: ToolbarToolsProps) => (
  <div className="glass-toolbar flex h-[44px] shrink-0 items-center rounded-[30px] px-[1px]">
    {children}
    {canShare && (
      <ShareButton className={nextToolClassName}>
        <ShareIcon className={iconClassName} />
        <span className="sr-only">分享</span>
      </ShareButton>
    )}
    {/* The icon of the theme is as large as the text. */}
    <AppearanceMenu triggerClassName={`toolbar-divider ${wideToolShape} text-[20px]`} />
    <GetAppDialog
      trigger={
        <button
          type="button"
          onClick={() => track('open_get_app', {})}
          className={nextToolClassName}
        >
          <BookIcon className={iconClassName} />
          <span className="sr-only">下載 App</span>
        </button>
      }
    />
  </div>
);

export default ToolbarTools;
