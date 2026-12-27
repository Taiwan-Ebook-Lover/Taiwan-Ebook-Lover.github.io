import { kobo, readmoo } from './support/mockApi';
import {
  bookTitles,
  expect,
  expectHomePage,
  expectResultsPage,
  keywordInput,
  test,
  expectBookstoreTabs,
} from './support/test';

test.describe('直接開啟深層連結', () => {
  test('搜尋紀錄的網址還原那次搜尋', async ({ page, api }) => {
    const { id } = api.addRecord('小王子', [readmoo.id, kobo.id]);
    await page.goto(`/searches/${id}`);

    await expectResultsPage(page);
    await expect(keywordInput(page)).toHaveValue('小王子');
    await expectBookstoreTabs(page, ['全部', readmoo.displayName, kobo.displayName]);
    await expect(bookTitles(page)).toHaveCount(4);
    expect(api.receivedSearches).toEqual([]);
  });

  test('帶關鍵字與書店的網址直接搜尋', async ({ page, api }) => {
    // The `&` in the keyword checks that 404.html keeps it apart from the other parameters.
    const keyword = '王子 & 公主';
    await page.goto(
      `/searches?q=${encodeURIComponent(keyword)}&bookstores[]=${readmoo.id},${kobo.id}`,
    );

    await expectResultsPage(page);
    await expect(keywordInput(page)).toHaveValue(keyword);
    await expect(bookTitles(page)).toHaveCount(4);
    expect(api.receivedSearches).toEqual([{ keyword, bookstoreIds: [readmoo.id, kobo.id] }]);
  });

  test('重新整理結果頁，內容不變', async ({ page, api }) => {
    const { id } = api.addRecord('小王子');
    await page.goto(`/searches/${id}`);
    await expect(bookTitles(page)).toHaveCount(5);
    await page.reload();

    await expect(keywordInput(page)).toHaveValue('小王子');
    await expect(bookTitles(page)).toHaveCount(5);
  });

  test('不存在的搜尋紀錄顯示提示', async ({ page }) => {
    await page.goto('/searches/doesNotExist');

    await expect(page.getByText('分享連結可能已失效，請重新搜尋。')).toBeVisible();
  });

  test('沒有關鍵字的 /searches 回首頁', async ({ page }) => {
    await page.goto('/searches');

    await expectHomePage(page);
  });
});

test.describe('舊網址 /search', () => {
  test('/search/:id 導向 /searches/:id', async ({ page, api }) => {
    const { id } = api.addRecord('小王子');
    await page.goto(`/search/${id}`);

    await expectResultsPage(page);
    await expect(bookTitles(page)).toHaveCount(5);
  });

  test('/search?q= 保留關鍵字並搜尋', async ({ page }) => {
    await page.goto(`/search?q=${encodeURIComponent('小王子')}`);

    await expectResultsPage(page);
    await expect(keywordInput(page)).toHaveValue('小王子');
    await expect(bookTitles(page)).toHaveCount(5);
  });
});

for (const path of ['/unknown', '/unknown/nested?from=e2e']) {
  test(`未知路徑 ${path} 回首頁`, async ({ page }) => {
    await page.goto(path);

    await expectHomePage(page);
  });
}
