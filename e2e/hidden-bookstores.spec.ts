import type { Page } from '@playwright/test';
import { bookstores, failing, hidden, kobo, pubu, readmoo } from './support/mockApi';
import { bookTitles, expect, homeFilterButton, searchFor, test } from './support/test';

test.beforeEach(({ api }) => {
  api.bookstores = [...hidden, ...bookstores];
});

const shownTabs = ['全部', readmoo, kobo, pubu, failing].map((tab) =>
  typeof tab === 'string' ? tab : tab.displayName,
);

const expectAllSelected = async (page: Page) => {
  await page.getByRole('button', { name: '篩選書店' }).click();
  await expect(page.getByRole('checkbox')).toHaveCount(shownTabs.length);
  for (const { displayName } of hidden) {
    await expect(page.getByRole('checkbox', { name: displayName })).toHaveCount(0);
  }
  await expect(page.getByRole('checkbox', { name: '全選' })).toBeChecked();
};

test('首頁的支援清單與篩選沒有隱藏的書店', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '查看支援書店' }).click();
  await expect(page.getByRole('link', { name: readmoo.displayName })).toBeVisible();
  for (const { displayName } of hidden) {
    await expect(page.getByRole('link', { name: displayName })).toHaveCount(0);
  }

  await page.keyboard.press('Escape');
  await homeFilterButton(page).click();
  const rows = page.getByRole('dialog', { name: '篩選書店' }).getByRole('checkbox');
  await expect(rows).toHaveText(bookstores.map(({ displayName }) => displayName));
  for (const { displayName } of [readmoo, kobo, pubu, failing]) {
    await expect(page.getByRole('checkbox', { name: displayName })).toBeChecked();
  }
});

test('搜尋全部書店時，結果沒有隱藏的書店', async ({ page }) => {
  await page.goto('/');
  await searchFor(page, '小王子');

  await expect(page.getByRole('tab')).toHaveText(shownTabs);
  await expect(bookTitles(page)).toHaveCount(5);
  await expectAllSelected(page);

  await page.reload();
  await expect(page.getByRole('tab')).toHaveText(shownTabs);
});

test('網址只有隱藏的書店時，搜尋全部書店', async ({ page, api }) => {
  await page.goto(`/searches?q=123&bookstores=${hidden[0].id}`);

  await expect(page.getByRole('tab')).toHaveText(shownTabs);
  expect(api.receivedSearches).toEqual([{ keyword: '123', bookstoreIds: [] }]);
});

test('網址混有隱藏的書店時，只搜尋其他書店', async ({ page, api }) => {
  await page.goto(`/searches?q=123&bookstores=${hidden[0].id}&bookstores=${kobo.id}`);

  await expect(page.getByRole('tab')).toHaveText(['全部', kobo.displayName]);
  expect(api.receivedSearches).toEqual([{ keyword: '123', bookstoreIds: [kobo.id] }]);
});

test('舊紀錄裡，隱藏的書店當時找到的書仍然看得到', async ({ page, api }) => {
  const { id, results } = api.addRecord('小王子');
  const [withBooks] = results;
  const title = '測試書，以前在這家找到的';
  withBooks.isOkay = true;
  withBooks.books = [{ ...results[3].books[0], title }];
  await page.goto(`/searches/${id}`);

  await expect(bookTitles(page)).toHaveCount(6);
  await page.getByRole('tab', { name: withBooks.bookstore.displayName }).click();
  await expect(bookTitles(page)).toHaveText([title]);
  await expect(page.getByRole('tab')).toHaveCount(shownTabs.length + 1);
});
