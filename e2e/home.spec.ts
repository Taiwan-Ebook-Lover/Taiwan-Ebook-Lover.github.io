import type { Page } from '@playwright/test';
import { bookstores, offline, readmoo } from './support/mockApi';
import {
  bookTitles,
  confirmButton,
  expect,
  expectHomePage,
  expectResultsPage,
  keywordInput,
  openedAddress,
  searchFor,
  test,
} from './support/test';

/** Closes the filter. Radix gives the focus back a moment later, and takes it from other fields. */
const confirmFilter = async (page: Page) => {
  await confirmButton(page).click();
  await expect(page.getByRole('button', { name: '篩選書店' })).toBeFocused();
};

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expectHomePage(page);
});

test('輸入關鍵字按 Enter，跳到結果頁', async ({ page, api }) => {
  await searchFor(page, '小王子');

  await expectResultsPage(page);
  await expect(bookTitles(page)).toHaveCount(5);
  await expect(keywordInput(page)).toHaveValue('小王子');
  expect(api.receivedSearches.map(({ keyword }) => keyword)).toEqual(['小王子']);
});

test('用 ISBN 搜尋，結果頁的輸入框保留 ISBN', async ({ page }) => {
  await searchFor(page, '9789573317241');

  await expect(page).toHaveURL((url) => url.pathname.startsWith('/searches'));
  await expect(keywordInput(page)).toHaveValue('9789573317241');
});

test('用輸入框旁的搜尋按鈕，跳到結果頁', async ({ page }) => {
  await keywordInput(page).fill('小王子');
  // The button has no accessible name on the current site, so reach it with the keyboard.
  await keywordInput(page).press('Tab');
  await page.keyboard.press('Enter');

  await expectResultsPage(page);
  await expect(bookTitles(page)).toHaveCount(5);
});

test('沒有輸入關鍵字時不搜尋', async ({ page, api }) => {
  await keywordInput(page).press('Enter');
  await searchFor(page, '小王子');

  await expectResultsPage(page);
  expect(api.receivedSearches.map(({ keyword }) => keyword)).toEqual(['小王子']);
});

test('沒有選任何書店時提示，不搜尋', async ({ page, api }) => {
  await page.getByRole('button', { name: '篩選書店' }).click();
  await page.getByRole('checkbox', { name: '全選' }).uncheck();
  await confirmFilter(page);
  await searchFor(page, '小王子');

  await expect(page.getByText('請選擇至少一家書店。')).toBeVisible();
  await expectHomePage(page);
  expect(api.receivedSearches).toEqual([]);
});

test('提示 3 秒後消失，再次提示時重新計時', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await page.getByRole('button', { name: '篩選書店' }).click();
  await page.getByRole('checkbox', { name: '全選' }).uncheck();
  await confirmFilter(page);
  await keywordInput(page).fill('小王子');

  const message = page.getByText('請選擇至少一家書店。');
  await keywordInput(page).press('Enter');
  await expect(message).toBeVisible();
  await page.clock.fastForward(2000);
  await keywordInput(page).press('Enter');
  await page.clock.fastForward(2000);
  await expect(message).toBeVisible();
  await page.clock.fastForward(1000);
  await expect(message).toBeHidden();
});

test('列出支援的書店，連到書店網站', async ({ page }) => {
  await page.getByText(`哪 ${bookstores.length} 間台灣線上電子書店`).click();

  for (const { displayName, website } of bookstores) {
    await expect(page.getByRole('link', { name: displayName })).toHaveAttribute('href', website);
  }
  await expect(page.getByText('：暫停服務')).toBeVisible();
});

test('暫停服務的書店不出現在篩選選項', async ({ page }) => {
  await page.getByRole('button', { name: '篩選書店' }).click();

  await expect(page.getByRole('checkbox', { name: readmoo.displayName })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: offline.displayName })).toHaveCount(0);
});

test('連到 App、Twitter 與 GitHub', async ({ page }) => {
  const appStore = await openedAddress(page, page.getByRole('img', { name: 'App Store' }));
  expect(appStore.hostname).toBe('denkeni.medium.com');

  const playStore = await openedAddress(page, page.getByRole('img', { name: 'Google Play Store' }));
  expect(playStore.searchParams.get('id')).toBe('liou.rayyuan.ebooksearchtaiwan');

  const twitter = await openedAddress(
    page,
    page.getByText('在推特上追蹤我們').filter({ visible: true }),
  );
  expect(twitter.pathname).toBe('/TaiwanEBook');

  await expect(page.getByRole('link', { name: /GitHub/ })).toHaveAttribute(
    'href',
    'https://github.com/Taiwan-Ebook-Lover/Taiwan-Ebook-Lover.github.io',
  );
});

test('書店列表讀取失敗時提示', async ({ page, api }) => {
  api.isBookstoreListDown = true;
  await page.reload();

  await expect(page.getByText('暫時無法取得書店列表。')).toBeVisible();
});

test('商店徽章載入時，旁邊的徽章不移動', async ({ page }) => {
  let sendBadge = () => {};
  const isAllowed = new Promise<void>((resolve) => (sendBadge = resolve));
  await page.route('**/app-store-badge*', async (route) => {
    await isAllowed;
    await route.fallback();
  });
  await page.reload({ waitUntil: 'commit' });
  const badge = (name: string) => page.getByRole('img', { name });
  const isLoaded = (image: HTMLImageElement) => image.naturalWidth > 0;
  await expect.poll(() => badge('Google Play Store').evaluate(isLoaded)).toBe(true);
  const before = await badge('Google Play Store').boundingBox();

  sendBadge();
  await expect.poll(() => badge('App Store').evaluate(isLoaded)).toBe(true);
  expect(await badge('Google Play Store').boundingBox()).toEqual(before);
});
