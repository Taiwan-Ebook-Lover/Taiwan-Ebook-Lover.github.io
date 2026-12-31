import type { Page } from '@playwright/test';
import { type Book, failing, kobo, pubu, readmoo } from './support/mockApi';
import { layouts } from './support/pageStates';
import {
  applyFilter,
  applyOrder,
  bookTitles,
  expect,
  expectApplied,
  expectHomePage,
  expectResultsPage,
  expectToolsReady,
  holdSearches,
  openFilter,
  searchFor,
  test,
} from './support/test';

// A search that a visitor starts always asks the bookstores again (#220), and going to a search
// that already ran never does. The animations run here, as for most visitors.

const newBook: Book = {
  id: 'n1',
  title: '測試書新',
  price: 100,
  priceCurrency: 'TWD',
  link: 'https://books.example.com/n1',
  thumbnail: 'https://books.example.com/n1.jpg',
  about: '',
  authors: [],
};

const loading = (page: Page, keyword: string) =>
  page.getByRole('heading', { name: `正在搜尋「${keyword}」`, level: 2 });
const searchFailed = (page: Page) => page.getByRole('heading', { name: '搜尋失敗', level: 2 });
const failureNotice = (page: Page, count: number) =>
  page.getByText(`${count} 間書店查詢失敗，僅顯示已取得的結果。`, { exact: true });
const retryButton = (page: Page) => page.getByRole('button', { name: '重試', exact: true });
const goHome = async (page: Page) => {
  await page.getByRole('link', { name: '回首頁' }).click();
  await expectHomePage(page);
};

const expectRecord = (page: Page, number: number) =>
  expect(page).toHaveURL((url) => url.pathname === `/searches/e2eRecord${number}`);

/**
 * The results of this keyword are on the page. The address is the record a moment before the page
 * is: until then the page before still shows, and what is typed in its field is lost.
 */
const expectResultsOf = (page: Page, keyword: string) =>
  expect(page.getByRole('heading', { name: `「${keyword}」的搜尋結果`, level: 1 })).toBeVisible();

for (const layout of ['desktop', 'tablet', 'phone'] as const) {
  const { label, viewport } = layouts[layout];

  test.describe(`再搜尋同一個關鍵字${label}`, () => {
    test.use({ viewport });

    test('回首頁再搜尋：重新查詢並顯示載入中，不沿用失敗的書店', async ({ page, api }) => {
      await page.goto('/');
      await searchFor(page, '原子習慣');
      await expect(failureNotice(page, 1)).toBeVisible();
      await goHome(page);

      api.answers[failing.id] = [newBook];
      const searches = await holdSearches(page);
      await searchFor(page, '原子習慣');
      await expect(loading(page, '原子習慣')).toBeVisible();
      await searches.release();
      await expect(bookTitles(page)).toHaveCount(6);
      await expect(failureNotice(page, 1)).toHaveCount(0);
      await expectRecord(page, 2);
      expect(searches.count()).toBe(1);
    });

    test('結果頁搜尋 A、B、再 A：第三次也查詢，得到新的紀錄', async ({ page, api }) => {
      await page.goto('/');
      await searchFor(page, '原子習慣');
      await expectRecord(page, 1);
      await expectResultsOf(page, '原子習慣');
      await expectToolsReady(page);
      await searchFor(page, '深度工作');
      await expectRecord(page, 2);
      await expectResultsOf(page, '深度工作');
      await expectToolsReady(page);

      const searches = await holdSearches(page);
      await searchFor(page, '原子習慣');
      await expect(loading(page, '原子習慣')).toBeVisible();
      await searches.release();
      await expectRecord(page, 3);
      expect(api.receivedSearches.map(({ keyword }) => keyword)).toEqual([
        '原子習慣',
        '深度工作',
        '原子習慣',
      ]);
    });
  });
}

test.describe('再搜尋同一份設定', () => {
  test.use({ viewport: layouts.desktop.viewport });

  test('上次全部書店失敗：再搜尋會重新查詢，不直接又顯示搜尋失敗', async ({ page, api }) => {
    for (const { id } of [readmoo, kobo, pubu, failing]) api.answers[id] = 'failed';
    await page.goto('/');
    await searchFor(page, '原子習慣');
    await expect(searchFailed(page)).toBeVisible();
    await goHome(page);

    for (const { id } of [readmoo, kobo, pubu, failing]) delete api.answers[id];
    await searchFor(page, '原子習慣');
    await expect(bookTitles(page)).toHaveCount(5);
    await expect(searchFailed(page)).toHaveCount(0);
  });

  test('重試成功後再搜尋：是新的結果，不退回重試前', async ({ page, api }) => {
    await page.goto('/');
    await searchFor(page, '原子習慣');
    await expect(failureNotice(page, 1)).toBeVisible();
    api.answers[failing.id] = [newBook];
    await retryButton(page).click();
    await expect(bookTitles(page)).toHaveCount(6);
    await goHome(page);

    await searchFor(page, '原子習慣');
    await expectRecord(page, 3);
    await expect(bookTitles(page)).toHaveCount(6);
    await expect(failureNotice(page, 1)).toHaveCount(0);
  });

  test('改範圍再改回來：每次套用都查詢', async ({ page, api }) => {
    await page.goto('/');
    await searchFor(page, '原子習慣');
    await expectRecord(page, 1);
    for (const [index, check] of [false, true].entries()) {
      await openFilter(page);
      await page.getByRole('checkbox', { name: pubu.displayName }).setChecked(check);
      await applyFilter(page);
      await expectRecord(page, index + 2);
    }
    expect(api.receivedSearches.map(({ bookstoreIds }) => bookstoreIds)).toEqual([
      [],
      [readmoo.id, kobo.id, failing.id],
      [],
    ]);
  });

  test('書店停服後搜尋：書店列表也更新，搜尋全部書店仍是沒有篩選', async ({ page, api }) => {
    await page.goto('/');
    await searchFor(page, '原子習慣');
    await expectRecord(page, 1);
    await goHome(page);
    api.bookstores = api.bookstores.map((store) =>
      store.id === kobo.id ? { ...store, isOnline: false, status: 'Inactive' } : store,
    );

    await searchFor(page, '原子習慣');
    await expectRecord(page, 2);
    await expect(page.getByRole('tab', { name: kobo.displayName })).toHaveCount(0);
    await expectApplied(page);
    await openFilter(page);
    await expect(page.getByRole('checkbox', { name: kobo.displayName })).toBeDisabled();
  });

  test('上一頁、下一頁與重新整理讀原本的紀錄，不查詢', async ({ page, api }) => {
    await page.goto('/');
    await searchFor(page, '原子習慣');
    await expectRecord(page, 1);
    await goHome(page);
    await searchFor(page, '原子習慣');
    await expectRecord(page, 2);

    await page.goBack();
    await expectHomePage(page);
    await page.goBack();
    await expectRecord(page, 1);
    await expect(bookTitles(page)).toHaveCount(5);
    await page.reload();
    await expect(bookTitles(page)).toHaveCount(5);
    await page.goForward();
    await expectHomePage(page);
    await page.goForward();
    await expectRecord(page, 2);
    await expect(bookTitles(page)).toHaveCount(5);
    expect(api.receivedSearches).toHaveLength(2);
  });

  test('搜尋還在跑時離開再按上一頁：接著等同一次查詢，不另外查詢', async ({ page }) => {
    const searches = await holdSearches(page);
    await page.goto('/');
    await searchFor(page, '原子習慣');
    await expect(loading(page, '原子習慣')).toBeVisible();
    await goHome(page);
    await page.goBack();
    await expect(loading(page, '原子習慣')).toBeVisible();
    await searches.release();
    await expect(bookTitles(page)).toHaveCount(5);
    expect(searches.count()).toBe(1);
  });

  test('上一頁回到請求失敗的搜尋：仍是搜尋失敗，按重試才查詢', async ({ page, api }) => {
    await page.goto('/');
    api.isSearchDown = true;
    await searchFor(page, '原子習慣');
    await expect(searchFailed(page)).toBeVisible();
    api.isSearchDown = false;
    await searchFor(page, '深度工作');
    await expect(bookTitles(page)).toHaveCount(5);
    const before = api.receivedSearches.length;

    await page.goBack();
    await expect(page).toHaveURL((url) => url.searchParams.get('q') === '原子習慣');
    await expect(searchFailed(page)).toBeVisible();
    expect(api.receivedSearches).toHaveLength(before);
    await retryButton(page).click();
    await expect(bookTitles(page)).toHaveCount(5);
    expect(api.receivedSearches).toHaveLength(before + 1);
  });

  test('重試後按上一頁到還在跑的搜尋，再按下一頁：是重試前的紀錄', async ({ page, api }) => {
    const searches = await holdSearches(page);
    await page.goto('/');
    await searchFor(page, '原子習慣');
    await expect(loading(page, '原子習慣')).toBeVisible();
    await searchFor(page, '深度工作');
    await expect.poll(searches.count).toBe(2);
    await searches.release(1);
    await expect(failureNotice(page, 1)).toBeVisible();
    api.answers[failing.id] = [newBook];
    await retryButton(page).click();
    await expect.poll(searches.count).toBe(3);
    await searches.release(1);
    await expect(bookTitles(page)).toHaveCount(6);

    await page.goBack();
    await expect(loading(page, '原子習慣')).toBeVisible();
    await page.goForward();
    await expect(failureNotice(page, 1)).toBeVisible();
    await expect(bookTitles(page)).toHaveCount(5);
  });

  test('搜尋時更新書店列表失敗：沿用原本的列表，回首頁不說無法取得', async ({ page, api }) => {
    await page.clock.install();
    await page.goto('/');
    await expect(page.getByRole('button', { name: '查看支援書店' })).toBeVisible();
    await searchFor(page, '原子習慣');
    await expect(bookTitles(page)).toHaveCount(5);
    api.isBookstoreListDown = true;
    const refreshed = page.waitForResponse('**/v1/bookstores');
    await searchFor(page, '深度工作');
    await refreshed;
    await expectRecord(page, 2);
    // More time than a query takes to give up.
    await page.clock.runFor(10_000);
    await goHome(page);
    await page.clock.runFor(1000);
    await expect(page.getByText('暫時無法取得書店列表。')).toHaveCount(0);
  });

  test('等待時改排序：沿用同一次查詢；之後再搜尋才重新查詢', async ({ page }) => {
    const searches = await holdSearches(page);
    await page.goto('/');
    await searchFor(page, '原子習慣');
    await expect(loading(page, '原子習慣')).toBeVisible();
    await applyOrder(page, '價格由低至高');
    await searches.release();
    await expect(bookTitles(page).first()).toHaveText('測試書丙');
    expect(searches.count()).toBe(1);
    await goHome(page);
    await searchFor(page, '原子習慣');
    await searches.release();
    await expectRecord(page, 2);
    expect(searches.count()).toBe(2);
  });

  test('首頁連按兩次搜尋只查詢一次，也只留一筆瀏覽紀錄', async ({ page }) => {
    await page.goto('/');
    const historyLength = await page.evaluate(() => history.length);
    const searches = await holdSearches(page);
    await page.getByRole('textbox').fill('原子習慣');
    // Both come before the page can show the first one.
    await page.getByRole('textbox').evaluate((input: HTMLInputElement) => {
      input.form?.requestSubmit();
      input.form?.requestSubmit();
    });
    await searches.release();
    await expect(bookTitles(page)).toHaveCount(5);
    expect(searches.count()).toBe(1);
    expect(await page.evaluate(() => history.length)).toBe(historyLength + 1);
  });

  test('請求失敗後在搜尋欄再搜尋：不多留一筆瀏覽紀錄', async ({ page, api }) => {
    await page.goto('/');
    api.isSearchDown = true;
    await searchFor(page, '原子習慣');
    await expect(searchFailed(page)).toBeVisible();
    api.isSearchDown = false;
    await searchFor(page, '原子習慣');
    await expectResultsPage(page);
    await expect(bookTitles(page)).toHaveCount(5);
    await page.goBack();
    await expectHomePage(page);
  });
});

test.describe('離線', () => {
  test.use({ viewport: layouts.desktop.viewport });

  /** Playwright answers its routes offline too, so the search must fail by itself. */
  const goOffline = async (page: Page) => {
    await page.route('**/v1/searches?*', (route) => route.abort('internetdisconnected'));
    await page.context().setOffline(true);
  };
  const goOnline = async (page: Page) => {
    await page.context().setOffline(false);
    await page.unroute('**/v1/searches?*');
  };

  test('重試失敗的書店：回到查詢失敗，連線後可以再重試', async ({ page, api }) => {
    await page.goto('/');
    await searchFor(page, '原子習慣');
    await expect(failureNotice(page, 1)).toBeVisible();
    await goOffline(page);
    await retryButton(page).click();
    await expect(page.getByText(/^正在重新查詢 1 間書店/)).toBeVisible();
    await expect(failureNotice(page, 1)).toBeVisible();
    await expect(bookTitles(page)).toHaveCount(5);

    await goOnline(page);
    api.answers[failing.id] = [newBook];
    await retryButton(page).click();
    await expect(bookTitles(page)).toHaveCount(6);
  });

  test('只重試一家：等待時頁面還在，回到那家的失敗畫面，連線後可以再重試', async ({
    page,
    api,
  }) => {
    api.answers[failing.id] = 'failed';
    const { id } = api.addRecord('原子習慣');
    await page.goto(`/searches/${id}`);
    await page.getByRole('tab', { name: failing.displayName }).click();
    const failed = page.getByRole('heading', { name: `${failing.displayName} 查詢失敗` });
    await expect(failed).toBeVisible();
    await goOffline(page);
    await retryButton(page).click();
    await expect(page.getByRole('heading', { name: '正在重新查詢' })).toBeVisible();
    await expect(failed).toBeVisible();

    await goOnline(page);
    api.answers[failing.id] = [newBook];
    await retryButton(page).click();
    await expect(bookTitles(page)).toHaveText(['測試書新']);
  });

  test('整筆搜尋：顯示搜尋失敗，重試也會回到失敗，連線後可以再重試', async ({ page }) => {
    await page.goto('/');
    await searchFor(page, '原子習慣');
    await expectResultsPage(page);
    await goOffline(page);
    await searchFor(page, '深度工作');
    await expect(loading(page, '深度工作')).toBeVisible();
    await expect(searchFailed(page)).toBeVisible();
    await retryButton(page).click();
    await expect(loading(page, '深度工作')).toBeVisible();
    await expect(searchFailed(page)).toBeVisible();

    await goOnline(page);
    await retryButton(page).click();
    await expect(bookTitles(page)).toHaveCount(5);
  });
});
