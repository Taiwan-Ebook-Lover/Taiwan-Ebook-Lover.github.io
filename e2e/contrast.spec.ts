import type { Page } from '@playwright/test';
import { kobo, pubu } from './support/mockApi';
import {
  applyHomeFilter,
  expect,
  expectHomePage,
  keywordInput,
  searchFor,
  test,
} from './support/test';

const appearanceButton = (page: Page) => page.getByRole('button', { name: '外觀' });
const contrastSwitch = (page: Page) => page.getByRole('switch', { name: '提高對比' });
const root = (page: Page) => page.locator('html');

/** The start of the search button's gradient: #48b7a5 in the prototype, #2a9a88 for WCAG AA. */
const searchButtonStart = (page: Page) =>
  page
    .getByRole('button', { name: '搜尋' })
    .evaluate((button) => getComputedStyle(button).backgroundImage.match(/rgb\([^)]*\)/)?.[0]);

const expectContrast = async (page: Page, contrast: 'more' | 'normal') => {
  await expect(root(page)).toHaveAttribute('data-contrast', contrast);
  if ((await page.getByRole('button', { name: '搜尋' }).count()) === 1) {
    await expect
      .poll(() => searchButtonStart(page))
      .toBe(contrast === 'more' ? 'rgb(42, 154, 136)' : 'rgb(72, 183, 165)');
  }
};

/** Turns 提高對比 on or off in the menu, and closes the menu. */
const turnContrast = async (page: Page, on: boolean) => {
  await appearanceButton(page).click();
  await contrastSwitch(page).setChecked(on);
  await page.keyboard.press('Escape');
  await expect(contrastSwitch(page)).toHaveCount(0);
};

test('預設是原型的顏色，打開提高對比後換成 WCAG AA 的顏色', async ({ page }) => {
  await page.goto('/');
  await expectHomePage(page);
  await expectContrast(page, 'normal');

  await appearanceButton(page).click();
  await expect(contrastSwitch(page)).not.toBeChecked();
  await contrastSwitch(page).click();
  // The menu stays open, so that the visitor sees the change.
  await expect(contrastSwitch(page)).toBeChecked();
  await expectContrast(page, 'more');

  await contrastSwitch(page).click();
  await expect(contrastSwitch(page)).not.toBeChecked();
  await expectContrast(page, 'normal');
});

test('只用鍵盤切換提高對比，關閉後焦點回到外觀按鈕', async ({ page }) => {
  await page.goto('/');
  await expectHomePage(page);
  await page.keyboard.press('Tab');
  await expect(appearanceButton(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('radio', { name: '跟隨系統' })).toBeFocused();

  // The options are one stop of the Tab key, and the switch is the next.
  await page.keyboard.press('Tab');
  await expect(contrastSwitch(page)).toBeFocused();
  await page.keyboard.press('Space');
  await expect(contrastSwitch(page)).toBeChecked();
  await expectContrast(page, 'more');
  await page.keyboard.press('Enter');
  await expect(contrastSwitch(page)).not.toBeChecked();
  await page.keyboard.press('Space');
  await expect(contrastSwitch(page)).toBeChecked();

  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('radio', { name: '跟隨系統' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(contrastSwitch(page)).toHaveCount(0);
  await expect(appearanceButton(page)).toBeFocused();
  await expectContrast(page, 'more');
});

test('與淺色、深色、跟隨系統任意組合', async ({ page }) => {
  await page.goto('/');
  await expectHomePage(page);
  for (const [name, theme] of [
    ['深色', 'dark'],
    ['淺色', 'light'],
    ['跟隨系統', 'light'],
  ] as const) {
    for (const on of [true, false]) {
      await appearanceButton(page).click();
      await page.getByRole('radio', { name }).click();
      await turnContrast(page, on);
      await expect(root(page)).toHaveAttribute('data-theme', theme);
      await expectContrast(page, on ? 'more' : 'normal');
    }
  }

  // Choosing a theme keeps the contrast.
  await turnContrast(page, true);
  await appearanceButton(page).click();
  await page.getByRole('radio', { name: '深色' }).click();
  await expect(root(page)).toHaveAttribute('data-theme', 'dark');
  await expectContrast(page, 'more');
});

test('記住選擇：重新整理、換頁與重新開啟都維持，結果頁也能切換', async ({ page, context }) => {
  await page.goto('/');
  await turnContrast(page, true);

  await page.reload();
  await expectContrast(page, 'more');
  await appearanceButton(page).click();
  await expect(contrastSwitch(page)).toBeChecked();
  await page.keyboard.press('Escape');

  await searchFor(page, '小王子');
  await expect(root(page)).toHaveAttribute('data-contrast', 'more');

  await page.close();
  const reopened = await context.newPage();
  await reopened.goto('/searches?q=小王子');
  await expect(root(reopened)).toHaveAttribute('data-contrast', 'more');
  // The results page has the switch in its own 外觀 menu.
  await turnContrast(reopened, false);
  await expect(root(reopened)).toHaveAttribute('data-contrast', 'normal');
  await reopened.goto('/');
  await expectContrast(reopened, 'normal');
});

test('在另一個分頁切換，這個分頁跟著變', async ({ page, context }) => {
  await page.goto('/');
  await expectContrast(page, 'normal');

  const otherTab = await context.newPage();
  await otherTab.goto('/');
  await turnContrast(otherTab, true);

  await expectContrast(page, 'more');
});

test.describe('系統要求提高對比', () => {
  test.use({ contrast: 'more' });

  test('沒有手動選擇時預設開啟，並隨系統即時改變', async ({ page }) => {
    await page.goto('/');
    await expectContrast(page, 'more');
    await appearanceButton(page).click();
    await expect(contrastSwitch(page)).toBeChecked();
    await page.keyboard.press('Escape');

    await page.emulateMedia({ contrast: 'no-preference' });
    await expectContrast(page, 'normal');
    await page.emulateMedia({ contrast: 'more' });
    await expectContrast(page, 'more');
  });

  test('手動關掉後，系統改變時不跟著變', async ({ page }) => {
    await page.goto('/');
    await turnContrast(page, false);
    await expectContrast(page, 'normal');

    for (const contrast of ['no-preference', 'more'] as const) {
      await page.emulateMedia({ contrast });
      await expect(root(page)).toHaveAttribute('data-contrast', 'normal');
    }
    await page.reload();
    await expectContrast(page, 'normal');
  });

  test('第一個畫面就是提高對比的顏色', async ({ page }) => {
    // Without the app's code, the page stays at what a visitor sees before React renders.
    await page.route('**/*.js', (route) => route.abort());
    await page.goto('/');
    await expect(appearanceButton(page)).toHaveCount(0);
    await expect(root(page)).toHaveAttribute('data-contrast', 'more');
  });
});

test('手動打開後，第一個畫面就是提高對比的顏色', async ({ page }) => {
  await page.goto('/');
  await turnContrast(page, true);

  await page.route('**/*.js', (route) => route.abort());
  await page.reload();
  await expect(appearanceButton(page)).toHaveCount(0);
  await expect(root(page)).toHaveAttribute('data-contrast', 'more');
  // The colors come from the style sheet, which needs no script.
  await expect(page.locator('body')).toHaveCSS('color', 'rgb(48, 35, 27)');
  expect(
    await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--color-focus').trim(),
    ),
  ).toBe('#006857');
});

test('讀不到儲存空間時，跟著系統而且不報錯', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('Access is denied.', 'SecurityError');
      },
    }),
  );
  await page.emulateMedia({ contrast: 'more' });
  await page.goto('/');
  await expectContrast(page, 'more');
  await turnContrast(page, false);
  await expectContrast(page, 'normal');
  expect(errors).toEqual([]);
});

test('切換提高對比不搜尋，不清掉輸入中的字，也不改書店選取', async ({ page, api }) => {
  await page.goto('/');
  await applyHomeFilter(page, [kobo.displayName, pubu.displayName]);
  await keywordInput(page).fill('小王子');

  await turnContrast(page, true);
  await turnContrast(page, false);

  await expect(keywordInput(page)).toHaveValue('小王子');
  await expectHomePage(page);
  expect(api.receivedSearches).toEqual([]);

  await searchFor(page, '小王子');
  await expect.poll(() => api.receivedSearches).toHaveLength(1);
  expect(api.receivedSearches[0].bookstoreIds).toEqual([kobo.id, pubu.id]);
});
