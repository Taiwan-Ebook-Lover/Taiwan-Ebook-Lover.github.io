import type { Locator, Page } from '@playwright/test';
import { manyBookstores } from './support/mockApi';
import {
  bookstoreSwitcher,
  bookTitles,
  expect,
  expectToolsReady,
  filterSortButton,
  moreButton,
  test,
} from './support/test';

// The shapes behind a button of the toolbar and a row of a menu, and the logos of 切換書店 (#230).

const sizes = {
  desktop: { label: '桌面', viewport: { width: 1440, height: 900 } },
  landscape: { label: '平板橫向', viewport: { width: 1194, height: 834 } },
  tablet: { label: '平板直向', viewport: { width: 834, height: 1194 } },
  phone: { label: '手機', viewport: { width: 390, height: 844 } },
};
type Size = keyof typeof sizes;

/** Whether each corner is round, from the top left and clockwise, and whether there is a fill. */
const shapeOf = (locator: Locator) =>
  locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      corners: [
        style.borderTopLeftRadius,
        style.borderTopRightRadius,
        style.borderBottomRightRadius,
        style.borderBottomLeftRadius,
      ].map((radius) => Number.parseFloat(radius) > 0),
      isFilled: style.backgroundColor !== 'rgba(0, 0, 0, 0)',
      hasOutline: style.outlineStyle !== 'none',
    };
  });

const leftHalf = [true, false, false, true];
const rightHalf = [false, true, true, false];
const topRow = [true, true, false, false];
const bottomRow = [false, false, true, true];
const square = [false, false, false, false];

const menuRow = (page: Page, name: RegExp) => page.getByRole('dialog').getByRole('button', { name });

for (const size of Object.keys(sizes) as Size[]) {
  test.describe(sizes[size].label, () => {
    test.use({ viewport: sizes[size].viewport });

    test.beforeEach(async ({ page, api }) => {
      api.bookstores = manyBookstores;
      const { id } = api.addRecord('小王子');
      await page.goto(`/searches/${id}`);
      await expect(bookTitles(page).first()).toBeVisible();
      await expectToolsReady(page);
    });

    if (size !== 'phone') {
      test('併排的按鈕：底色貼齊分隔線，只有外側是圓角；打開選單時也是', async ({ page }) => {
        for (const [button, corners] of [
          [filterSortButton(page), leftHalf],
          [moreButton(page), rightHalf],
        ] as const) {
          await button.hover();
          await expect
            .poll(() => shapeOf(button))
            .toEqual({ corners, isFilled: true, hasOutline: false });
          await button.click();
          await page.mouse.move(0, 0);
          await expect(page.getByRole('dialog')).toBeVisible();
          await expect.poll(() => shapeOf(button)).toMatchObject({ corners, isFilled: true });
          await page.keyboard.press('Escape');
          await expect(button).toBeFocused();
          await expect.poll(() => shapeOf(button)).toMatchObject({ corners, hasOutline: true });
        }
        // The line is the left edge of the second button, where the first one ends.
        const left = await filterSortButton(page).boundingBox();
        const right = await moreButton(page).boundingBox();
        expect((left?.x ?? 0) + (left?.width ?? 0)).toBeCloseTo(right?.x ?? -1, 1);
      });
    }

    test('選單第一項的上面與最後一項的下面是圓角，與選單的外框同心', async ({ page }) => {
      await filterSortButton(page).click();
      const first = menuRow(page, /^篩選書店/);
      const last = menuRow(page, /^排序方式/);
      await first.hover();
      await expect.poll(() => shapeOf(first)).toMatchObject({ corners: topRow, isFilled: true });
      await last.hover();
      await expect.poll(() => shapeOf(last)).toMatchObject({ corners: bottomRow, isFilled: true });

      await page.mouse.move(0, 0);
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      await first.focus();
      await expect.poll(() => shapeOf(first)).toMatchObject({ corners: topRow, hasOutline: true });
      await page.keyboard.press('Tab');
      await expect(last).toBeFocused();
      await expect.poll(() => shapeOf(last)).toMatchObject({ corners: bottomRow, hasOutline: true });

      // The radius of the menu, without the space between its edge and the row.
      const { radius, concentric } = await last.evaluate((row) => {
        const menu = row.closest('[role=dialog]') ?? row;
        const space = row.getBoundingClientRect().left - menu.getBoundingClientRect().left;
        return {
          radius: Number.parseFloat(getComputedStyle(row).borderBottomLeftRadius),
          concentric: Number.parseFloat(getComputedStyle(menu).borderBottomLeftRadius) - space,
        };
      });
      expect(radius).toBeCloseTo(concentric, 1);
    });

    test('「更多操作」：第一項的上面是圓角，後面還有外觀，所以「下載 App」是直角', async ({
      page,
    }) => {
      await moreButton(page).click();
      const share = menuRow(page, /^分享搜尋結果/);
      const app = menuRow(page, /^下載 App/);
      await share.hover();
      await expect.poll(() => shapeOf(share)).toMatchObject({ corners: topRow, isFilled: true });
      await app.hover();
      await expect.poll(() => shapeOf(app)).toMatchObject({ corners: square, isFilled: true });
    });

    test('「更多操作」沒有分享時，第一項是「下載 App」，它的上面是圓角', async ({ page }) => {
      await page.route('**/v1/searches?*', () => {}); // Never answered, so there is nothing to share.
      await page.goto('/searches?q=小王子');
      await expect(page.getByText('正在查詢各書店的電子書與價格。')).toBeVisible();
      await expectToolsReady(page);
      await moreButton(page).click();
      const app = menuRow(page, /^下載 App/);
      await app.hover();
      await expect.poll(() => shapeOf(app)).toMatchObject({ corners: topRow, isFilled: true });
      await expect(menuRow(page, /^分享搜尋結果/)).toHaveCount(0);
    });

    test('切換書店的 logo 是正方形，沒有 logo 的書店也是', async ({ page }) => {
      if (size === 'tablet' || size === 'phone') await bookstoreSwitcher(page).click();
      const tabs = page.getByRole('tab');
      await expect(tabs.filter({ hasText: '第四家' })).toBeVisible();
      const icons = await tabs.evaluateAll((elements) =>
        elements.map((element) => {
          const icon = element.querySelector('img, svg');
          const { width = 0, height = 0 } = icon?.getBoundingClientRect() ?? {};
          return { tag: icon?.tagName.toLowerCase(), width, height };
        }),
      );
      expect(new Set(icons.map(({ tag }) => tag))).toEqual(new Set(['img', 'svg']));
      for (const { width, height } of icons) {
        expect(width).toBeGreaterThan(0);
        expect(height).toBeCloseTo(width, 1);
      }
    });
  });
}
