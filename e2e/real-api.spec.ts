import { Response } from '@playwright/test';
import { hidden, type SearchResponse } from './support/mockApi';
import {
  confirmFilter,
  expect,
  expectHomePage,
  expectResultsPage,
  keywordInput,
  searchFor,
  test,
} from './support/test';

test.use({ useRealApi: true });

const isSearchRequest = (response: Response) =>
  /\/v1\/searches(\/|$)/.test(new URL(response.url()).pathname) &&
  response.request().method() === 'POST';

// The backend waits for every bookstore, and a slow one can hold the answer for a long time.
const searchTimeout = 60_000;

/** The site leaves out the hidden bookstores, unless they found books. */
const shownResults = ({ results }: SearchResponse) =>
  results.filter(
    ({ bookstore, books }) => books.length > 0 || !hidden.some(({ id }) => id === bookstore.id),
  );

// Books, prices and failing bookstores change between runs, so the page is compared with
// the response it received and never with fixed content.
test('對真實 API 搜尋，結果頁與 API 回應一致，重新整理後還原', async ({ page }) => {
  test.setTimeout(2 * searchTimeout);
  await page.goto('/');
  await expectHomePage(page);

  const responsePromise = page.waitForResponse(isSearchRequest, { timeout: searchTimeout });
  await searchFor(page, '小王子');
  const response = await responsePromise;
  expect(response.ok()).toBe(true);
  const results = shownResults(await response.json());
  const total = results.reduce((sum, { books }) => sum + books.length, 0);

  const expectSameSearch = async () => {
    await expectResultsPage(page);
    await expect(keywordInput(page)).toHaveValue('小王子');
    await expect(page.getByRole('tab')).toHaveText([
      '全部',
      ...results.map(({ bookstore }) => bookstore.displayName),
    ]);
    const empty = results.some(({ isOkay }) => isOkay) ? '查無資料' : '暫時無法搜尋，請稍後再試。';
    await expect(page.getByText(total ? `共有 ${total} 筆結果` : empty)).toBeVisible();
  };

  await expectSameSearch();
  await page.reload();
  await expectSameSearch();
});

for (const selected of [['樂天 kobo'], ['Readmoo 讀墨', '樂天 kobo']]) {
  test(`對真實 API 只搜尋 ${selected.join('、')}`, async ({ page }) => {
    test.setTimeout(2 * searchTimeout);
    await page.goto('/');
    await expectHomePage(page);
    await page.getByRole('button', { name: '篩選書店' }).click();
    await page.getByRole('checkbox', { name: '全選' }).uncheck();
    for (const name of selected) await page.getByRole('checkbox', { name }).check();
    await confirmFilter(page);

    const responsePromise = page.waitForResponse(isSearchRequest, { timeout: searchTimeout });
    await searchFor(page, '小王子');
    const response = await responsePromise;
    expect(response.ok()).toBe(true);
    const { results }: SearchResponse = await response.json();

    expect(results.map(({ bookstore }) => bookstore.displayName).sort()).toEqual(
      [...selected].sort(),
    );
    await expectResultsPage(page);
    await expect(page.getByRole('tab')).toHaveText([
      '全部',
      ...results.map(({ bookstore }) => bookstore.displayName),
    ]);
  });
}
