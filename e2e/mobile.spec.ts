import type { Page } from '@playwright/test';
import { kobo, manyBookstores } from './support/mockApi';
import {
  bookTitles,
  changeOrder,
  confirmButton,
  expect,
  expectResultsPage,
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

const filters = [
  {
    name: '首頁的書店篩選',
    columns: 2,
    open: async (page: Page) => {
      await page.goto('/');
      await page.getByRole('button', { name: '篩選書店' }).click();
    },
    // The last one is not high enough for all bookstores.
    viewports: [
      { width: 320, height: 568 },
      { width: 390, height: 664 },
      { width: 1280, height: 420 },
    ],
  },
  {
    name: '搜尋面板',
    columns: 1,
    open: async (page: Page) => {
      await page.goto('/searches?q=小王子');
      await page.getByRole('button', { name: '打開搜尋面板' }).click();
    },
    viewports: [
      { width: 320, height: 568 },
      { width: 390, height: 664 },
    ],
  },
];

for (const { name, columns, open, viewports } of filters) {
  for (const viewport of viewports) {
    test(`${name}：很多書店排成 ${columns} 欄，捲得到最後一家，按得到確認（寬 ${viewport.width}）`, async ({
      page,
      api,
    }) => {
      api.bookstores = manyBookstores;
      await page.setViewportSize(viewport);
      await open(page);
      const online = manyBookstores.filter(({ isOnline }) => isOnline);
      const checkboxes = page.getByRole('dialog').getByRole('checkbox');
      await expect(checkboxes).toHaveCount(online.length + 1);

      const positions = await checkboxes.evaluateAll((all) =>
        all.map((checkbox) => checkbox.getBoundingClientRect().x),
      );
      expect(new Set(positions).size).toBe(columns);

      // The wheel scrolls only what a visitor can scroll.
      await expect(confirmButton(page)).toBeInViewport({ ratio: 1 });
      await checkboxes.first().hover();
      await page.mouse.wheel(0, 5000);
      await expect(checkboxes.last()).toBeInViewport({ ratio: 1 });
      await checkboxes.last().uncheck();
      await expect(confirmButton(page)).toBeInViewport({ ratio: 1 });
      await confirmButton(page).click();
      await expect(page.getByRole('dialog')).toBeHidden();
    });
  }
}
