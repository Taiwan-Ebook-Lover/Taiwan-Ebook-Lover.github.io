import { failing, kobo, pubu, readmoo } from './support/mockApi';
import {
  applyHomeFilter,
  applyHomeOrder,
  bookTitles,
  applyOrder,
  applyFilter,
  expect,
  expectHomePage,
  expectResultsPage,
  searchFor,
  test,
  expectBookstoreTabs,
  openFilter,
} from './support/test';

const defaultOrder = ['測試書甲', '測試書乙', '測試書丙', '測試書丁', '測試書戊'];
const cheapestFirst = ['測試書丙', '測試書戊', '測試書甲', '測試書丁', '測試書乙'];

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expectHomePage(page);
});

test('在首頁只選一家書店再搜尋', async ({ page, api }) => {
  await applyHomeFilter(page, [kobo.displayName]);
  await searchFor(page, '小王子');

  await expectResultsPage(page);
  await expectBookstoreTabs(page, ['全部', kobo.displayName]);
  await expect(bookTitles(page)).toHaveText(['測試書丙', '測試書丁']);
  expect(api.receivedSearches).toEqual([{ keyword: '小王子', bookstoreIds: [kobo.id] }]);
});

test('在結果頁取消一家書店，套用後重新搜尋', async ({ page }) => {
  await searchFor(page, '小王子');
  await expect(bookTitles(page)).toHaveCount(5);

  await openFilter(page);
  await page.getByRole('checkbox', { name: readmoo.displayName }).uncheck();
  await applyFilter(page);

  await expectBookstoreTabs(page, [
    '全部',
    kobo.displayName,
    pubu.displayName,
    failing.displayName,
  ]);
  await expect(bookTitles(page)).toHaveText(['測試書丙', '測試書丁', '測試書戊']);

  await openFilter(page);
  await expect(page.getByRole('checkbox', { name: readmoo.displayName })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: kobo.displayName })).toBeChecked();
});

test('在結果頁切換排序', async ({ page }) => {
  await searchFor(page, '小王子');
  await expect(bookTitles(page)).toHaveText(defaultOrder);

  await applyOrder(page, '價格由低至高');
  await expect(bookTitles(page)).toHaveText(cheapestFirst);

  await applyOrder(page, '價格由高至低');
  await expect(bookTitles(page)).toHaveText([...cheapestFirst].reverse());

  await page.getByRole('tab', { name: kobo.displayName }).click();
  await expect(bookTitles(page)).toHaveText(['測試書丁', '測試書丙']);

  await page.getByRole('tab', { name: '全部' }).click();
  await applyOrder(page, '綜合排序');
  await expect(bookTitles(page)).toHaveText(defaultOrder);
});

test('在首頁選的排序，用在搜尋結果', async ({ page }) => {
  await applyHomeOrder(page, '價格由低至高');
  await searchFor(page, '小王子');

  await expectResultsPage(page);
  await expect(bookTitles(page)).toHaveText(cheapestFirst);
});
