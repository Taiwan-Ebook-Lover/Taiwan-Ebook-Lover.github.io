import type { Page } from '@playwright/test';
import { kobo, manyBookstores } from './support/mockApi';
import {
  bookTitles,
  applyOrder,
  applyFilter,
  openFilter,
  expect,
  expectResultsPage,
  homeFilterButton,
  keywordInput,
  searchFor,
  test,
} from './support/test';

test.use({ viewport: { width: 390, height: 2000 } });

test('在結果頁用底部的搜尋欄與篩選與排序改關鍵字、書店與排序', async ({ page, api }) => {
  await page.goto('/');
  await searchFor(page, '小王子');
  await expectResultsPage(page);

  await openFilter(page);
  await page.getByRole('button', { name: '取消全選' }).click();
  await page.getByRole('checkbox', { name: kobo.displayName }).check();
  await applyFilter(page);
  await applyOrder(page, '價格由高至低');
  await expect.poll(() => api.receivedSearches.at(-1)?.bookstoreIds).toEqual([kobo.id]);

  await keywordInput(page).fill('哈利波特');
  await keywordInput(page).press('Enter');
  await expect(bookTitles(page)).toHaveText(['測試書丁', '測試書丙']);
  expect(api.receivedSearches.at(-1)).toEqual({ keyword: '哈利波特', bookstoreIds: [kobo.id] });
});

test('結果頁的「下載 App」列出兩個平台的 App', async ({ page }) => {
  await page.goto('/searches?q=小王子');
  await page.getByRole('button', { name: '更多操作' }).click();
  await page.getByRole('button', { name: '下載 App' }).click();

  const dialog = page.getByRole('dialog', { name: 'Get App' });
  await expect(dialog.getByRole('img', { name: 'App Store' })).toBeVisible();
  await expect(dialog.getByRole('img', { name: 'Google Play Store' })).toBeVisible();
});

// Out of service, a bookstore is in the list too, but cannot be checked.
const filterDialog = {
  rows: manyBookstores.length,
  confirm: (page: Page) => page.getByRole('button', { name: '套用篩選' }),
  // The title bar with its close button stays in sight too.
  close: (page: Page) => page.getByRole('dialog').getByRole('button', { name: '關閉' }),
};

const filters = [
  {
    name: '首頁的書店篩選',
    open: async (page: Page) => {
      await page.goto('/');
      await homeFilterButton(page).click();
    },
    // The last one is not high enough for all bookstores.
    viewports: [
      { width: 320, height: 568, columns: 1 },
      { width: 390, height: 664, columns: 1 },
      { width: 1280, height: 420, columns: 2 },
    ],
  },
  {
    name: '結果頁的書店篩選',
    open: async (page: Page) => {
      await page.goto('/searches?q=小王子');
      await openFilter(page);
    },
    viewports: [
      { width: 320, height: 568, columns: 1 },
      { width: 390, height: 664, columns: 1 },
      { width: 1280, height: 420, columns: 2 },
    ],
  },
];

const { rows, confirm, close } = filterDialog;

for (const { name, open, viewports } of filters) {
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
