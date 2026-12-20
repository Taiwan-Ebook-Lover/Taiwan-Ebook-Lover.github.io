import { Popover } from 'radix-ui';
import { useState } from 'react';
import AppearanceOptions, { AppearanceIcon } from '@/components/AppearanceOptions';

/** The round glass button of the home page. */
const homeTriggerClassName =
  'glass-button appearance-button size-[36px] rounded-full text-[20px] outline-offset-2 outline-focus focus-visible:outline-2 md:size-[42px] md:text-[21px]';

interface AppearanceMenuProps {
  /** The size, shape and colors of the button. The results page keeps its own until #197. */
  triggerClassName?: string;
}

/**
 * The 外觀 button, with the icon of the preference, and the options and 提高對比 below it. The
 * focus stays in the menu until a choice or Escape closes it, and then goes back to the button.
 */
const AppearanceMenu = ({ triggerClassName = homeTriggerClassName }: AppearanceMenuProps) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Popover.Root open={isOpen} onOpenChange={setIsOpen} modal>
      <Popover.Trigger
        aria-label="外觀"
        className={`flex shrink-0 cursor-pointer items-center justify-center ${triggerClassName}`}
      >
        <AppearanceIcon className="size-[1em]" />
      </Popover.Trigger>
      <Popover.Portal>
        {/* Below the left of the button, and moved left to stay 16px inside a narrow window. */}
        <Popover.Content
          aria-label="外觀"
          align="start"
          sideOffset={9}
          collisionPadding={16}
          className="glass-menu-home z-40 w-[272px] max-w-[calc(100vw-32px)] rounded-[21px] p-[14px] outline-none md:w-[295px]"
        >
          <AppearanceOptions onChoose={() => setIsOpen(false)} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
};

export default AppearanceMenu;
