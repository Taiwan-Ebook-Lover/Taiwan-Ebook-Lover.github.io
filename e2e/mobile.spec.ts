import { kobo } from './support/mockApi';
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

test('「Get App」列出兩個平台的 App', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Get App' }).click();

  const dialog = page.getByRole('dialog', { name: 'Get App' });
  await expect(dialog.getByRole('img', { name: 'App Store' })).toBeVisible();
  await expect(dialog.getByRole('img', { name: 'Google Play Store' })).toBeVisible();
});
