import type { Page } from '@playwright/test';
import { findOpenLayer, pageStates, stopMotion } from './support/pageStates';
import { expect, test } from './support/test';

/** WCAG 1.4.10 asks for 320 pixels, which is a window of 1280 pixels at a zoom of 400%. */
const narrow = { width: 320, height: 568 };

/**
 * Lists what does not fit in the width of the window: an area that scrolls sideways, content that
 * is cut off, and content on top of other content. With a menu or a dialog open, it looks only at
 * what is inside of it.
 *
 * Text that ends in an ellipsis on purpose, such as the title of a book or the name of its
 * bookstore, is cut at every width. The part of it that is shown still has to fit. The header and
 * the bar at the bottom of a phone stay in place while the books scroll under them, so what is in
 * them is not compared with what is not.
 */
const findMisfits = async (page: Page) =>
  (await findOpenLayer(page)).evaluate((scope) => {
    interface Item {
      element: Element;
      name: string;
      box: DOMRect;
    }
    const misfits = new Set<string>();

    const isShown = (element: Element) =>
      element.checkVisibility({ visibilityProperty: true }) &&
      !element.closest('.sr-only, [aria-hidden=true]');
    /** The header or the bar that the element stays in while the page scrolls, if any. */
    const findLayer = (element: Element) => {
      for (let parent: Element | null = element; parent; parent = parent.parentElement) {
        if (/fixed|sticky/.test(getComputedStyle(parent).position)) return parent;
      }
      return null;
    };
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
    for (const element of scope.querySelectorAll(':not(input)')) {
      const isScrollable = /auto|scroll/.test(getComputedStyle(element).overflowX);
      if (isScrollable && element.scrollWidth > element.clientWidth) {
        misfits.add(`${element.className} 寬 ${element.scrollWidth}px，要橫向捲動`);
      }
    }

    const fitting = items.flatMap(({ element, name, box }) => {
      let { left, right, top, bottom } = box;
      for (let parent: Element | null = element; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        const clip = parent.getBoundingClientRect();
        const isShortened = style.textOverflow === 'ellipsis' || style.webkitLineClamp !== 'none';
        if (isShortened) {
          left = Math.max(left, clip.left);
          right = Math.min(right, clip.right);
          top = Math.max(top, clip.top);
          bottom = Math.min(bottom, clip.bottom);
          continue;
        }
        const isCutSideways = left < clip.left - 1 || right > clip.right + 1;
        if (style.overflowX !== 'visible' && isCutSideways) misfits.add(`${name}的左右被切掉`);
        const isCutInHeight = top < clip.top - 1 || bottom > clip.bottom + 1;
        if (/hidden|clip/.test(style.overflowY) && isCutInHeight) {
          misfits.add(`${name}的上下被切掉`);
        }
        // What is scrolled out of sight cannot be on top of anything.
        if (/auto|scroll/.test(style.overflowY)) {
          top = Math.max(top, clip.top);
          bottom = Math.min(bottom, clip.bottom);
        }
      }
      // The page scrolls down to what is below the window, but a dialog or a menu does not.
      const isBelow = scope !== document.body && bottom > innerHeight + 1;
      if (left < -1 || right > innerWidth + 1 || top + scrollY < -1 || isBelow) {
        misfits.add(`${name}超出畫面`);
      }
      // A line of a shortened text that is not shown.
      if (right <= left || bottom <= top) return [];
      return [{ element, name, left, right, top, bottom, layer: findLayer(element) }];
    });

    fitting.forEach((a, index) => {
      for (const b of fitting.slice(index + 1)) {
        if (a.element.contains(b.element) || b.element.contains(a.element)) continue;
        if (a.layer !== b.layer) continue;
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
