import { ToggleGroup } from 'radix-ui';
import { useId } from 'react';
import { MoonIcon, SunIcon, SystemIcon } from '@/components/icons';
import { trackThemeChange } from '@/lib/analytics';
import { setThemePreference, type ThemePreference, useThemePreference } from '@/lib/theme';

/** In the order of the prototype. */
const appearances = {
  light: { label: '淺色', Icon: SunIcon },
  dark: { label: '深色', Icon: MoonIcon },
  system: { label: '跟隨系統', Icon: SystemIcon },
} satisfies Record<ThemePreference, unknown>;

const isPreference = (value: string): value is ThemePreference => value in appearances;

/** The icon of the preference: a sun, a moon or a screen. */
export const AppearanceIcon = ({ className }: { className?: string }) => {
  const { Icon } = appearances[useThemePreference()];
  return <Icon className={className} />;
};

interface AppearanceOptionsProps {
  /** After a choice, also of the option that is already chosen. */
  onChoose?: () => void;
}

/**
 * 外觀 and its three options side by side, the chosen one green. The arrow keys move between the
 * options, and Enter or Space chooses one. The home page shows it in a menu, and the results page
 * in its panel of more actions.
 */
const AppearanceOptions = ({ onChoose }: AppearanceOptionsProps) => {
  const preference = useThemePreference();
  const titleId = useId();

  // A click on the chosen option turns it off, with an empty value, and keeps the preference.
  const choose = (value: string) => {
    if (isPreference(value) && value !== preference) {
      setThemePreference(value);
      trackThemeChange(value);
    }
    onChoose?.();
  };

  return (
    <div className="text-[14px] font-[550]">
      <div id={titleId} className="px-[4px] pb-[9px] font-semibold">
        外觀
      </div>
      <ToggleGroup.Root
        type="single"
        value={preference}
        onValueChange={choose}
        aria-labelledby={titleId}
        className="appearance-set flex gap-[3px] rounded-[15px] p-[3px]"
      >
        {Object.entries(appearances).map(([value, { label, Icon }]) => (
          <ToggleGroup.Item
            key={value}
            value={value}
            className="appearance-option flex h-[57px] flex-1 cursor-pointer flex-col items-center justify-center gap-[4px] rounded-[12px] text-[13px] outline-offset-0 outline-focus focus-visible:outline-2"
          >
            <Icon className="size-[21px] shrink-0" />
            {label}
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
    </div>
  );
};

export default AppearanceOptions;
