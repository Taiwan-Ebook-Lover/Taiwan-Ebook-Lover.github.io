import { Select } from 'radix-ui';
import { MoonIcon, SunIcon, SystemIcon } from '@/components/icons';
import { useKeyboardOutline } from '@/hooks/useKeyboardOutline';
import { trackThemeChange } from '@/lib/analytics';
import { setThemePreference, type ThemePreference, useThemePreference } from '@/lib/theme';

const options = {
  system: { label: '跟隨系統', Icon: SystemIcon },
  light: { label: '淺色', Icon: SunIcon },
  dark: { label: '深色', Icon: MoonIcon },
};

/** The look of phase one, which the results page keeps until #192. Add a border color. */
export const boxLook = 'size-[2.5rem] rounded-sm border bg-surface text-lg text-text';

/** The round glass button of the home page. */
export const glassLook =
  'glass-button size-[36px] rounded-full text-[20px] outline-offset-2 outline-focus focus-visible:outline-2 md:size-[42px] md:text-[21px]';

interface ThemeSelectProps {
  /** The size, shape and colors of the button. */
  triggerClassName?: string;
}

const ThemeSelect = ({
  triggerClassName = `${boxLook} border-border hover:border-primary-hover data-[state=open]:border-primary-hover`,
}: ThemeSelectProps) => {
  const preference = useThemePreference();
  const { Icon } = options[preference];
  const { outlineClassName, onPointerUse } = useKeyboardOutline();

  const changeTheme = (next: ThemePreference) => {
    setThemePreference(next);
    trackThemeChange(next);
  };

  return (
    <Select.Root value={preference} onValueChange={changeTheme}>
      <Select.Trigger
        aria-label="外觀"
        onPointerDown={onPointerUse}
        className={`flex shrink-0 cursor-pointer items-center justify-center transition-colors ${triggerClassName}`}
      >
        <Icon className="size-[1em]" />
        <span className="sr-only">
          <Select.Value />
        </span>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          onPointerMove={onPointerUse}
          align="end"
          sideOffset={4}
          className="z-40 rounded-sm bg-surface py-[4px] text-text shadow-popup"
        >
          <Select.Viewport>
            {Object.entries(options).map(([value, { label, Icon: ItemIcon }]) => (
              <Select.Item
                key={value}
                value={value}
                className={`flex cursor-pointer items-center gap-[8px] px-[12px] py-[5px] data-highlighted:bg-page data-[state=checked]:bg-primary-soft data-[state=checked]:font-semibold ${outlineClassName}`}
              >
                <ItemIcon className="size-[1.15em]" />
                <Select.ItemText>{label}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
};

export default ThemeSelect;
