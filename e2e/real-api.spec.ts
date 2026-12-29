import { Response } from '@playwright/test';
import { hidden, type SearchResponse } from './support/mockApi';
import {
  applyHomeFilter,
  expect,
  expectHomePage,
  expectResultsPage,
  keywordInput,
  searchFor,
  test,
  expectBookstoreTabs,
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

/** The names in the order of the sidebar: the most books first, and the failed bookstores last. */
const tabNames = (results: SearchResponse['results']) => {
  const rank = ({ isOkay, books }: (typeof results)[number]) => (isOkay ? books.length : -1);
  const sorted = results.toSorted((a, b) => rank(b) - rank(a));
  return ['全部', ...sorted.map(({ bookstore }) => bookstore.displayName)];
};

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
  const results = shownResults((await response.json()) as SearchResponse);
  const total = results.reduce((sum, { books }) => sum + books.length, 0);

  const expectSameSearch = async () => {
    await expectResultsPage(page);
    await expect(keywordInput(page)).toHaveValue('小王子');
    await expectBookstoreTabs(page, tabNames(results));
    const empty = results.some(({ isOkay }) => isOkay) ? '查無搜尋結果' : '暫時無法取得搜尋結果，請稍後再試。';
    await expect(
      total
        ? page.getByRole('banner').getByText(`${total} 筆`, { exact: true })
        : page.getByText(empty),
    ).toBeVisible();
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
    await applyHomeFilter(page, selected);

    const responsePromise = page.waitForResponse(isSearchRequest, { timeout: searchTimeout });
    await searchFor(page, '小王子');
    const response = await responsePromise;
    expect(response.ok()).toBe(true);
    const { results } = (await response.json()) as SearchResponse;

    expect(results.map(({ bookstore }) => bookstore.displayName).sort()).toEqual(
      [...selected].sort(),
    );
    await expectResultsPage(page);
    await expectBookstoreTabs(page, tabNames(results));
  });
}
