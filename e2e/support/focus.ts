import type { JSHandle, Page, PageScreenshotOptions } from '@playwright/test';
import { findOpenLayer, type Look, looks, setLook } from './pageStates';

export type FocusedElement = JSHandle<HTMLElement>;

/** Radix moves the focus in a timeout after the key press. This timeout runs after that one. */
export const pressKey = async (page: Page, key: string) => {
  await page.keyboard.press(key);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve))),
  );
};

export const focusedElement = (page: Page): Promise<FocusedElement> =>
  page.evaluateHandle(() => document.activeElement as HTMLElement);

/** Names an element in a failure message. */
export const describeElement = (element: FocusedElement) =>
  element.evaluate((node) => {
    const image = node.querySelector('img[alt]:not([alt=""])');
    const name = [
      node.getAttribute('aria-label'),
      node.textContent,
      node.closest('label')?.textContent,
      // A control with a label of its own elsewhere, such as the switch of 提高對比.
      node instanceof HTMLButtonElement ? node.labels[0]?.textContent : undefined,
      image?.getAttribute('alt'),
    ].find((text) => text?.trim());
    const role = node.getAttribute('role') ?? node.tagName.toLowerCase();
    return `${role}「${name?.trim().slice(0, 20) ?? ''}」`;
  });

/**
 * Finds what a visitor can use with the mouse at this moment. With a menu or a dialog open, that
 * is only what is inside of it. An element with its own `aria-hidden` is a shortcut for the
 * mouse, like the buttons that scroll the bookstore tabs.
 */
const findInteractive = async (page: Page) =>
  (await findOpenLayer(page)).evaluateHandle((layer) => {
    const selector = [
      'a[href], button, input, select, textarea, summary, [contenteditable], [tabindex="0"]',
      ...['button', 'link', 'checkbox', 'combobox', 'option', 'tab', 'radio'].map((r) => `[role=${r}]`),
    ].join();
    return [...layer.querySelectorAll<HTMLElement>(selector)].filter(
      (element) =>
        !element.matches(':disabled, [aria-hidden=true], [role=tablist], [role=radiogroup]') &&
        element.checkVisibility({ visibilityProperty: true }) &&
        element.getClientRects().length > 0,
    );
  });

/**
 * Moves the focus with the keyboard through everything that a visitor can use now, and calls
 * `onStop` at each element. Returns the elements that the keyboard does not get to.
 */
export const walkFocus = async (
  page: Page,
  onStop: (element: FocusedElement) => Promise<void>,
): Promise<string[]> => {
  const visited = await page.evaluateHandle(() => new Set<Element>());
  const interactive = [];
  const isMenu = (await page.getByRole('listbox').count()) > 0;
  let key = isMenu ? 'Home' : 'Tab';
  let hasPassedEnd = false;

  for (;;) {
    await pressKey(page, key);
    const element = await focusedElement(page);
    const { isNew, isPage, role } = await element.evaluate((node, visited) => {
      const isNew = !visited.has(node);
      visited.add(node);
      // The tabs of the sidebar are a vertical list.
      const isVertical =
        node.closest('[role=tablist]')?.getAttribute('aria-orientation') === 'vertical';
      const role = node.getAttribute('role');
      return {
        isNew,
        isPage: node === document.body,
        role: role === 'tab' && isVertical ? 'vertical tab' : role,
      };
    }, visited);

    if (isPage) {
      if (hasPassedEnd) break;
      // The end of the page, where it also shows what appears after scrolling, like the button that
      // goes back to the top. The next Tab starts again at the first element, and goes through the
      // page once more: the toolbar of the wide layout shows that button only after the first pass
      // scrolled down, and choosing a bookstore on the way scrolled back up.
      interactive.push(await findInteractive(page));
      hasPassedEnd = true;
      key = 'Tab';
    } else if (isNew) {
      await onStop(element);
      // The arrow keys move inside of a menu, a list of tabs and a group of options side by side.
      key =
        role === 'tab' || role === 'radio'
          ? 'ArrowRight'
          : role === 'option' || role === 'vertical tab'
            ? 'ArrowDown'
            : 'Tab';
    } else if (key === 'ArrowRight' || (key === 'ArrowDown' && role === 'vertical tab')) {
      // Back at the first tab or option, after all of the others.
      key = 'Tab';
    } else if (!hasPassedEnd || key !== 'Tab') {
      // Around a dialog, or past the last option of a menu.
      break;
    }
  }

  interactive.push(await findInteractive(page));
  const unreached = new Set<string>();
  for (const elements of interactive) {
    const missed = await elements.evaluateHandle(
      (elements, visited) => elements.filter((element) => !visited.has(element)),
      visited,
    );
    for (const element of (await missed.getProperties()).values()) {
      unreached.add(await describeElement(element as FocusedElement));
    }
  }
  return [...unreached];
};

/**
 * The contrasts of the focused elements so far, by their screenshot in the light theme. The header
 * looks the same in most states, and then its elements need no second measurement. An element
 * that lost its focus style has another screenshot, so it is always measured.
 */
const contrastsByScreenshot = new Map<string, Record<Look, number>>();

const screenshot = async (page: Page, clip: PageScreenshotOptions['clip']) =>
  (await page.screenshot({ clip })).toString('base64');

/**
 * Measures how well the focus on an element can be seen, as the contrast between the same pixels
 * with and without the focus. Returns the contrast that pixels for a line of 1 pixel around half
 * of the element reach, or 1 when nothing changes. It looks at what is on the screen, so a focus
 * style that is cut off or covered does not count. Measures every look at once, because moving
 * through a page takes longer than changing its colors.
 */
export const measureFocusContrast = async (
  page: Page,
  element: FocusedElement,
): Promise<Record<Look, number>> => {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('The page has no fixed viewport.');
  const { clip, length } = await element.evaluate((node, viewport) => {
    const box = node.getBoundingClientRect();
    // The search field shows its focus on the form around it. For the search button, a change of
    // the form does not count, because it does not tell the button from the field.
    const margin = node.matches('input') ? 24 : 4;
    const edges = (margin: number) => {
      const left = Math.max(0, Math.floor(box.left - margin));
      const top = Math.max(0, Math.floor(box.top - margin));
      return {
        x: left,
        y: top,
        width: Math.min(viewport.width, Math.ceil(box.right + margin)) - left,
        height: Math.min(viewport.height, Math.ceil(box.bottom + margin)) - top,
      };
    };
    const visible = edges(0);
    return { clip: edges(margin), length: visible.width + visible.height };
  }, viewport);

  // Outside of the window, so there is nothing to see.
  if (clip.width <= 0 || clip.height <= 0) {
    return Object.fromEntries(looks.map((look) => [look, 1])) as Record<Look, number>;
  }

  await setLook(page, 'light');
  const focusedInLight = await screenshot(page, clip);
  const known = contrastsByScreenshot.get(focusedInLight);
  if (known) return known;

  const focused = new Map<Look, string>([['light', focusedInLight]]);
  for (const look of looks.slice(1)) {
    await setLook(page, look);
    focused.set(look, await screenshot(page, clip));
  }
  await element.evaluate((node) => node.blur());
  const contrasts = {} as Record<Look, number>;
  for (const look of looks.toReversed()) {
    await setLook(page, look);
    contrasts[look] = await compare(page, [focused.get(look) ?? '', await screenshot(page, clip)], length);
  }
  await element.evaluate((node) => node.focus({ preventScroll: true }));

  contrastsByScreenshot.set(focusedInLight, contrasts);
  return contrasts;
};

/** The contrast that `length` pixels reach between the two screenshots. */
const compare = (page: Page, screenshots: string[], length: number) =>
  page.evaluate(
    async ({ screenshots, length }) => {
      const [before, after] = await Promise.all(
        screenshots.map(async (png) => {
          const image = new Image();
          image.src = `data:image/png;base64,${png}`;
          await image.decode();
          const canvas = new OffscreenCanvas(image.width, image.height);
          const context = canvas.getContext('2d');
          if (!context) throw new Error('The browser has no canvas.');
          context.drawImage(image, 0, 0);
          return context.getImageData(0, 0, image.width, image.height).data;
        }),
      );
      // https://www.w3.org/TR/WCAG22/#dfn-relative-luminance
      const linear = (value: number) =>
        value <= 10 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4;
      const luminance = (pixels: Uint8ClampedArray, index: number) =>
        0.2126 * linear(pixels[index]) +
        0.7152 * linear(pixels[index + 1]) +
        0.0722 * linear(pixels[index + 2]);

      const contrasts: number[] = [];
      for (let index = 0; index < before.length; index += 4) {
        const a = luminance(before, index);
        const b = luminance(after, index);
        if (a !== b) contrasts.push((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
      }
      return contrasts.sort((a, b) => b - a)[Math.ceil(length)] ?? 1;
    },
    { screenshots, length },
  );

/**
 * Scrolls the element to the top edge of the window, leaves it with the Tab key, and goes back.
 * The browser does not scroll to an element that is in the window, even when something covers it.
 * Returns whether the element is still covered after that.
 */
export const isCoveredAfterScroll = async (page: Page, element: FocusedElement) => {
  await element.evaluate((node) => window.scrollBy(0, node.getBoundingClientRect().top - 2));
  await pressKey(page, 'Tab');
  await pressKey(page, 'Shift+Tab');
  return element.evaluate((node) => {
    if (document.activeElement !== node) return true;
    const { left, right, top, bottom } = node.getBoundingClientRect();
    const isOnTop = (x: number, y: number) => {
      const front = document.elementFromPoint(x, y);
      return !!front && (node.contains(front) || front.contains(node));
    };
    // An element that is higher than the window cannot be free from edge to edge.
    if (bottom - top > innerHeight / 2) return !isOnTop((left + right) / 2, innerHeight / 2);
    const middle = (left + Math.min(right, innerWidth)) / 2;
    return ![top + 1, (top + bottom) / 2, bottom - 1].every((y) => isOnTop(middle, y));
  });
};
