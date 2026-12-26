import type { ComponentProps, ComponentType, SVGProps } from 'react';
import { homeOptionAppliedClassName, homeOptionClassName } from '@/components/glass';
import { ChevronDownIcon } from '@/components/icons';

interface HomeOptionProps extends ComponentProps<'button'> {
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** What the button sets. Screen readers read it before the text, such as 排序方式：綜合排序. */
  label: string;
  /** The setting is not the default, so the button shows it with a tint. */
  isApplied: boolean;
  /** The setting, or the label itself while the setting is the default and says nothing more. */
  children: string;
}

/** 篩選書店 or the order below the search field, which opens its dialog and shows the setting. */
const HomeOption = ({ Icon, label, isApplied, children, ...props }: HomeOptionProps) => (
  <button
    type="button"
    {...props}
    aria-label={children === label ? undefined : `${label}：${children}`}
    className={`${homeOptionClassName} ${isApplied ? homeOptionAppliedClassName : ''}`}
  >
    <Icon className="size-[1.22em] shrink-0" />
    {children}
    <ChevronDownIcon className="size-[14px] shrink-0 md:ml-[4px] md:size-[16px]" />
  </button>
);

export default HomeOption;
