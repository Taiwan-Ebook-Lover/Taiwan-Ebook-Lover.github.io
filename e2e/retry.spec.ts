import type { Page } from '@playwright/test';
import { type Book, booksByStore, failing, kobo, type MockApi, pubu, readmoo } from './support/mockApi';
import { type Layout, layouts } from './support/pageStates';
import {
  bookstoreSwitcher,
  bookTitles,
  applyFilter,
  applyOrder,
  expect,
  expectHomePage,
  expectToolsReady,
  filterSortButton,
  holdSearches,
  openFilter,
  searchFor,
  test,
} from './support/test';

// 重試 (#199): the transitions of docs/redesign-spec.md 4.1 and 4.2 that belong to it. The
// animations run here, as for most visitors.

const kindleBook: Book = { ...booksByStore[pubu.id][0], id: 'a1', title: '測試書己', price: 150 };
const koboTitles = booksByStore[kobo.id].map(({ title }) => title);

const tab = (page: Page, name: string | RegExp) => page.getByRole('tab', { name });
const message = (page: Page, title: string) => page.getByRole('heading', { name: title, level: 2 });
const failureNotice = (page: Page, count: number) =>
  page.getByText(`${count} 間書店查詢失敗，僅顯示已取得的結果。`, { exact: true });
const retryingNotice = (page: Page, count: number) =>
  page.getByText(`正在重新查詢 ${count} 間書店，先顯示已取得的結果。`, { exact: true });
const retryButton = (page: Page) => page.getByRole('button', { name: '重試', exact: true });
const bookStreet = (page: Page) =>
  page
    .getByRole('status')
    .filter({ has: page.getByRole('heading') })
    .locator('[data-loading-art]');

/** Opens the results of a search in which these bookstores fail. They answer again after it. */
const openFailedRecord = async (page: Page, api: MockApi, ids: string[], failedIds: string[]) => {
  for (const id of failedIds) api.answers[id] = 'failed';
  const record = api.addRecord('小王子', ids);
  for (const id of failedIds) delete api.answers[id];
  await page.goto(`/searches/${record.id}`);
  await expect(retryButton(page)).toBeVisible();
  await expectToolsReady(page);
  return record;
};

const openList = async (page: Page, layout: Layout) => {
  if (layout !== 'desktop') await bookstoreSwitcher(page).click();
};

const closeList = async (page: Page, layout: Layout) => {
  if (layout === 'desktop') return;
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: '切換書店' })).toBeHidden();
};

const chooseBookstore = async (page: Page, layout: Layout, name: string) => {
  await openList(page, layout);
  await tab(page, name).click();
  await expect(page.getByRole('dialog', { name: '切換書店' })).toBeHidden();
};

/** What the list says about these bookstores, as a screen reader reads it. */
const expectStatuses = async (page: Page, layout: Layout, statuses: Record<string, string>) => {
  await openList(page, layout);
  for (const [name, status] of Object.entries(statuses)) {
    await expect(tab(page, name)).toHaveAccessibleName(`${name} ${status}`);
  }
  await closeList(page, layout);
};

const expectAddress = (page: Page, id: string) =>
  expect(page).toHaveURL((url) => url.pathname === `/searches/${id}`);

for (const layout of ['desktop', 'tablet', 'phone'] as const) {
  const { label, viewport } = layouts[layout];

  test.describe(`重試${label}`, () => {
    test.use({ viewport });

    test('Partial → Ready：批次重試只查失敗的書店，其他書留著，回來後筆數與排序重算', async ({
      page,
      api,
    }) => {
      const { id } = await openFailedRecord(
        page,
        api,
        [readmoo.id, kobo.id, pubu.id, failing.id],
        [kobo.id, failing.id],
      );
      await page.goto(`/searches/${id}?order=priceAsc`);
      await expect(bookTitles(page)).toHaveText(['測試書戊', '測試書甲', '測試書乙']);
      await expectToolsReady(page);
      const searches = await holdSearches(page);
      api.answers[failing.id] = [kindleBook];

      await retryButton(page).click();
      await expect(retryingNotice(page, 2)).toBeVisible();
      await expect(retryButton(page)).toBeHidden();
      await expect(bookTitles(page)).toHaveText(['測試書戊', '測試書甲', '測試書乙']);
      await expect(page.getByRole('banner')).toContainText('3 筆');
      await expectStatuses(page, layout, {
        [readmoo.displayName]: '2 筆',
        [pubu.displayName]: '1 筆',
        [kobo.displayName]: '查詢中',
        [failing.displayName]: '查詢中',
      });

      await searches.release();
      await expect(bookTitles(page)).toHaveText([
        '測試書丙',
        '測試書己',
        '測試書戊',
        '測試書甲',
        '測試書丁',
        '測試書乙',
      ]);
      await expect(page.getByRole('banner')).toContainText('6 筆');
      await expect(page.getByText(/間書店/)).toHaveCount(0);
      await expectStatuses(page, layout, {
        [readmoo.displayName]: '2 筆',
        [kobo.displayName]: '2 筆',
        [failing.displayName]: '1 筆',
      });
      await expectAddress(page, id);
      expect(api.receivedSearches).toEqual([
        { keyword: '小王子', bookstoreIds: [kobo.id, failing.id] },
      ]);
    });

    test('Partial → Partial：重試後仍有失敗的書店，可以再重試', async ({ page, api }) => {
      await openFailedRecord(page, api, [readmoo.id, kobo.id, failing.id], [kobo.id, failing.id]);
      await expect(failureNotice(page, 2)).toBeVisible();

      await retryButton(page).click();
      await expect(failureNotice(page, 1)).toBeVisible();
      await expect(bookTitles(page)).toHaveCount(4);
      await expectStatuses(page, layout, {
        [kobo.displayName]: '2 筆',
        [failing.displayName]: '查詢失敗',
      });

      // Only the bookstore that still fails is searched, and no book comes twice.
      api.answers[failing.id] = [kindleBook];
      await retryButton(page).click();
      await expect(bookTitles(page)).toHaveCount(5);
      expect(api.receivedSearches.map(({ bookstoreIds }) => bookstoreIds)).toEqual([
        [kobo.id, failing.id],
        [failing.id],
      ]);
    });

    test('Partial → Empty：都恢復而且沒有書時顯示查無搜尋結果，等待中不說查無結果', async ({
      page,
      api,
    }) => {
      api.answers[readmoo.id] = [];
      await openFailedRecord(page, api, [readmoo.id, kobo.id], [kobo.id]);
      api.answers[kobo.id] = [];
      const searches = await holdSearches(page);

      await retryButton(page).click();
      await expect(message(page, '正在重新查詢')).toBeVisible();
      await expect(message(page, '查無搜尋結果')).toBeHidden();
      await searches.release();
      await expect(message(page, '查無搜尋結果')).toBeVisible();
      await expect(failureNotice(page, 1)).toBeHidden();
    });

    test('驗收路徑 E：單店重試只查 Kobo，中央是 Book Street，成功後顯示它的書', async ({
      page,
      api,
    }) => {
      const { id } = await openFailedRecord(
        page,
        api,
        [readmoo.id, kobo.id, failing.id],
        [kobo.id, failing.id],
      );
      await chooseBookstore(page, layout, kobo.displayName);
      await expect(message(page, `${kobo.displayName} 查詢失敗`)).toBeVisible();
      const searches = await holdSearches(page);

      await retryButton(page).click();
      await expect(message(page, '正在重新查詢')).toBeVisible();
      await expect(bookStreet(page)).toBeVisible();
      await expect(page.getByRole('banner')).toContainText(kobo.displayName);
      await expectStatuses(page, layout, {
        [readmoo.displayName]: '2 筆',
        [kobo.displayName]: '查詢中',
        [failing.displayName]: '查詢失敗',
      });

      await searches.release();
      await expect(bookTitles(page)).toHaveText(koboTitles);
      await expect(page.getByRole('banner')).toContainText(kobo.displayName);
      await expect(page.locator('[data-loading-art]')).toHaveCount(0);
      await expectStatuses(page, layout, {
        [readmoo.displayName]: '2 筆',
        [kobo.displayName]: '2 筆',
        [failing.displayName]: '查詢失敗',
      });
      await expectAddress(page, id);
      expect(api.receivedSearches).toEqual([{ keyword: '小王子', bookstoreIds: [kobo.id] }]);
    });

    test('單店重試成功但 0 筆：查詢完成的畫面，查看全部結果回到全部', async ({ page, api }) => {
      await openFailedRecord(page, api, [readmoo.id, kobo.id], [kobo.id]);
      api.answers[kobo.id] = [];
      await chooseBookstore(page, layout, kobo.displayName);
      await retryButton(page).click();

      await expect(message(page, '查詢完成，沒有符合的書籍')).toBeVisible();
      await expect(page.getByRole('main')).toContainText(kobo.displayName);
      await expectStatuses(page, layout, { [kobo.displayName]: '0 筆' });
      await page.getByRole('main').getByRole('button', { name: '查看全部結果' }).click();
      await expect(bookTitles(page)).toHaveCount(2);
      await expect(failureNotice(page, 1)).toBeHidden();
    });

    test('單店重試再次失敗：回到該店的失敗畫面，可以再重試', async ({ page, api }) => {
      await openFailedRecord(page, api, [readmoo.id, kobo.id], [kobo.id]);
      api.answers[kobo.id] = 'failed';
      await chooseBookstore(page, layout, kobo.displayName);
      const searches = await holdSearches(page);
      await retryButton(page).click();
      await expect(message(page, '正在重新查詢')).toBeVisible();
      await searches.release();
      await expect(message(page, `${kobo.displayName} 查詢失敗`)).toBeVisible();

      delete api.answers[kobo.id];
      await retryButton(page).click();
      await searches.release();
      await expect(bookTitles(page)).toHaveText(koboTitles);
    });

    test('Error → Loading：全部失敗後重試，用同一份關鍵字與書店，網址不變', async ({
      page,
      api,
    }) => {
      const ids = [readmoo.id, kobo.id];
      const { id } = await openFailedRecord(page, api, ids, ids);
      await expect(message(page, '搜尋失敗')).toBeVisible();
      const searches = await holdSearches(page);

      await retryButton(page).click();
      await expect(message(page, '正在搜尋「小王子」')).toBeVisible();
      await expect(bookStreet(page)).toBeVisible();
      await expectStatuses(page, layout, {
        [readmoo.displayName]: '查詢中',
        [kobo.displayName]: '查詢中',
      });

      await searches.release();
      await expect(bookTitles(page)).toHaveCount(4);
      await expectAddress(page, id);
      expect(api.receivedSearches).toEqual([{ keyword: '小王子', bookstoreIds: ids }]);
    });

    test('搜尋的請求失敗後重試：整筆重查同一份搜尋設定，不用搜尋欄裡還沒送出的字', async ({
      page,
      api,
    }) => {
      api.isSearchDown = true;
      const address = `/searches?q=小王子&bookstores=${readmoo.id}&bookstores=${kobo.id}&order=priceDesc`;
      await page.goto(address);
      await expect(message(page, '搜尋失敗')).toBeVisible();
      await expectToolsReady(page);
      api.isSearchDown = false;
      const before = api.receivedSearches.length;
      const searches = await holdSearches(page);
      if (layout !== 'phone') await page.getByRole('textbox').fill('還沒送出');

      await retryButton(page).click();
      await expect(message(page, '正在搜尋「小王子」')).toBeVisible();
      await expect(bookStreet(page)).toBeVisible();
      await searches.release();
      await expect(bookTitles(page)).toHaveText(['測試書乙', '測試書丁', '測試書甲', '測試書丙']);
      expect(api.receivedSearches.slice(before)).toEqual([
        { keyword: '小王子', bookstoreIds: [readmoo.id, kobo.id] },
      ]);
    });

    test('重試成功後改排序：不發請求，合併後的結果重新排列；再換書店範圍時重新查詢', async ({
      page,
      api,
    }) => {
      const { id } = await openFailedRecord(page, api, [readmoo.id, kobo.id, pubu.id], [kobo.id]);
      await retryButton(page).click();
      await expect(bookTitles(page)).toHaveCount(5);
      const afterRetry = [{ keyword: '小王子', bookstoreIds: [kobo.id] }];
      expect(api.receivedSearches).toEqual(afterRetry);

      await applyOrder(page, '價格由低至高');
      await expect(bookTitles(page)).toHaveText([
        '測試書丙',
        '測試書戊',
        '測試書甲',
        '測試書丁',
        '測試書乙',
      ]);
      await applyOrder(page, '價格由高至低');
      await expect(bookTitles(page)).toHaveText([
        '測試書乙',
        '測試書丁',
        '測試書甲',
        '測試書戊',
        '測試書丙',
      ]);
      await expectAddress(page, id);
      await expect(failureNotice(page, 1)).toBeHidden();
      // The same bookstores again keep the answers of the retry too.
      await openFilter(page);
      await applyFilter(page);
      await expect(bookTitles(page)).toHaveCount(5);
      expect(api.receivedSearches).toEqual(afterRetry);

      // The new search has its own answers, which differ from the ones of the retry.
      api.answers[kobo.id] = [kindleBook];
      await openFilter(page);
      await page.getByRole('checkbox', { name: pubu.displayName }).uncheck();
      await applyFilter(page);
      await expect(bookTitles(page)).toHaveText(['測試書乙', '測試書甲', '測試書己']);
      await expect(page).not.toHaveURL((url) => url.pathname === `/searches/${id}`);
      expect(new URL(page.url()).search).toBe('?order=priceDesc');
      expect(api.receivedSearches).toEqual([
        ...afterRetry,
        { keyword: '小王子', bookstoreIds: [readmoo.id, kobo.id] },
      ]);
    });

    test('重試中套用新的書店範圍：晚到的回應不影響新結果', async ({ page, api }) => {
      const { id } = await openFailedRecord(page, api, [readmoo.id, kobo.id, pubu.id], [kobo.id]);
      const searches = await holdSearches(page);
      await retryButton(page).click();
      await expect(retryingNotice(page, 1)).toBeVisible();

      // Kobo stays in the search, so that a late answer has a place where it could show up.
      await expect(filterSortButton(page)).toBeEnabled();
      await openFilter(page);
      await page.getByRole('checkbox', { name: pubu.displayName }).uncheck();
      await applyFilter(page);
      await expect.poll(searches.count).toBe(2);
      await searches.release(1);
      const titles = ['測試書甲', '測試書乙', ...koboTitles];
      await expect(bookTitles(page)).toHaveText(titles);
      await expect(page).not.toHaveURL((url) =>
        ['/searches', `/searches/${id}`].includes(url.pathname),
      );

      api.answers[kobo.id] = [kindleBook];
      await searches.release();
      await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 300)));
      await expect(bookTitles(page)).toHaveText(titles);
      await expect(retryingNotice(page, 1)).toBeHidden();
      expect(searches.count()).toBe(2);
    });

    test('重試中從範圍移除那家書店：不再列出，晚到的回應也不會帶回來', async ({ page, api }) => {
      await openFailedRecord(page, api, [readmoo.id, kobo.id, pubu.id], [kobo.id]);
      const searches = await holdSearches(page);
      await retryButton(page).click();
      await expectStatuses(page, layout, { [kobo.displayName]: '查詢中' });

      await openFilter(page);
      await page.getByRole('checkbox', { name: kobo.displayName }).uncheck();
      await applyFilter(page);
      await expect.poll(searches.count).toBe(2);
      await searches.release(1);
      const titles = ['測試書甲', '測試書乙', '測試書戊'];
      await expect(bookTitles(page)).toHaveText(titles);

      await searches.release();
      await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 300)));
      await expect(bookTitles(page)).toHaveText(titles);
      await openList(page, layout);
      await expect(tab(page, readmoo.displayName)).toBeVisible();
      await expect(tab(page, kobo.displayName)).toHaveCount(0);
    });
  });
}

test.describe('重試的請求', () => {
  test.use({ viewport: layouts.desktop.viewport });

  test('連按兩次重試只送出一次；單店等待中時，批次重試不包含它', async ({ page, api }) => {
    await openFailedRecord(page, api, [readmoo.id, kobo.id, failing.id], [kobo.id, failing.id]);
    const searches = await holdSearches(page);
    await tab(page, kobo.displayName).click();
    // Both clicks come before the page can draw the first one.
    await retryButton(page).evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
    });
    await expect(message(page, '正在重新查詢')).toBeVisible();
    await tab(page, /^全部/).click();
    await expect(failureNotice(page, 1)).toBeVisible();
    await retryButton(page).click();
    await expect(retryingNotice(page, 2)).toBeVisible();

    // The second request answers first. Each one changes only its own bookstore.
    await expect.poll(searches.count).toBe(2);
    await searches.release(1);
    await expect(failureNotice(page, 1)).toBeVisible();
    await expect(tab(page, kobo.displayName)).toHaveAccessibleName(`${kobo.displayName} 查詢中`);
    await searches.release();
    await expect(bookTitles(page)).toHaveCount(4);
    expect(searches.count()).toBe(2);
    expect(api.receivedSearches.map(({ bookstoreIds }) => bookstoreIds)).toEqual([
      [failing.id],
      [kobo.id],
    ]);
  });

  test('整筆重查連按兩次只送出一次', async ({ page, api }) => {
    api.isSearchDown = true;
    await page.goto('/searches?q=小王子');
    await expect(message(page, '搜尋失敗')).toBeVisible();
    api.isSearchDown = false;
    const searches = await holdSearches(page);
    await retryButton(page).evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
    });
    await searches.release();
    await expect(bookTitles(page)).toHaveCount(5);
    expect(searches.count()).toBe(1);
  });

  test('整筆重查不多留一筆瀏覽紀錄，上一頁回到搜尋之前的頁面', async ({ page, api }) => {
    await page.goto('/');
    api.isSearchDown = true;
    await searchFor(page, '小王子');
    await expect(message(page, '搜尋失敗')).toBeVisible();
    api.isSearchDown = false;
    await retryButton(page).click();
    await expect(bookTitles(page)).toHaveCount(5);
    await page.goBack();
    await expectHomePage(page);
  });

  test('重試中送出新的關鍵字：晚到的回應不影響新結果，也不影響之後再次的重試', async ({
    page,
    api,
  }) => {
    const { id } = await openFailedRecord(page, api, [readmoo.id, kobo.id], [kobo.id]);
    const searches = await holdSearches(page);
    await retryButton(page).click();
    await expect(retryingNotice(page, 1)).toBeVisible();

    await searchFor(page, '大亨小傳');
    await expect(message(page, '正在搜尋「大亨小傳」')).toBeVisible();
    await searches.release(1);
    await expect(page).not.toHaveURL((url) => ['/searches', `/searches/${id}`].includes(url.pathname));
    await expect(bookTitles(page)).toHaveCount(4);

    // Back at the first search, which is as it was before the retry.
    await page.goBack();
    await expectAddress(page, id);
    await expect(failureNotice(page, 1)).toBeVisible();
    await expect(bookTitles(page)).toHaveCount(2);
    await retryButton(page).click();
    await expect(retryingNotice(page, 1)).toBeVisible();

    // The answer of the first retry comes now, and is not the one that the page waits for.
    await expect.poll(searches.count).toBe(3);
    api.answers[kobo.id] = [kindleBook];
    await searches.release();
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 300)));
    await expect(retryingNotice(page, 1)).toBeVisible();
    await expect(bookTitles(page)).toHaveCount(2);
    delete api.answers[kobo.id];
    await searches.release();
    await expect(bookTitles(page)).toHaveText(['測試書甲', '測試書乙', ...koboTitles]);
  });

  test('分享的連結、重新整理與上一頁都是原本那筆紀錄，可以再重試', async ({
    page,
    api,
    newVisitor,
  }) => {
    const { id } = await openFailedRecord(page, api, [readmoo.id, kobo.id], [kobo.id]);
    const retry = async () => {
      await retryButton(page).click();
      await expect(bookTitles(page)).toHaveCount(4);
    };
    const expectOriginal = async (visitor: Page) => {
      await expectAddress(visitor, id);
      await expect(failureNotice(visitor, 1)).toBeVisible();
      await expect(bookTitles(visitor)).toHaveCount(2);
    };
    await retry();

    // A new order keeps the answers of the retry.
    await applyOrder(page, '價格由低至高');
    await expect(page).toHaveURL(/order=priceAsc/);
    await expect(bookTitles(page)).toHaveText(['測試書丙', '測試書甲', '測試書丁', '測試書乙']);

    const visitor = await newVisitor();
    await visitor.goto(page.url());
    await expectOriginal(visitor);

    await page.reload();
    await expectOriginal(page);
    await retry();
    await page.getByRole('link', { name: '回首頁' }).click();
    await page.goBack();
    await expectOriginal(page);
    await retry();
    expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain(
      '測試書',
    );
  });

  test('新的搜尋還在跑時按上一頁：也是原本那筆紀錄', async ({ page, api }) => {
    const { id } = await openFailedRecord(page, api, [readmoo.id, kobo.id], [kobo.id]);
    await retryButton(page).click();
    await expect(bookTitles(page)).toHaveCount(4);
    await holdSearches(page);
    await searchFor(page, '大亨小傳');
    await expect(message(page, '正在搜尋「大亨小傳」')).toBeVisible();
    await page.goBack();
    await expectAddress(page, id);
    await expect(failureNotice(page, 1)).toBeVisible();
    await expect(bookTitles(page)).toHaveCount(2);
  });

  test('全部失敗而只重試一家：看全部時說正在重新查詢，其他家仍可重試', async ({ page, api }) => {
    const ids = [readmoo.id, kobo.id];
    await openFailedRecord(page, api, ids, ids);
    const searches = await holdSearches(page);
    await tab(page, kobo.displayName).click();
    await retryButton(page).click();
    await tab(page, /^全部/).click();
    await expect(message(page, '正在重新查詢')).toBeVisible();
    await expect(message(page, '搜尋失敗')).toBeHidden();
    await expect(failureNotice(page, 1)).toBeVisible();
    await searches.release();
    await expect(bookTitles(page)).toHaveText(koboTitles);
  });

  test('重試的請求失敗：書店仍是查詢失敗，其他結果不變', async ({ page, api }) => {
    await openFailedRecord(page, api, [readmoo.id, kobo.id], [kobo.id]);
    api.isSearchDown = true;
    await retryButton(page).click();
    await expect(retryingNotice(page, 1)).toBeVisible();
    await expect(failureNotice(page, 1)).toBeVisible();
    await expect(bookTitles(page)).toHaveCount(2);
  });

  test('書店在重試前停服：API 改回其他書店的結果，不混進這次搜尋', async ({ page, api }) => {
    await openFailedRecord(page, api, [readmoo.id, kobo.id], [kobo.id]);
    api.bookstores = api.bookstores.filter(({ id }) => id !== kobo.id);
    const answered = page.waitForResponse('**/v1/searches?*');
    await retryButton(page).click();
    await answered;
    await expect(failureNotice(page, 1)).toBeVisible();
    await expect(bookTitles(page)).toHaveCount(2);
    await expect(page.getByRole('tab')).toHaveCount(3);
  });

  test('書店停服後：重試仍列為失敗，下一次搜尋才不再列出', async ({ page, api }) => {
    await openFailedRecord(page, api, [readmoo.id, kobo.id], [kobo.id]);
    api.bookstores = api.bookstores.map((store) =>
      store.id === kobo.id ? { ...store, isOnline: false, status: 'Inactive' } : store,
    );
    const answered = page.waitForResponse('**/v1/searches?*');
    await retryButton(page).click();
    await answered;
    await expect(tab(page, kobo.displayName)).toHaveAccessibleName(`${kobo.displayName} 查詢失敗`);

    await searchFor(page, '大亨小傳');
    await expect(message(page, '正在搜尋「大亨小傳」')).toBeHidden();
    await expect(tab(page, readmoo.displayName)).toHaveAccessibleName(`${readmoo.displayName} 2 筆`);
    await expect(tab(page, kobo.displayName)).toHaveCount(0);
    await expect(failureNotice(page, 1)).toHaveCount(0);
  });

  test('書店停服後回首頁搜尋同一個關鍵字：重新判斷資格，不再列出', async ({ page, api }) => {
    await page.goto('/');
    api.answers[kobo.id] = 'failed';
    await searchFor(page, '小王子');
    await expect(failureNotice(page, 2)).toBeVisible();
    api.bookstores = api.bookstores.map((store) =>
      store.id === kobo.id ? { ...store, isOnline: false, status: 'Inactive' } : store,
    );
    await page.getByRole('link', { name: '回首頁' }).click();
    await expectHomePage(page);

    await searchFor(page, '小王子');
    await expect(failureNotice(page, 1)).toBeVisible();
    await expect(tab(page, readmoo.displayName)).toHaveAccessibleName(`${readmoo.displayName} 2 筆`);
    await expect(tab(page, kobo.displayName)).toHaveCount(0);
    expect(api.receivedSearches).toHaveLength(2);
  });

  test('開啟紀錄的請求失敗：重試再讀同一筆紀錄，不另外搜尋', async ({ page, api }) => {
    const { id } = api.addRecord('小王子', [readmoo.id]);
    let isDown = true;
    await page.route(`**/v1/searches/${id}`, (route) =>
      isDown
        ? route.fulfill({ status: 500, json: {}, headers: { 'access-control-allow-origin': '*' } })
        : route.fallback(),
    );
    await page.goto(`/searches/${id}`);
    await expect(message(page, '搜尋失敗')).toBeVisible();
    isDown = false;
    await retryButton(page).click();
    await expect(bookTitles(page)).toHaveCount(2);
    expect(api.receivedSearches).toEqual([]);
  });

  test('用鍵盤重試：按鈕消失後，焦點在結果開頭', async ({ page, api }) => {
    await openFailedRecord(page, api, [readmoo.id, kobo.id], [kobo.id]);
    await retryButton(page).focus();
    await page.keyboard.press('Enter');
    await expect(bookTitles(page)).toHaveCount(4);
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  });
});

test.describe('系統要求減少動態', () => {
  test.use({ viewport: layouts.phone.viewport, contextOptions: { reducedMotion: 'reduce' } });

  test('重試中的動畫是靜態的，回應後一樣換成結果', async ({ page, api }) => {
    await openFailedRecord(page, api, [readmoo.id, kobo.id], [kobo.id]);
    await chooseBookstore(page, 'phone', kobo.displayName);
    const searches = await holdSearches(page);
    await retryButton(page).click();
    await expect(bookStreet(page)).toBeVisible();
    expect(
      await bookStreet(page).evaluate((host) => host.shadowRoot?.getAnimations().length),
    ).toBe(0);
    await searches.release();
    await expect(bookTitles(page)).toHaveText(koboTitles);
  });
});
