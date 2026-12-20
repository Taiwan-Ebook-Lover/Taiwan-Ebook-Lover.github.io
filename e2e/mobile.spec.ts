import type { Page } from '@playwright/test';
import { kobo, manyBookstores } from './support/mockApi';
import {
  bookTitles,
  changeOrder,
  confirmButton,
  expect,
  expectResultsPage,
  homeFilterButton,
  keywordInput,
  searchFor,
  test,
} from './support/test';

test.use({ viewport: { width: 390, height: 2000 } });

test('在結果頁用搜尋面板改關鍵字、書店與排序', async ({ page, api }) => {
  await page.goto('/');
  await searchFor(page, '小王子');
  await expectResultsPage(page);
  await expect(keywordInput(page)).not.toBeInViewport();

  // The button that opens the panel has no accessible name on the current site.
  await page.getByRole('banner').getByRole('button').filter({ hasNotText: 'Get App' }).click();
  await keywordInput(page).fill('哈利波特');
  await page.getByRole('checkbox', { name: '全選' }).uncheck();
  await page.getByRole('checkbox', { name: kobo.displayName }).check();
  await changeOrder(page, '綜合排序', '價格由高至低');
  await confirmButton(page).click();

  await expect(keywordInput(page)).not.toBeInViewport();
  await expect(bookTitles(page)).toHaveText(['測試書丁', '測試書丙']);
  expect(api.receivedSearches.at(-1)).toEqual({ keyword: '哈利波特', bookstoreIds: [kobo.id] });
});

test('結果頁的「Get App」列出兩個平台的 App', async ({ page }) => {
  await page.goto('/searches?q=小王子');
  await page.getByRole('button', { name: 'Get App' }).click();

  const dialog = page.getByRole('dialog', { name: 'Get App' });
  await expect(dialog.getByRole('img', { name: 'App Store' })).toBeVisible();
  await expect(dialog.getByRole('img', { name: 'Google Play Store' })).toBeVisible();
});

const online = manyBookstores.filter(({ isOnline }) => isOnline);

const filters = [
  {
    name: '首頁的書店篩選',
    open: async (page: Page) => {
      await page.goto('/');
      await homeFilterButton(page).click();
    },
    // Out of service, a bookstore is in the list too, but cannot be checked.
    rows: manyBookstores.length,
    confirm: (page: Page) => page.getByRole('button', { name: '套用篩選' }),
    // The title bar with its close button stays in sight too.
    close: (page: Page) => page.getByRole('dialog').getByRole('button', { name: '關閉' }),
    // The last one is not high enough for all bookstores.
    viewports: [
      { width: 320, height: 568, columns: 1 },
      { width: 390, height: 664, columns: 1 },
      { width: 1280, height: 420, columns: 2 },
    ],
  },
  {
    name: '搜尋面板',
    open: async (page: Page) => {
      await page.goto('/searches?q=小王子');
      await page.getByRole('button', { name: '打開搜尋面板' }).click();
    },
    // And 全選.
    rows: online.length + 1,
    confirm: confirmButton,
    close: confirmButton,
    viewports: [
      { width: 320, height: 568, columns: 1 },
      { width: 390, height: 664, columns: 1 },
    ],
  },
];

for (const { name, open, rows, confirm, close, viewports } of filters) {
  for (const { columns, ...viewport } of viewports) {
    test(`${name}：很多書店排成 ${columns} 欄，捲得到最後一家，按得到確認（寬 ${viewport.width}）`, async ({
      page,
      api,
    }) => {
      api.bookstores = manyBookstores;
      await page.setViewportSize(viewport);
      await open(page);
      const checkboxes = page.getByRole('dialog').getByRole('checkbox');
      await expect(checkboxes).toHaveCount(rows);

      const positions = await checkboxes.evaluateAll((all) =>
        all.map((checkbox) => checkbox.getBoundingClientRect().x),
      );
      expect(new Set(positions).size).toBe(columns);

      // The wheel scrolls only what a visitor can scroll.
      await expect(confirm(page)).toBeInViewport({ ratio: 1 });
      await checkboxes.first().hover();
      await page.mouse.wheel(0, 5000);
      await expect(checkboxes.last()).toBeInViewport({ ratio: 1 });
      await checkboxes.last().uncheck();
      await expect(confirm(page)).toBeInViewport({ ratio: 1 });
      await expect(close(page)).toBeInViewport({ ratio: 1 });
      await confirm(page).click();
      await expect(page.getByRole('dialog')).toBeHidden();
    });
  }
}
