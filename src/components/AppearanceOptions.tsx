import { Switch, ToggleGroup } from 'radix-ui';
import { useId } from 'react';
import { MoonIcon, SunIcon, SystemIcon } from '@/components/icons';
import { trackContrastChange, trackThemeChange } from '@/lib/analytics';
import { setContrast, useContrast } from '@/lib/contrast';
import {
  getThemePreference,
  setThemePreference,
  type ThemePreference,
  useThemePreference,
} from '@/lib/theme';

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
 * 提高對比, a switch of its own below the options, so that it goes with each of them. The system
 * turns it on while the visitor has not chosen (ADR 0014). It leaves the menu open, so that the
 * visitor sees the change.
 */
const ContrastSwitch = () => {
  const contrast = useContrast();
  const switchId = useId();

  const change = (isOn: boolean) => {
    const next = isOn ? 'more' : 'normal';
    setContrast(next);
    trackContrastChange(next, getThemePreference());
  };

  return (
    <div className="menu-divider mt-[12px] flex items-center justify-between gap-[12px] border-t px-[4px] pt-[11px]">
      <label htmlFor={switchId} className="cursor-pointer font-semibold">
        提高對比
      </label>
      {/*
       * The focus takes the color of the menu's text, not the focus color of the prototype: the
       * switch is how a visitor gets higher contrast, so it has to be seen in the default look.
       */}
      <Switch.Root
        id={switchId}
        checked={contrast === 'more'}
        onCheckedChange={change}
        className="contrast-switch flex h-[26px] w-[44px] shrink-0 cursor-pointer items-center rounded-full p-[3px] outline-offset-2 outline-(--color-menu-text) focus-visible:outline-2"
      >
        <Switch.Thumb className="contrast-switch-knob block size-[20px] rounded-full transition-transform motion-reduce:transition-none data-[state=checked]:translate-x-[18px]" />
      </Switch.Root>
    </div>
  );
};

/**
 * 外觀 and its three options side by side, the chosen one green, and 提高對比 below them. The arrow
 * keys move between the options, and Enter or Space chooses one. The home page shows it in a menu,
 * and the results page in its panel of more actions.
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
      <ContrastSwitch />
    </div>
  );
};

export default AppearanceOptions;
