import type { Page } from '@playwright/test';
import { booksByStore, failing, kobo, pubu, readmoo } from './support/mockApi';
import {
  applyHomeFilter,
  applyHomeOrder,
  bookstoreSwitcher,
  bookTitles,
  applyOrder,
  applyFilter,
  expect,
  expectHomePage,
  expectResultsPage,
  holdSearches,
  homeFilterButton,
  homeOrderButton,
  keywordInput,
  openedAddress,
  searchFor,
  switchBookstore,
  test,
  expectBookstoreTabs,
  openFilter,
  openSort,
  openApp,
  openMore,
  openShare,
} from './support/test';

type Parameters = Record<string, unknown>;

/** What the site handed to Google Analytics, as the commands of gtag.js. Nothing is sent. */
const commands = (page: Page) =>
  page.evaluate(() =>
    ((window as { dataLayer?: ArrayLike<unknown>[] }).dataLayer ?? []).map((command) =>
      Array.from(command),
    ),
  );

const events = async (page: Page, name: string) =>
  (await commands(page))
    .filter(([command, event]) => command === 'event' && event === name)
    .map(([, , parameters]) => parameters as Parameters);

const expectEvents = (page: Page, name: string, expected: Parameters[]) =>
  expect
    .poll(() => events(page, name))
    .toEqual(expected.map((parameters) => expect.objectContaining(parameters)));

const pagePaths = async (page: Page) =>
  (await events(page, 'page_view')).map(
    ({ page_location }) => new URL(page_location as string).pathname,
  );

const openHome = async (page: Page) => {
  await page.goto('/');
  await expectHomePage(page);
};

const search = async (page: Page) => {
  await openHome(page);
  await searchFor(page, '小王子');
  await expectResultsPage(page);
  return new URL(page.url()).pathname;
};

test.describe('頁面瀏覽', () => {
  test('一次搜尋只算一次瀏覽，改排序不算', async ({ page }) => {
    const record = await search(page);
    await expect.poll(() => pagePaths(page)).toEqual(['/', record]);

    await applyOrder(page, '價格由低至高');
    await expect(page).toHaveURL(/order=priceAsc/);
    await page.getByRole('tab', { name: kobo.displayName }).click();
    expect(await pagePaths(page)).toEqual(['/', record]);
  });

  test('在結果頁再搜尋、回首頁、上一頁，各算一次', async ({ page }) => {
    const first = await search(page);
    await searchFor(page, '國王');
    await expect(page).toHaveURL((url) => url.pathname !== first && url.pathname !== '/searches');
    const second = new URL(page.url()).pathname;
    await page.getByRole('link', { name: '回首頁' }).click();
    await expectHomePage(page);
    await page.goBack();
    await expectResultsPage(page);

    await expect.poll(() => pagePaths(page)).toEqual(['/', first, second, '/', second]);
    const [home, results] = await events(page, 'page_view');
    expect(home).toMatchObject({ content_group: 'home', page_title: '台灣電子書搜尋' });
    expect(results).toMatchObject({
      content_group: 'results',
      page_referrer: new URL('/', page.url()).href,
    });
  });

  test('直接開啟帶關鍵字的連結，算一次瀏覽與一次搜尋', async ({ page }) => {
    await page.goto('/searches?q=小王子');
    await expectResultsPage(page);

    await expect.poll(() => pagePaths(page)).toEqual([new URL(page.url()).pathname]);
    await expectEvents(page, 'search', [{ search_term: '小王子', search_origin: 'link' }]);
  });

  test('搜尋失敗時，瀏覽算在搜尋的網址', async ({ page, api }) => {
    api.isSearchDown = true;
    await openHome(page);
    await searchFor(page, '小王子');
    await expect(page.getByText('暫時無法取得搜尋結果，請稍後再試。')).toBeVisible();

    await expect.poll(() => pagePaths(page)).toEqual(['/', '/searches']);
    await expectEvents(page, 'search_error', [{ search_term: '小王子' }]);
    expect(await events(page, 'view_search_results')).toEqual([]);
  });
});

test.describe('搜尋', () => {
  test('重試書店送 retry_bookstores，不算另一次搜尋', async ({ page }) => {
    await search(page);
    const retry = page.getByRole('button', { name: '重試', exact: true });
    await retry.click();
    await expectEvents(page, 'retry_bookstores', [{ tab: 'all', bookstore_count: 1 }]);
    await expect(retry).toBeVisible();

    await page.getByRole('tab', { name: failing.displayName }).click();
    await retry.click();
    await expectEvents(page, 'retry_bookstores', [
      { tab: 'all', bookstore_count: 1 },
      { tab: failing.id, bookstore_count: 1 },
    ]);
    await expect(retry).toBeVisible();
    expect(await events(page, 'search')).toHaveLength(1);
    expect(await events(page, 'view_search_results')).toHaveLength(1);
    expect(await pagePaths(page)).toHaveLength(2);
  });

  test('同一個關鍵字再搜尋一次，算另一次搜尋與另一次看到結果', async ({ page, api }) => {
    await search(page);
    await page.getByRole('link', { name: '回首頁' }).click();
    await expectHomePage(page);
    await searchFor(page, '小王子');
    await expectResultsPage(page);
    await expect(page).toHaveURL(/e2eRecord2$/);
    expect(api.receivedSearches).toHaveLength(2);
    expect(await events(page, 'search')).toHaveLength(2);
    expect(await events(page, 'view_search_results')).toHaveLength(2);
  });

  test('被新的搜尋取代、沒有顯示過的結果，晚到時不算看到結果', async ({ page }) => {
    await openHome(page);
    const searches = await holdSearches(page);
    await searchFor(page, '小王子');
    await expect(page.getByRole('heading', { name: '正在搜尋「小王子」' })).toBeVisible();
    await searchFor(page, '國王');
    await expect.poll(searches.count).toBe(2);
    await searches.release(1);
    await expectResultsPage(page);
    await searches.release();
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 300)));

    expect((await events(page, 'search')).map(({ search_term }) => search_term)).toEqual([
      '小王子',
      '國王',
    ]);
    await expectEvents(page, 'view_search_results', [{ search_term: '國王' }]);
  });

  test('等待時離開不算看到結果；按上一頁看到時才算一次，也不算另一次搜尋', async ({ page }) => {
    await openHome(page);
    const searches = await holdSearches(page);
    await searchFor(page, '小王子');
    await expect(page.getByRole('heading', { name: '正在搜尋「小王子」' })).toBeVisible();
    await page.getByRole('link', { name: '回首頁' }).click();
    await expectHomePage(page);
    await searches.release();
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 300)));
    await expectHomePage(page);
    expect(await events(page, 'view_search_results')).toEqual([]);

    await page.goBack();
    await expectResultsPage(page);
    await expectEvents(page, 'view_search_results', [{ search_term: '小王子' }]);
    expect(await events(page, 'search')).toHaveLength(1);
    expect(searches.count()).toBe(1);
  });

  test('等待時改排序，看到結果仍只算一次', async ({ page }) => {
    await openHome(page);
    const searches = await holdSearches(page);
    await searchFor(page, '小王子');
    await expect(page.getByRole('heading', { name: '正在搜尋「小王子」' })).toBeVisible();
    await applyOrder(page, '價格由低至高');
    await searches.release();
    await expectResultsPage(page);
    await expectEvents(page, 'view_search_results', [{ search_term: '小王子' }]);
    expect(await events(page, 'search')).toHaveLength(1);
  });

  test('請求失敗後重試是一次新的搜尋，來源是 retry', async ({ page, api }) => {
    api.isSearchDown = true;
    await openHome(page);
    await searchFor(page, '小王子');
    await expect(page.getByText('暫時無法取得搜尋結果，請稍後再試。')).toBeVisible();
    api.isSearchDown = false;
    await page.getByRole('button', { name: '重試' }).click();
    await expectResultsPage(page);
    await expectEvents(page, 'search', [
      { search_term: '小王子', search_origin: 'home' },
      { search_term: '小王子', search_origin: 'retry' },
    ]);
    await expectEvents(page, 'retry_bookstores', []);
  });

  test('記下關鍵字、來源、篩選、排序與結果數', async ({ page }) => {
    await openHome(page);
    await applyHomeFilter(page, [readmoo.displayName, kobo.displayName, pubu.displayName]);
    await applyHomeOrder(page, '價格由高至低');
    await searchFor(page, '小王子');
    await expectResultsPage(page);

    await expectEvents(page, 'filter_bookstores', [
      { bookstore_filter: 'some', bookstore_count: 3, content_group: 'home' },
    ]);
    await expectEvents(page, 'change_order', [{ order: 'priceDesc', content_group: 'home' }]);
    await expectEvents(page, 'search', [
      {
        search_term: '小王子',
        search_origin: 'home',
        bookstore_filter: 'some',
        bookstore_count: 3,
        order: 'priceDesc',
      },
    ]);
    await expectEvents(page, 'view_search_results', [
      { search_term: '小王子', result_count: 5, bookstore_count: 3, failed_bookstore_count: 0 },
    ]);
  });

  test('套用沒有改的篩選與排序、或取消彈窗，不算一次篩選或排序', async ({ page }) => {
    await openHome(page);
    await applyHomeFilter(page, 'all');
    await applyHomeOrder(page, '綜合排序');
    await homeFilterButton(page).click();
    await page.getByRole('button', { name: '取消全選' }).click();
    await page.keyboard.press('Escape');
    await homeOrderButton(page).click();
    await page.getByRole('radio', { name: '價格由低至高' }).check();
    await page.getByRole('button', { name: '取消', exact: true }).click();
    await searchFor(page, '小王子');
    await expectResultsPage(page);

    await expectEvents(page, 'search', [{ bookstore_filter: 'all', order: 'default' }]);
    await expectEvents(page, 'view_search_results', [
      { result_count: 5, bookstore_count: 4, failed_bookstore_count: 1 },
    ]);
    expect(await events(page, 'filter_bookstores')).toEqual([]);
    expect(await events(page, 'change_order')).toEqual([]);
  });

  test('在結果頁套用沒有改的篩選與排序、或取消，不算一次篩選或排序', async ({ page }) => {
    await search(page);
    await openFilter(page);
    await applyFilter(page);
    await applyOrder(page, '綜合排序');
    await openFilter(page);
    await page.getByRole('checkbox', { name: kobo.displayName }).uncheck();
    await page.keyboard.press('Escape');
    await openSort(page);
    await page.getByRole('radio', { name: '價格由低至高' }).check();
    await page.keyboard.press('Escape');

    // A later event has arrived, so an earlier one would have too.
    await page.getByRole('tab', { name: kobo.displayName }).click();
    await expectEvents(page, 'select_bookstore_tab', [
      { tab: kobo.id, content_group: 'results' },
    ]);
    expect(await events(page, 'filter_bookstores')).toEqual([]);
    expect(await events(page, 'change_order')).toEqual([]);
  });

  test('在結果頁上方再搜尋與改排序', async ({ page }) => {
    await search(page);
    await applyOrder(page, '價格由低至高');
    await openFilter(page);
    await page.getByRole('button', { name: '取消全選' }).click();
    await page.getByRole('checkbox', { name: kobo.displayName }).check();
    await applyFilter(page);
    await expectBookstoreTabs(page, ['全部', kobo.displayName]);

    await expectEvents(page, 'change_order', [{ order: 'priceAsc', content_group: 'results' }]);
    await expectEvents(page, 'filter_bookstores', [
      { bookstore_filter: 'some', bookstore_count: 1, content_group: 'results' },
    ]);
    await expectEvents(page, 'search', [
      { search_origin: 'home' },
      { search_origin: 'results_bar', bookstore_count: 1, order: 'priceAsc' },
    ]);
  });

  test.describe('手機', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('在底部的搜尋欄再搜尋', async ({ page }) => {
      await search(page);
      await keywordInput(page).fill('國王');
      await keywordInput(page).press('Enter');
      await expectResultsPage(page);

      await expectEvents(page, 'search', [
        { search_origin: 'home' },
        { search_term: '國王', search_origin: 'results_bar' },
      ]);
    });

    test('在結果頁打開下載 App 再點商店', async ({ page }) => {
      await search(page);
      await openApp(page);
      await openedAddress(page, page.getByRole('link', { name: 'Google Play Store' }));

      await expectEvents(page, 'open_get_app', [{}]);
      await expectEvents(page, 'click_google_play', [{ link_domain: 'play.google.com' }]);
    });
  });
});

test.describe('結果頁', () => {
  test.beforeEach(async ({ page }) => {
    await search(page);
  });

  test('點書算一次導流，帶書店與位置', async ({ page }) => {
    const [, book] = booksByStore[kobo.id];
    await page.getByRole('tab', { name: kobo.displayName }).click();
    await openedAddress(page, bookTitles(page).nth(1));

    await expectEvents(page, 'select_bookstore_tab', [{ tab: kobo.id }]);
    await expectEvents(page, 'click_book', [
      {
        bookstore_id: kobo.id,
        bookstore_name: kobo.displayName,
        position: 2,
        tab: kobo.id,
        has_price: true,
        link_url: book.link,
        link_domain: 'books.example.com',
        outbound: true,
      },
    ]);
  });

  test('收合側欄、打開切換書店、選書店與回到頁首', async ({ page }) => {
    await page.getByRole('button', { name: '書店側欄' }).click();
    await page.getByRole('button', { name: '切換書店' }).click();
    await page
      .getByRole('dialog', { name: '切換書店' })
      .getByRole('tab', { name: kobo.displayName })
      .click();
    await expect(page.getByRole('dialog', { name: '切換書店' })).toBeHidden();
    await page.getByRole('button', { name: '書店側欄' }).click();
    await page.getByRole('link', { name: '回首頁' }).click();
    await expectHomePage(page);

    await expectEvents(page, 'toggle_sidebar', [{ sidebar: 'collapsed' }, { sidebar: 'expanded' }]);
    await expectEvents(page, 'open_bookstore_switcher', [{ content_group: 'results' }]);
    await expectEvents(page, 'select_bookstore_tab', [{ tab: kobo.id }]);
    await expectEvents(page, 'click_logo', [{ content_group: 'results' }]);
  });

  test('點沒有價格的書，記下書店與沒有價格', async ({ page, api }) => {
    const { id, results } = api.addRecord('小王子', [readmoo.id]);
    results[0].books = [{ ...booksByStore[readmoo.id][0], price: -1 }];
    await page.goto(`/searches/${id}`);
    await openedAddress(page, bookTitles(page).first());

    await expectEvents(page, 'click_book', [
      { bookstore_id: readmoo.id, position: 1, tab: 'all', has_price: false },
    ]);
  });

  test('點 logo 回首頁', async ({ page }) => {
    await page.getByRole('link', { name: '回首頁' }).click();
    await expectHomePage(page);

    await expectEvents(page, 'click_logo', [{ content_group: 'results' }]);
  });

  test('複製連結算一次分享', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-write']);
    const dialog = await openShare(page);
    await dialog.getByRole('button', { name: '複製連結' }).click();
    await expect(dialog.getByRole('status')).toHaveText('連結已複製');
    await openedAddress(page, dialog.getByRole('button', { name: 'LINE' }));

    await expectEvents(page, 'share', [
      { method: 'copy_link', content_type: 'search_results' },
      { method: 'line' },
    ]);
  });
});

test('分享到每個社群網站，各記下自己的方法', async ({ page }) => {
  await search(page);
  const dialog = await openShare(page);
  const methods = {
    Facebook: 'facebook',
    LINE: 'line',
    LinkedIn: 'linkedin',
    Reddit: 'reddit',
    Telegram: 'telegram',
    X: 'x',
  };
  for (const name of Object.keys(methods)) {
    await openedAddress(page, dialog.getByRole('button', { name, exact: true }));
  }
  await expectEvents(
    page,
    'share',
    Object.values(methods).map((method) => ({ method, content_type: 'search_results' })),
  );
});

test.describe('手機的「查看全部結果」', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('已經在看全部時不算切換書店，從單店回來才算', async ({ page }) => {
    // The page is there before the search has its record, as with a real search.
    const searches = await holdSearches(page);
    await openHome(page);
    await searchFor(page, '小王子');
    await expect(page.getByText('正在查詢各書店的電子書與價格。')).toBeVisible();
    await expect(bookstoreSwitcher(page)).toBeVisible();
    await searches.release();
    await expectResultsPage(page);
    const chooseAll = async () => {
      await bookstoreSwitcher(page).click();
      const sheet = page.getByRole('dialog', { name: '切換書店' });
      await sheet.getByRole('button', { name: '查看全部結果' }).click();
      await expect(sheet).toBeHidden();
    };
    await chooseAll();
    await switchBookstore(page, kobo.displayName);
    await chooseAll();
    await chooseAll();

    await expectEvents(page, 'open_bookstore_switcher', [{}, {}, {}, {}]);
    await expectEvents(page, 'select_bookstore_tab', [{ tab: kobo.id }, { tab: 'all' }]);
  });
});

test.describe('平板直向的條件標籤', () => {
  test.use({ viewport: { width: 834, height: 1194 } });

  test('移除標籤也算一次改排序或篩選，移除範圍的搜尋來源是 results_bar', async ({ page, api }) => {
    const { id } = api.addRecord('小王子', [readmoo.id, kobo.id]);
    await page.goto(`/searches/${id}?order=priceAsc`);
    await page.getByRole('button', { name: '移除條件：價格由低至高' }).click();
    await page.getByRole('button', { name: '移除條件：已選 2 間書店' }).click();

    await expectEvents(page, 'change_order', [{ order: 'default', content_group: 'results' }]);
    await expectEvents(page, 'filter_bookstores', [
      { bookstore_filter: 'all', content_group: 'results' },
    ]);
    await expectEvents(page, 'search', [
      { search_term: '小王子', search_origin: 'results_bar', bookstore_filter: 'all' },
    ]);
  });
});

test('複製失敗不算分享；在更多操作換外觀照樣送，點目前的外觀不送', async ({ page }) => {
  await search(page);
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('denied'));
  });
  const dialog = await openShare(page);
  await dialog.getByRole('button', { name: '複製連結' }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await page.keyboard.press('Escape');

  const menu = await openMore(page);
  await menu.getByRole('radio', { name: '深色' }).click();
  await menu.getByRole('radio', { name: '深色' }).click();
  await menu.getByRole('switch', { name: '提高對比' }).click();

  await expectEvents(page, 'change_contrast', [{ contrast: 'more', content_group: 'results' }]);
  await expectEvents(page, 'change_theme', [{ theme_preference: 'dark', content_group: 'results' }]);
  expect(await events(page, 'share')).toEqual([]);
});

test.describe('首頁', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
  });

  test('看支援的書店，點書店網站', async ({ page }) => {
    await page.getByRole('button', { name: '查看支援書店' }).click();
    await openedAddress(page, page.getByRole('link', { name: readmoo.displayName }));

    await expectEvents(page, 'view_supported_bookstores', [{ content_group: 'home' }]);
    await expectEvents(page, 'click_bookstore_website', [
      { bookstore_id: readmoo.id, link_url: readmoo.website },
    ]);
  });

  test('點 GitHub、X 與 App 商店', async ({ page }) => {
    await openedAddress(page, page.getByRole('link', { name: 'GitHub 專案' }));
    await openedAddress(page, page.getByRole('link', { name: '在 X 追蹤我們' }));
    await openedAddress(page, page.getByRole('link', { name: 'App Store' }));

    await expectEvents(page, 'click_github', [{ link_domain: 'github.com' }]);
    await expectEvents(page, 'click_x', [{ link_domain: 'twitter.com' }]);
    await expectEvents(page, 'click_app_store', [{ link_domain: 'denkeni.medium.com' }]);
    expect(await events(page, 'click_google_play')).toEqual([]);
  });

  test('換外觀，並更新訪客的屬性', async ({ page }) => {
    await page.getByRole('button', { name: '外觀' }).click();
    await page.getByRole('radio', { name: '深色' }).click();

    await expectEvents(page, 'change_theme', [{ theme_preference: 'dark' }]);
    const properties = (await commands(page))
      .filter(([command, target]) => command === 'set' && target === 'user_properties')
      .map(([, , value]) => value);
    expect(properties).toEqual([
      { app_surface: 'browser', theme_preference: 'system', theme: 'light', contrast: 'normal' },
      { app_surface: 'browser', theme_preference: 'dark', theme: 'dark', contrast: 'normal' },
    ]);
  });

  test('切換提高對比，並更新訪客的屬性', async ({ page }) => {
    await page.getByRole('button', { name: '外觀' }).click();
    const contrast = page.getByRole('switch', { name: '提高對比' });
    await contrast.click();
    await contrast.click();

    await expectEvents(page, 'change_contrast', [{ contrast: 'more' }, { contrast: 'normal' }]);
    const properties = (await commands(page))
      .filter(([command, target]) => command === 'set' && target === 'user_properties')
      .map(([, , value]) => value);
    expect(properties.slice(1)).toEqual([
      { app_surface: 'browser', theme_preference: 'system', theme: 'light', contrast: 'more' },
      { app_surface: 'browser', theme_preference: 'system', theme: 'light', contrast: 'normal' },
    ]);
  });
});

const surfaces = [
  {
    name: 'Facebook 的 app 內瀏覽器',
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22A3354 [FBAN/FBIOS;FBAV/480.0.0;FBDV/iPhone15,2]',
    expected: { app_surface: 'in_app', in_app_browser: 'facebook' },
  },
  {
    name: 'Line 的 app 內瀏覽器',
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36 Line/14.20.0',
    expected: { app_surface: 'in_app', in_app_browser: 'line' },
  },
  {
    name: '其他 app 的 Android WebView',
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36',
    expected: { app_surface: 'in_app', in_app_browser: 'other' },
  },
  {
    name: 'iPhone 的 Safari',
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    expected: { app_surface: 'browser' },
  },
];

for (const { name, userAgent, expected } of surfaces) {
  test.describe(name, () => {
    test.use({ userAgent });

    test('記下訪客用什麼開啟網站', async ({ page }) => {
      await openHome(page);

      const [, , properties] = (await commands(page)).find(([command]) => command === 'set') ?? [];
      expect(properties).toEqual({
        ...expected,
        theme_preference: 'system',
        theme: 'light',
        contrast: 'normal',
      });
    });
  });
}

test('安裝成 app 開啟時，記為 PWA', async ({ page }) => {
  await page.addInitScript(() => {
    const matchMedia = window.matchMedia.bind(window);
    window.matchMedia = (query) =>
      query === '(display-mode: standalone)'
        ? ({ ...matchMedia(query), matches: true } as MediaQueryList)
        : matchMedia(query);
  });
  await openHome(page);

  const [, , properties] = (await commands(page)).find(([command]) => command === 'set') ?? [];
  expect(properties).toMatchObject({ app_surface: 'pwa' });
});

for (const [label, viewport] of [
  ['平板直向', { width: 834, height: 1194 }],
  ['手機', { width: 390, height: 844 }],
] as const) {
  test(`${label}打開切換書店、選書店與回到頁首`, async ({ page, api }) => {
    await page.setViewportSize(viewport);
    const { id, results } = api.addRecord('小王子', [readmoo.id, kobo.id]);
    results[1].books = Array.from({ length: 20 }, (_, index) => ({
      ...booksByStore[kobo.id][0],
      title: `測試書 ${index}`,
    }));
    await page.goto(`/searches/${id}`);
    await bookstoreSwitcher(page).click();
    await page
      .getByRole('dialog', { name: '切換書店' })
      .getByRole('tab', { name: kobo.displayName })
      .click();
    await expect(page.getByRole('dialog', { name: '切換書店' })).toBeHidden();
    await page.evaluate(() => window.scrollTo(0, 600));
    await page.getByRole('button', { name: '回到頁首' }).click();

    await expectEvents(page, 'open_bookstore_switcher', [{ content_group: 'results' }]);
    await expectEvents(page, 'select_bookstore_tab', [{ tab: kobo.id }]);
    await expectEvents(page, 'back_to_top', [{ content_group: 'results' }]);
  });
}
