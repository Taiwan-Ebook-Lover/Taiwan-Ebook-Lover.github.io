import type { Page } from '@playwright/test';
import { bookstores, failing, hidden, kobo, readmoo } from './support/mockApi';
import type { SentryInbox } from './support/sentryInbox';
import {
  bookTitles,
  changeOrder,
  confirmButton,
  expect,
  expectHomePage,
  expectResultsPage,
  keywordInput,
  searchFor,
  test,
} from './support/test';

const { VITE_API_BASE_URL, VITE_SENTRY_RELEASE } = process.env;

test.skip(!process.env.VITE_SENTRY_DSN, 'Needs a build with VITE_SENTRY_DSN, see docs/e2e.md.');

const sentryIsConnected = (sentry: SentryInbox) =>
  expect.poll(() => sentry.isConnected, { message: 'The Sentry SDK has loaded' }).toBe(true);

/** Throws in a script of the page, outside of any code that could catch it. */
const throwError = (page: Page, message: string, source = `${new URL(page.url()).origin}/app.js`) =>
  page.evaluate(
    ([message, source]) => {
      const error = new Error(message);
      error.stack = `Error: ${message}\n    at run (${source}:1:1)`;
      setTimeout(() => {
        throw error;
      });
    },
    [message, source],
  );

/** Makes every random choice of the SDK the same, such as whether to trace a visit. */
const fixRandom = (page: Page, value: number) =>
  page.addInitScript((value) => {
    Math.random = () => value;
  }, value);

/** Hides the page for a moment. The SDK then reports at once how many spans it has discarded. */
const expectUnsampledSpans = async (page: Page, sentry: SentryInbox) => {
  const setVisibility = (state: DocumentVisibilityState) =>
    page.evaluate((state) => {
      Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  const reportedBefore = sentry.unsampledSpans;
  await setVisibility('hidden');
  await expect.poll(() => sentry.unsampledSpans).toBeGreaterThan(reportedBefore);
  await setVisibility('visible');
};

test('出錯時送出錯誤與 Replay，Replay 有畫面文字與搜尋 API 的內容', async ({ page, sentry }) => {
  await page.goto('/');
  await sentryIsConnected(sentry);
  await searchFor(page, '小王子');
  await expectResultsPage(page);
  await expect(bookTitles(page)).toHaveCount(5);
  await throwError(page, '測試錯誤');

  await expect.poll(() => sentry.errorMessages).toEqual(['測試錯誤']);
  const error = sentry.events.find(({ exception }) => exception);
  expect(error).toMatchObject({ environment: 'production', release: VITE_SENTRY_RELEASE });

  await expect.poll(() => sentry.replay).toContain('測試書甲的簡介');
  const search = sentry.replayRequests.find(({ data }) => data.method === 'POST');
  expect(search?.description).toBe(
    `${VITE_API_BASE_URL}/v1/searches?q=${encodeURIComponent('小王子')}`,
  );
  expect(search?.data).toMatchObject({
    statusCode: 201,
    response: { body: { keywords: '小王子', results: expect.any(Array) } },
  });
  // Typed text and images keep the default mask of Sentry.
  expect(sentry.replay).toContain('"value":"***"');
  expect(sentry.replay).toContain('"rr_width"');
  expect(sentry.replay).not.toContain('"src":"https://books.example.com');
});

test('SDK 載入前的錯誤與搜尋也會送出', async ({ page, api, sentry }) => {
  const { id } = api.addRecord('小王子');
  await page.goto(`/searches/${id}`);
  await expect(bookTitles(page)).toHaveCount(5);
  expect(sentry.isConnected).toBe(false);
  await throwError(page, '很早的錯誤');

  await expect.poll(() => sentry.errorMessages).toEqual(['很早的錯誤']);
  await expect
    .poll(() => sentry.replayRequests.find(({ description }) => description.endsWith(id))?.data)
    .toMatchObject({ method: 'GET', statusCode: 200, response: { body: { id } } });
});

// A Deploy removes the files of the Release before it, and the router then loads the page again.
test('Deploy 之後，先前開啟的頁面重新載入並顯示結果，不送錯誤', async ({ page, sentry }) => {
  let isOpenedBeforeDeploy = true;
  await page.goto('/');
  await sentryIsConnected(sentry);
  page.once('load', () => {
    isOpenedBeforeDeploy = false;
  });
  await page.route(/\/assets\/ResultsLayout-[\w-]+\.js$/, (route) =>
    isOpenedBeforeDeploy ? route.fulfill({ status: 404 }) : route.fallback(),
  );
  await searchFor(page, '小王子');

  await expect(bookTitles(page)).toHaveCount(5);
  expect(isOpenedBeforeDeploy).toBe(false);
  await throwError(page, '重新載入之後');
  await expect.poll(() => sentry.errorMessages).toEqual(['重新載入之後']);
});

test('搜尋完成時，失敗的書店送一次訊息，重新開啟紀錄不再送', async ({ page, sentry }) => {
  await page.goto('/');
  await searchFor(page, '小王子');
  await expectResultsPage(page);
  const searchId = new URL(page.url()).pathname.split('/').pop();

  await expect.poll(() => sentry.events).toHaveLength(1);
  expect(sentry.events[0]).toMatchObject({
    message: `Bookstore search failed: ${failing.displayName}`,
    level: 'error',
    fingerprint: ['bookstore-failure', failing.id],
    tags: { bookstore: failing.displayName, 'bookstore.status': 'Crawler failed.' },
    contexts: { 'Bookstore search': { searchId, bookstoreId: failing.id } },
  });

  // Neither another look at the same results nor opening them again is another search.
  await page.getByRole('tab', { name: kobo.displayName }).click();
  await page.reload();
  await expect(bookTitles(page)).toHaveCount(5);
  await throwError(page, '最後的錯誤');
  await expect.poll(() => sentry.errorMessages).toEqual(['最後的錯誤']);
  expect(sentry.events.filter(({ message }) => message)).toHaveLength(1);
});

test('書店失敗的訊息只隨著真的發出的搜尋送出', async ({ page, api, sentry }) => {
  const failures = () => sentry.events.filter(({ message }) => message);
  await page.goto('/');
  await searchFor(page, '小王子');
  await expect(bookTitles(page)).toHaveCount(5);
  await expect.poll(failures).toHaveLength(1);

  // None of these is a search.
  await changeOrder(page, '綜合排序', '價格由低至高');
  await keywordInput(page).press('Enter');
  await page.getByRole('button', { name: '篩選書店' }).click();
  await confirmButton(page).click();
  await page.goBack();
  await expect(page.getByText('綜合排序')).toBeVisible();
  // The SDK drops a message that equals the one right before it (ADR 0007).
  await throwError(page, '兩次搜尋之間的錯誤');
  await expect.poll(() => sentry.errorMessages).toEqual(['兩次搜尋之間的錯誤']);
  expect(failures()).toHaveLength(1);

  await page.getByRole('button', { name: '篩選書店' }).click();
  await page.getByRole('checkbox', { name: readmoo.displayName }).uncheck();
  await confirmButton(page).click();
  await expect(bookTitles(page)).toHaveCount(3);

  await expect
    .poll(() => failures().map(({ contexts }) => contexts['Bookstore search'].searchId))
    .toEqual(['e2eRecord1', 'e2eRecord2']);
  expect(api.receivedSearches).toHaveLength(2);
});

test('隱藏的書店失敗時不送訊息', async ({ page, api, sentry }) => {
  api.bookstores = [...hidden, ...bookstores];
  await page.goto('/');
  await searchFor(page, '小王子');
  await expect(bookTitles(page)).toHaveCount(5);
  await throwError(page, '搜尋之後的錯誤');

  await expect.poll(() => sentry.errorMessages).toEqual(['搜尋之後的錯誤']);
  expect(sentry.events.flatMap(({ message }) => message ?? [])).toEqual([
    `Bookstore search failed: ${failing.displayName}`,
  ]);
});

test('搜尋失敗後改排序不再送一次錯誤，重試又失敗才送', async ({ page, api, sentry }) => {
  const apiError = 'The search API answered 500.';
  const failed = page.getByText('oops！搜尋出了點問題，請稍後再試。');
  api.isSearchDown = true;
  await page.goto('/searches?q=123');
  await expect(failed).toBeVisible();
  await expect.poll(() => sentry.errorMessages).toEqual([apiError]);

  await changeOrder(page, '綜合排序', '價格由低至高');
  await expect(failed).toBeVisible();
  await throwError(page, '改排序之後');
  await expect.poll(() => sentry.errorMessages).toEqual([apiError, '改排序之後']);

  await keywordInput(page).press('Enter');
  await expect
    .poll(() => sentry.errorMessages)
    .toEqual([apiError, '改排序之後', apiError]);
});

test('Replay 只收搜尋 API 的內容，不收其他網域', async ({ page, sentry }) => {
  // The same path on another site, and an address that only mentions the API.
  const otherUrls = [
    'https://other.invalid/v1/bookstores',
    `https://other.invalid/v1/bookstores?from=${VITE_API_BASE_URL}/v1/`,
    `${VITE_API_BASE_URL}.other.invalid/v1/bookstores`,
  ];
  const apiUrl = `${VITE_API_BASE_URL}/v1/bookstores`;
  await page.goto('/');
  await sentryIsConnected(sentry);
  await page.evaluate(
    (urls) => Promise.all(urls.map(async (url) => (await fetch(url)).text())),
    [...otherUrls, apiUrl],
  );
  await throwError(page, '測試錯誤');

  const bodyOf = (url: string) =>
    sentry.replayRequests.find(({ description }) => description === url)?.data.response?.body;
  await expect.poll(() => bodyOf(apiUrl)).toEqual(expect.any(Array));
  const recordedUrls = sentry.replayRequests.map(({ description }) => description);
  expect(recordedUrls).toEqual(expect.arrayContaining(otherUrls));
  expect(otherUrls.map(bodyOf)).toEqual([undefined, undefined, undefined]);
});

test('API 的資料讓結果頁出錯時，Replay 有那份資料', async ({ page, api, sentry }) => {
  const { id, results } = api.addRecord('小王子', [readmoo.id]);
  Object.assign(results[0], { books: null });
  await page.goto(`/searches/${id}`);
  await expect(page.getByText('oops！搜尋出了點問題，請稍後再試。')).toBeVisible();

  await expect.poll(() => sentry.errorMessages).toEqual([expect.stringContaining('null')]);
  await expect
    .poll(() => sentry.replayRequests.find(({ description }) => description.endsWith(id))?.data)
    .toMatchObject({ response: { body: { results: [{ books: null }] } } });
});

test('搜尋 API 失敗時送出錯誤，找不到紀錄則不送', async ({ page, api, sentry }) => {
  await page.goto('/searches/doesNotExist');
  await expect(page.getByText('找不到該紀錄，請重新搜尋。')).toBeVisible();

  api.isSearchDown = true;
  await searchFor(page, '小王子');
  await expect(page.getByText('oops！搜尋出了點問題，請稍後再試。')).toBeVisible();

  await expect.poll(() => sentry.errorMessages).toEqual(['The search API answered 500.']);
});

test('不送瀏覽器外掛造成的錯誤', async ({ page, sentry }) => {
  await page.goto('/');
  await sentryIsConnected(sentry);
  await throwError(page, '外掛的錯誤', 'chrome-extension://abcdefghijklmnop/content.js');
  await throwError(page, 'Extension context invalidated.');
  await throwError(page, '網站的錯誤');

  await expect.poll(() => sentry.errorMessages).toEqual(['網站的錯誤']);
});

test('取消系統分享與複製失敗都不算錯誤', async ({ page, api, sentry }) => {
  const { id } = api.addRecord('小王子', [readmoo.id]);
  await page.goto(`/searches/${id}`);
  await sentryIsConnected(sentry);
  const setShare = (isSupported: boolean) =>
    page.evaluate((isSupported) => {
      const share = async () => {
        document.documentElement.dataset.shared = 'cancelled';
        throw new DOMException('Share canceled', 'AbortError');
      };
      Object.defineProperty(navigator, 'share', {
        value: isSupported ? share : undefined,
        configurable: true,
      });
      navigator.clipboard.writeText = () => Promise.reject(new Error('denied'));
    }, isSupported);

  await setShare(true);
  await page.getByRole('button', { name: '分享' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-shared', 'cancelled');
  await setShare(false);
  await page.getByRole('button', { name: '分享' }).click();
  await page.getByRole('button', { name: '複製連結' }).click();
  await expect(page.getByText('複製失敗。')).toBeVisible();
  await throwError(page, '分享之後的錯誤');

  await expect.poll(() => sentry.errorMessages).toEqual(['分享之後的錯誤']);
});

test.describe('取樣', () => {
  for (const { name, random, isTraced } of [
    { name: '抽中 10% 的造訪才送 tracing', random: 0.09, isTraced: true },
    { name: '沒抽中的造訪不送 tracing', random: 0.11, isTraced: false },
  ]) {
    test(`${name}，沒有錯誤就沒有 Replay`, async ({ page, api, sentry }) => {
      const { id } = api.addRecord('小王子', [readmoo.id]);
      await fixRandom(page, random);
      const apiRequest = page.waitForRequest(/\/v1\/bookstores/);
      await page.goto(`/searches/${id}`);
      await sentryIsConnected(sentry);
      if (!isTraced) await expectUnsampledSpans(page, sentry);
      await page.getByRole('banner').getByRole('img').first().click();
      // The site has its own origin, so an extra header would cost the API a preflight request.
      expect(await (await apiRequest).allHeaders()).not.toHaveProperty('sentry-trace');

      if (isTraced) {
        await expect.poll(() => sentry.spanOperations).toContain('navigation');
        expect(sentry.spanOperations).toContain('pageload');
        await expect.poll(() => sentry.spanOperations).toContain('ui.webvital.lcp');
      } else {
        await expectHomePage(page);
        await expectUnsampledSpans(page, sentry);
        expect(sentry.spanOperations).toEqual([]);
      }
      expect(sentry.replay).toBe('');
      expect(sentry.events).toEqual([]);

      // A replay of every visit would be sent only after some seconds. This shows at once that
      // the replay was waiting for an error.
      await throwError(page, '造訪的最後');
      await expect.poll(() => sentry.replayTypes).toEqual(['buffer']);
    });
  }
});
