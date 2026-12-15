import { faCircleHalfStroke, faMoon, faSun } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Select } from 'radix-ui';
import { useState } from 'react';
import { getThemePreference, setThemePreference, type ThemePreference } from '@/lib/theme';

const options = {
  system: { label: '跟隨系統', icon: faCircleHalfStroke },
  light: { label: '淺色', icon: faSun },
  dark: { label: '深色', icon: faMoon },
};

const ThemeSelect = () => {
  const [preference, setPreference] = useState(getThemePreference);

  const handleChange = (next: ThemePreference) => {
    setThemePreference(next);
    setPreference(next);
  };

  return (
    <Select.Root value={preference} onValueChange={handleChange}>
      <Select.Trigger
        aria-label="外觀"
        className="flex size-[2.5rem] shrink-0 cursor-pointer items-center justify-center rounded-sm border border-border bg-surface text-lg text-text transition-colors hover:border-primary-hover data-[state=open]:border-primary-hover"
      >
        <FontAwesomeIcon icon={options[preference].icon} />
        <span className="sr-only">
          <Select.Value />
        </span>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          align="end"
          sideOffset={4}
          className="z-40 rounded-sm bg-surface py-[4px] text-text shadow-popup"
        >
          <Select.Viewport>
            {Object.entries(options).map(([value, { label, icon }]) => (
              <Select.Item
                key={value}
                value={value}
                className="flex cursor-pointer items-center gap-[8px] px-[12px] py-[5px] outline-none data-highlighted:bg-page data-[state=checked]:bg-primary-soft data-[state=checked]:font-semibold"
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
