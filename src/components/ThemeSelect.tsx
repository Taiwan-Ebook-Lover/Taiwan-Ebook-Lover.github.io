import { faCircleHalfStroke } from '@fortawesome/free-solid-svg-icons/faCircleHalfStroke';
import { faMoon } from '@fortawesome/free-solid-svg-icons/faMoon';
import { faSun } from '@fortawesome/free-solid-svg-icons/faSun';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Select } from 'radix-ui';
import { useKeyboardOutline } from '@/hooks/useKeyboardOutline';
import { trackThemeChange } from '@/lib/analytics';
import { setThemePreference, type ThemePreference, useThemePreference } from '@/lib/theme';

const options = {
  system: { label: '跟隨系統', icon: faCircleHalfStroke },
  light: { label: '淺色', icon: faSun },
  dark: { label: '深色', icon: faMoon },
};

interface ThemeSelectProps {
  triggerClassName?: string;
}

const ThemeSelect = ({
  triggerClassName = 'border-border hover:border-primary-hover data-[state=open]:border-primary-hover',
}: ThemeSelectProps) => {
  const preference = useThemePreference();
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
        className={`flex size-[2.5rem] shrink-0 cursor-pointer items-center justify-center rounded-sm border bg-surface text-lg text-text transition-colors ${triggerClassName}`}
      >
        <FontAwesomeIcon icon={options[preference].icon} />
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
            {Object.entries(options).map(([value, { label, icon }]) => (
              <Select.Item
                key={value}
                value={value}
                className={`flex cursor-pointer items-center gap-[8px] px-[12px] py-[5px] data-highlighted:bg-page data-[state=checked]:bg-primary-soft data-[state=checked]:font-semibold ${outlineClassName}`}
              >
                <FontAwesomeIcon icon={icon} />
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
