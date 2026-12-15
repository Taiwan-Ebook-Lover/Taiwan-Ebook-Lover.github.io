import { SearchResponse } from './support/mockApi';
import {
  expect,
  expectHomePage,
  expectResultsPage,
  keywordInput,
  searchFor,
  test,
} from './support/test';

test.use({ useRealApi: true });

// The backend waits for every bookstore, and a slow one can hold the answer for a long time.
const searchTimeout = 60_000;

// Books, prices and failing bookstores change between runs, so the page is compared with
// the response it received and never with fixed content.
test('對真實 API 搜尋，結果頁與 API 回應一致，重新整理後還原', async ({ page }) => {
  test.setTimeout(2 * searchTimeout);
  await page.goto('/');
  await expectHomePage(page);

  const responsePromise = page.waitForResponse(
    (response) =>
      /\/v1\/searches(\/|$)/.test(new URL(response.url()).pathname) &&
      response.request().method() === 'POST',
    { timeout: searchTimeout },
  );
  await searchFor(page, '小王子');
  const response = await responsePromise;
  expect(response.ok()).toBe(true);
  const { results }: SearchResponse = await response.json();
  const total = results.reduce((sum, { books }) => sum + books.length, 0);

  const expectSameSearch = async () => {
    await expectResultsPage(page);
    await expect(keywordInput(page)).toHaveValue('小王子');
    await expect(page.getByRole('tab')).toHaveText([
      '全部',
      ...results.map(({ bookstore }) => bookstore.displayName),
    ]);
    await expect(page.getByText(total ? `共有 ${total} 筆結果` : '查無資料')).toBeVisible();
  };

  await expectSameSearch();
  await page.reload();
  await expectSameSearch();
});
