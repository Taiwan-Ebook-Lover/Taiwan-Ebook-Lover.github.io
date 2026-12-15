import type { Page } from '@playwright/test';
import { pageStates, stopMotion } from './support/pageStates';
import { expect, test } from './support/test';

/** WCAG 1.4.10 asks for 320 pixels, which is a window of 1280 pixels at a zoom of 400%. */
const narrow = { width: 320, height: 568 };

/**
 * Lists what does not fit in the width of the window: an area that scrolls sideways, content that
 * is cut off, and content on top of other content. With a menu or a dialog open, it looks only at
 * what is inside of it.
 *
 * The list of bookstore tabs may scroll sideways. It has buttons for that, and the arrow keys
 * reach every tab. A book title or description that ends in an ellipsis is shortened on purpose
 * at every width.
 */
const findMisfits = (page: Page) =>
  page.evaluate(() => {
    interface Item {
      element: Element;
      name: string;
      box: DOMRect;
    }
    const layers = document.querySelectorAll('[role=dialog], [role=listbox]');
    const scope = [...layers].at(-1) ?? document.body;
    const misfits = new Set<string>();

    const isShown = (element: Element) =>
      element.checkVisibility({ visibilityProperty: true }) &&
      !element.closest('.sr-only, [aria-hidden=true]');
    const quote = (text: string | null | undefined) => `「${text?.trim().slice(0, 20) ?? ''}」`;

    const items: Item[] = [];
    const texts = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const { currentNode: text } = texts;
      const element = text.parentElement;
      if (!element || !text.textContent?.trim() || !isShown(element)) continue;
      const range = document.createRange();
      range.selectNodeContents(text);
      const name = quote(text.textContent);
      items.push(...[...range.getClientRects()].map((box) => ({ element, name, box })));
    }
    for (const element of scope.querySelectorAll('a, button, input, img')) {
      const box = element.getBoundingClientRect();
      if (!isShown(element) || !box.width) continue;
      const label = element.getAttribute('aria-label') ?? element.getAttribute('alt');
      const name = `${element.tagName.toLowerCase()}${quote(label ?? element.textContent)}`;
      items.push({ element, name, box });
    }

    const { scrollWidth } = document.documentElement;
    if (scrollWidth > innerWidth) misfits.add(`頁面寬 ${scrollWidth}px，要橫向捲動`);
    for (const element of scope.querySelectorAll(':not([role=tablist], input)')) {
      const isScrollable = /auto|scroll/.test(getComputedStyle(element).overflowX);
      if (isScrollable && element.scrollWidth > element.clientWidth) {
        misfits.add(`${element.className} 寬 ${element.scrollWidth}px，要橫向捲動`);
      }
    }

    const fitting = items.flatMap(({ element, name, box }) => {
      let { top, bottom } = box;
      for (let parent: Element | null = element; parent; parent = parent.parentElement) {
        if (parent.matches('[role=tablist]')) return [];
        const style = getComputedStyle(parent);
        if (style.textOverflow === 'ellipsis' || style.webkitLineClamp !== 'none') return [];
        const clip = parent.getBoundingClientRect();
        const isCutSideways = box.left < clip.left - 1 || box.right > clip.right + 1;
        if (style.overflowX !== 'visible' && isCutSideways) misfits.add(`${name}的左右被切掉`);
        const isCutInHeight = box.top < clip.top - 1 || box.bottom > clip.bottom + 1;
        if (/hidden|clip/.test(style.overflowY) && isCutInHeight) {
          misfits.add(`${name}的上下被切掉`);
        }
        // What is scrolled out of sight cannot be on top of anything.
        if (/auto|scroll/.test(style.overflowY)) {
          top = Math.max(top, clip.top);
          bottom = Math.min(bottom, clip.bottom);
        }
      }
      if (box.left < -1 || box.right > innerWidth + 1 || box.top + scrollY < -1) {
        misfits.add(`${name}超出畫面`);
      }
      return [{ element, name, left: box.left, right: box.right, top, bottom }];
    });

    fitting.forEach((a, index) => {
      for (const b of fitting.slice(index + 1)) {
        if (a.element.contains(b.element) || b.element.contains(a.element)) continue;
        const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        // The boxes of two lines of text touch by a pixel or two, because of the line height.
        if (width > 2 && height > 2) misfits.add(`${a.name}與${b.name}重疊`);
      }
    });
    return [...misfits];
  });

for (const { name, open } of pageStates.filter((state) => state.layout === 'phone')) {
  test(`320px 重排：${name}`, async ({ page, api }) => {
    await page.setViewportSize(narrow);
    await open(page, api);
    await stopMotion(page);
    expect(await findMisfits(page)).toEqual([]);
  });
}
