import type { Locator, Page } from '@playwright/test';
import { bookstores, kobo, offline, readmoo } from './support/mockApi';
import {
  bookTitles,
  changeOrder,
  confirmFilter,
  expect,
  expectHomePage,
  expectResultsPage,
  keywordInput,
  openedAddress,
  searchFor,
  test,
} from './support/test';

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
  await page.getByRole('button', { name: '搜尋', exact: true }).click();

  await expectResultsPage(page);
  await expect(bookTitles(page)).toHaveCount(5);
});

test('搜尋欄接受自由輸入，帶著書店與排序進結果頁', async ({ page, api }) => {
  await expect(keywordInput(page)).toHaveAttribute('placeholder', '輸入書名、關鍵字或 ISBN');
  await page.getByRole('button', { name: '篩選書店' }).click();
  await page.getByRole('checkbox', { name: '全選' }).uncheck();
  await page.getByRole('checkbox', { name: kobo.displayName }).check();
  await confirmFilter(page);
  await changeOrder(page, '綜合排序', '價格由高至低');
  await searchFor(page, 'Atomic Habits 原子習慣');

  await expectResultsPage(page);
  await expect(keywordInput(page)).toHaveValue('Atomic Habits 原子習慣');
  await expect(page).toHaveURL((url) => url.searchParams.get('order') === 'priceDesc');
  expect(api.receivedSearches).toEqual([
    { keyword: 'Atomic Habits 原子習慣', bookstoreIds: [kobo.id] },
  ]);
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
  await page.getByRole('button', { name: '查看支援書店' }).click();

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

test('連到 App、X 與 GitHub，沒有角落的 GitHub 旗標', async ({ page }) => {
  const appStore = await openedAddress(page, page.getByRole('img', { name: 'App Store' }));
  expect(appStore.hostname).toBe('denkeni.medium.com');

  const playStore = await openedAddress(page, page.getByRole('img', { name: 'Google Play Store' }));
  expect(playStore.searchParams.get('id')).toBe('liou.rayyuan.ebooksearchtaiwan');

  const twitter = await openedAddress(page, page.getByRole('link', { name: '在 X 追蹤我們' }));
  expect(twitter.pathname).toBe('/TaiwanEBook');

  await expect(page.getByRole('link', { name: /GitHub/ })).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'GitHub 專案' })).toHaveAttribute(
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

for (const width of [390, 320]) {
  test(`手機寬 ${width} 時右上兩枚徽章都在，不重疊`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const items = [
      page.getByRole('combobox', { name: '外觀' }),
      page.getByRole('link', { name: 'App Store' }),
      page.getByRole('link', { name: 'Google Play Store' }),
    ];
    const boxes = [];
    for (const item of items) {
      await expect(item).toBeInViewport({ ratio: 1 });
      boxes.push(await item.boundingBox());
    }
    const [theme, appStore, playStore] = boxes;
    expect(theme && appStore && theme.x + theme.width <= appStore.x).toBe(true);
    expect(appStore && playStore && appStore.x + appStore.width <= playStore.x).toBe(true);
  });
}

/** What the page downloaded of the bookshelf photo, and when, in milliseconds after it opened. */
const shelfDownloads = (page: Page) =>
  page.evaluate(() => {
    const [navigation] = performance.getEntriesByType(
      'navigation',
    ) as PerformanceNavigationTiming[];
    return {
      loadEnd: navigation.loadEventStart,
      photos: performance
        .getEntriesByType('resource')
        .filter(({ name }) => /\/shelf-[^/]*\.(avif|webp)$/.test(name))
        .map(({ name, startTime }) => ({ file: name.split('/').pop() ?? '', startTime })),
    };
  });

const shelfCases = [
  {
    colorScheme: 'light',
    viewport: { width: 1280, height: 720 },
    file: /^shelf-light-[^-]+\.avif$/,
  },
  {
    colorScheme: 'dark',
    viewport: { width: 390, height: 844 },
    file: /^shelf-dark-portrait-[^-]+\.avif$/,
  },
] as const;

for (const { colorScheme, viewport, file } of shelfCases) {
  test(`書架照片在頁面載入後才下載，只下載一張（${colorScheme}，寬 ${viewport.width}）`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expectHomePage(page);

    await expect.poll(async () => (await shelfDownloads(page)).photos.length).toBe(1);
    const { loadEnd, photos } = await shelfDownloads(page);
    expect(photos[0].file).toMatch(file);
    expect(photos[0].startTime).toBeGreaterThanOrEqual(loadEnd);
  });
}

test('霧面玻璃只在搜尋框、按鈕與膠囊上，表單背後沒有整片玻璃', async ({ page }) => {
  const frosted = await page.evaluate(() =>
    [...document.querySelectorAll('body *')]
      .filter((element) => getComputedStyle(element).backdropFilter !== 'none')
      .map((element) => ({
        tag: element.tagName.toLowerCase(),
        holdsSearch: element.querySelector('form') !== null,
      })),
  );

  expect(frosted.length).toBeGreaterThan(0);
  for (const { tag, holdsSearch } of frosted) {
    expect(['form', 'button', 'nav']).toContain(tag);
    expect(holdsSearch).toBe(false);
  }
});

/** The alpha of the background color: below 1, the photo shows through. */
const fillAlpha = (locator: Locator) =>
  locator.evaluate((element) => {
    const color = getComputedStyle(element).backgroundColor;
    const parts = color.match(/[\d.]+/g) ?? [];
    return parts.length === 4 ? Number(parts[3]) : 1;
  });

for (const colorScheme of ['light', 'dark'] as const) {
  test(`系統要求減少透明度時，霧面按鈕改用不透明底色（${colorScheme}）`, async ({ page }) => {
    const filter = page.getByRole('button', { name: '篩選書店' });
    await page.emulateMedia({ colorScheme });
    expect(await fillAlpha(filter)).toBeLessThan(1);

    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-reduced-transparency', value: 'reduce' },
        { name: 'prefers-color-scheme', value: colorScheme },
      ],
    });
    await expect.poll(() => fillAlpha(filter)).toBe(1);
  });
}

test('只用鍵盤走過首頁的每個控制項，並用搜尋鍵送出', async ({ page }) => {
  const order = [
    page.getByRole('combobox', { name: '外觀' }),
    page.getByRole('link', { name: 'App Store' }),
    page.getByRole('link', { name: 'Google Play Store' }),
    keywordInput(page),
    page.getByRole('button', { name: '搜尋', exact: true }),
    page.getByRole('button', { name: '篩選書店' }),
    page.getByRole('combobox', { name: '結果排序' }),
    page.getByRole('button', { name: '查看支援書店' }),
    page.getByRole('link', { name: '在 X 追蹤我們' }),
    page.getByRole('link', { name: 'GitHub 專案' }),
  ];
  for (const control of order) {
    await page.keyboard.press('Tab');
    await expect(control).toBeFocused();
  }

  await keywordInput(page).fill('小王子');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: '搜尋', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expectResultsPage(page);
});
