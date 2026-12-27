import type { Page } from '@playwright/test';
import { type Layout, layouts, setColorScheme } from './support/pageStates';
import { failing, kobo, type MockApi, pubu, readmoo } from './support/mockApi';
import {
  bookstoreSwitcher,
  bookTitles,
  applyFilter,
  applyOrder,
  expect,
  expectResultsPage,
  holdSearches,
  keywordInput,
  searchFor,
  test,
  openFilter,
} from './support/test';

// The loading animations (#198, docs/redesign-spec.md 2.4). The animations run here, as for most
// visitors; one test turns them off as the system can ask.

const loadingStatus = (page: Page) =>
  page.getByRole('status').filter({ has: page.getByRole('heading') });
const art = (page: Page) => page.locator('[data-loading-art]');
const bookStreet = (page: Page) => loadingStatus(page).locator('[data-loading-art]');
const searchedBookstores = [readmoo, kobo, pubu, failing];

/**
 * The names of the tabs, as a screen reader reads them. Their text would also have the styles of
 * the SVG files, which Playwright reads through the shadow roots.
 */
const expectTabNames = async (tabs: ReturnType<Page['getByRole']>, names: string[]) => {
  await expect(tabs).toHaveCount(names.length);
  for (const [index, name] of names.entries()) {
    await expect(tabs.nth(index)).toHaveAccessibleName(name);
  }
};

/** The message beside Book Street: its heading, then its line. */
const expectMessage = async (page: Page, heading: string, line?: string) => {
  await expect(loadingStatus(page).getByRole('heading')).toHaveText(heading);
  const paragraph = loadingStatus(page).getByRole('paragraph');
  await (line ? expect(paragraph).toHaveText(line) : expect(paragraph).toHaveCount(0));
};

/** What the SVG of an animation is, and how it moves, from inside its own shadow root. */
const describeArt = (host: ReturnType<typeof art>) =>
  host.evaluate((element) => {
    const root = element.shadowRoot;
    const svg = root?.querySelector('svg');
    return {
      viewBox: svg?.getAttribute('viewBox'),
      color: getComputedStyle(element).getPropertyValue('--book-street-color').trim(),
      durations: [
        ...new Set(root?.getAnimations().map(({ effect }) => effect?.getTiming().duration)),
      ],
      ids: [...(root?.querySelectorAll('[id]') ?? [])].map(({ id }) => id),
      isHidden: element.getAttribute('aria-hidden') === 'true',
    };
  });

test('首次搜尋：Book Street 在搜尋提示上方，側欄的書店顯示迷你書脊，回應後一起換成筆數', async ({
  page,
  api,
}) => {
  const searches = await holdSearches(page);
  await page.goto('/');
  await searchFor(page, '小王子');

  await expectMessage(page, '正在搜尋「小王子」', '正在查詢各書店的電子書與價格。');
  await expect(bookStreet(page)).toBeVisible();
  const street = await describeArt(bookStreet(page));
  expect(street).toMatchObject({ viewBox: '-174 -162 348 204', durations: [6000], isHidden: true });
  // Book Street comes before the message.
  const [streetBox, messageBox] = await Promise.all([
    bookStreet(page).boundingBox(),
    loadingStatus(page).getByRole('heading').boundingBox(),
  ]);
  expect(streetBox?.y).toBeLessThan(messageBox?.y ?? 0);

  // Each bookstore of the search waits, with a state that a screen reader reads.
  await expectTabNames(
    page.getByRole('tab'),
    ['全部書店', ...searchedBookstores.map(({ displayName }) => displayName)].map(
      (name) => `${name} 查詢中`,
    ),
  );
  const spines = page.getByRole('tablist').locator('[data-loading-art]');
  await expect(spines).toHaveCount(5);
  expect(await describeArt(spines.first())).toMatchObject({
    viewBox: '0 0 48 28',
    durations: [1500],
    isHidden: true,
  });
  await expect(page.getByRole('banner').getByRole('heading', { name: '搜尋結果' })).toBeVisible();

  await searches.release();
  await expectResultsPage(page);
  await expect(bookTitles(page)).toHaveCount(5);
  await expect(art(page)).toHaveCount(0);
  await expect(loadingStatus(page)).toHaveCount(0);
  await expect(page.getByRole('tab', { name: '全部書店 5 筆' })).toBeVisible();
  expect(api.receivedSearches).toHaveLength(1);
});

for (const [contrast, opacity] of [
  ['no-preference', '0.6'],
  ['more', '1'],
] as const) {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1194, height: 834 },
  ]) {
    test(`首次搜尋時側欄照原型變淡，回應後恢復（prefers-contrast: ${contrast}，寬 ${viewport.width}）`, async ({
      page,
    }) => {
      await page.emulateMedia({ contrast });
      await page.setViewportSize(viewport);
      const searches = await holdSearches(page);
      const listOpacity = () =>
        page
          .getByRole('tablist')
          .evaluate((list) => list.parentElement && getComputedStyle(list.parentElement).opacity);
      await page.goto('/');
      await searchFor(page, '小王子');
      await expect(page.getByRole('tab', { name: '全部書店 查詢中' })).toBeVisible();
      await expect.poll(listOpacity).toBe(opacity);

      await searches.release();
      await expectResultsPage(page);
      await expect.poll(listOpacity).toBe('1');
    });
  }
}

test('結果頁套用新範圍時重新查詢，期間顯示載入動畫；只改排序不重查，也沒有動畫', async ({
  page,
  api,
}) => {
  await page.goto('/');
  await searchFor(page, '小王子');
  await expect(bookTitles(page)).toHaveCount(5);

  const searches = await holdSearches(page);
  await openFilter(page);
  await page.getByRole('checkbox', { name: readmoo.displayName }).uncheck();
  await applyFilter(page);
  await expect(loadingStatus(page)).toBeVisible();
  await expect(bookStreet(page)).toBeVisible();
  await expectTabNames(
    page.getByRole('tab'),
    ['全部書店', kobo.displayName, pubu.displayName, failing.displayName].map(
      (name) => `${name} 查詢中`,
    ),
  );
  await searches.release();
  await expect(bookTitles(page)).toHaveCount(3);
  await expect(art(page)).toHaveCount(0);

  // Watches the whole time of the change, which loads nothing.
  await page.evaluate(() => {
    const seen = document.documentElement.dataset;
    new MutationObserver(() => {
      if (document.querySelector('[data-loading-art], [role=status] h2')) seen.sawLoading = 'yes';
    }).observe(document.body, { subtree: true, childList: true });
  });
  await applyOrder(page, '價格由低至高');
  await expect(bookTitles(page)).toHaveText(['測試書丙', '測試書戊', '測試書丁']);
  await expect(page.locator('html')).not.toHaveAttribute('data-saw-loading');
  expect(searches.count()).toBe(1);
  expect(api.receivedSearches).toHaveLength(2);
});

test('改詞重查與全部失敗後重試都顯示載入動畫，結束後動畫移除', async ({ page, api }) => {
  await page.goto('/');
  api.isSearchDown = true;
  await searchFor(page, '小王子');
  await expect(page.getByText('暫時無法取得搜尋結果，請稍後再試。')).toBeVisible();
  await expect(art(page)).toHaveCount(0);

  api.isSearchDown = false;
  const searches = await holdSearches(page);
  await searchFor(page, '哈利波特');
  await expectMessage(page, '正在搜尋「哈利波特」', '正在查詢各書店的電子書與價格。');
  await expect(bookStreet(page)).toBeVisible();
  await searches.release();
  await expect(bookTitles(page)).toHaveCount(5);
  await expect(art(page)).toHaveCount(0);
});

test('搜尋中再按一次搜尋，不重複送出同一個請求', async ({ page, api }) => {
  const searches = await holdSearches(page);
  await page.goto('/');
  await searchFor(page, '小王子');
  await expect(loadingStatus(page)).toBeVisible();
  await keywordInput(page).press('Enter');
  await keywordInput(page).press('Enter');

  await searches.release();
  await expect(bookTitles(page)).toHaveCount(5);
  expect(searches.count()).toBe(1);
  expect(api.receivedSearches).toHaveLength(1);
  // Nor is it counted again in Google Analytics.
  const searchEvents = await page.evaluate(
    () =>
      ((window as { dataLayer?: ArrayLike<unknown>[] }).dataLayer ?? []).filter(
        (command) => command[0] === 'event' && command[1] === 'search',
      ).length,
  );
  expect(searchEvents).toBe(1);
});

test('線條色深色 #78EAD3、淺色 #007669；跟隨系統時改色不重發請求', async ({ page, api }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  const searches = await holdSearches(page);
  await page.goto('/');
  await searchFor(page, '小王子');
  await expect(bookStreet(page)).toBeVisible();

  const colors = async () =>
    Promise.all(
      [bookStreet(page), page.getByRole('tablist').locator('[data-loading-art]').first()].map(
        async (host) => (await describeArt(host)).color.toLowerCase(),
      ),
    );
  expect(await colors()).toEqual(['#78ead3', '#78ead3']);
  // The SVG draws its lines with the color of the page.
  const stroke = () =>
    bookStreet(page).evaluate(
      (host) => getComputedStyle(host.shadowRoot?.querySelector('svg > g') as Element).stroke,
    );
  expect(await stroke()).toBe('rgb(120, 234, 211)');

  await setColorScheme(page, 'light');
  expect(await colors()).toEqual(['#007669', '#007669']);
  expect(await stroke()).toBe('rgb(0, 118, 105)');
  await expect(bookStreet(page)).toBeVisible();
  expect(searches.count()).toBe(1);

  await searches.release();
  await expect(bookTitles(page)).toHaveCount(5);
  expect(api.receivedSearches).toHaveLength(1);
});

test.describe('系統要求減少動態', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('顯示靜態構圖，動畫不播放', async ({ page }) => {
    await holdSearches(page);
    await page.goto('/');
    await searchFor(page, '小王子');
    await expect(bookStreet(page)).toBeVisible();
    await expect(page.getByRole('tablist').locator('[data-loading-art]')).toHaveCount(5);

    for (const host of await art(page).all()) {
      expect((await describeArt(host)).durations).toEqual([]);
    }
    // The still picture of the file: the book above the street, and three shops.
    const still = await bookStreet(page).evaluate((host) => {
      const root = host.shadowRoot as ShadowRoot;
      const shown = (selector: string) =>
        [...root.querySelectorAll(selector)].filter(
          (element) => getComputedStyle(element).display !== 'none',
        ).length;
      return { shops: shown('[class^="shop"]'), book: shown('.riseB') };
    });
    expect(still).toEqual({ shops: 3, book: 1 });
  });
});

test.describe('切換書店', () => {
  test.use({ viewport: layouts.tablet.viewport });

  test('平板：搜尋中打開，等待中的店顯示迷你書脊；同頁多個動畫的 SVG id 不互相衝突', async ({
    page,
  }) => {
    const searches = await holdSearches(page);
    await page.goto('/');
    await searchFor(page, '小王子');
    await expect(bookStreet(page)).toBeVisible();

    await bookstoreSwitcher(page).click();
    const switcher = page.getByRole('dialog', { name: '切換書店' });
    await expectTabNames(
      switcher.getByRole('tab'),
      ['全部書店', ...searchedBookstores.map(({ displayName }) => displayName)].map(
        (name) => `${name} 查詢中`,
      ),
    );
    await expect(art(page)).toHaveCount(6);
    // Each animation keeps its ids in its own shadow root, and the page has none of them.
    expect(await describeArt(bookStreet(page))).toMatchObject({ ids: ['roof'] });
    expect(await page.evaluate(() => document.querySelectorAll('#roof').length)).toBe(0);

    await searches.release();
    await expect(switcher.getByRole('tab', { name: '全部書店 5 筆' })).toBeVisible();
    await expect(art(page)).toHaveCount(0);
  });
});

test.describe('手機的切換書店', () => {
  test.use({ viewport: layouts.phone.viewport });

  test('搜尋中打開底部面板，副標說正在查詢，等待中的店顯示迷你書脊', async ({ page }) => {
    const searches = await holdSearches(page);
    await page.goto('/');
    await searchFor(page, '小王子');
    await expect(bookStreet(page)).toBeVisible();
    await expect(bookstoreSwitcher(page)).toHaveText('切換書店：全部書店');

    await bookstoreSwitcher(page).click();
    const sheet = page.getByRole('dialog', { name: '切換書店' });
    await expect(sheet).toHaveAccessibleDescription('正在查詢各書店');
    await expectTabNames(
      sheet.getByRole('tab'),
      searchedBookstores.map(({ displayName }) => `${displayName} 查詢中`),
    );
    await expect(sheet.locator('[data-loading-art]')).toHaveCount(4);

    await searches.release();
    await expect(sheet).toHaveAccessibleDescription('查看單一書店的搜尋結果');
    await expect(sheet.getByRole('tab', { name: `${readmoo.displayName} 2 筆` })).toBeVisible();
    await expect(art(page)).toHaveCount(0);
  });
});

test('開啟分享的紀錄時也有載入動畫，提示不寫關鍵字', async ({ page, api }) => {
  const { id } = api.addRecord('小王子');
  let answer = () => {};
  const answered = new Promise<void>((resolve) => (answer = resolve));
  await page.route(`**/v1/searches/${id}`, async (route) => {
    await answered;
    await route.fallback();
  });
  await page.goto(`/searches/${id}`);
  await expectMessage(page, '正在開啟搜尋結果');
  await expect(bookStreet(page)).toBeVisible();

  answer();
  await expect(bookTitles(page)).toHaveCount(5);
  await expect(art(page)).toHaveCount(0);
});

const failureNotice = (page: Page) => page.getByText('1 間書店查詢失敗，僅顯示已取得的結果。');
const message = (page: Page, title: string) => page.getByRole('heading', { name: title, level: 2 });

/** What the list of the bookstores says, in order. A narrow layout has it in 切換書店. */
const expectBookstores = async (page: Page, layout: Layout, names: string[]) => {
  if (layout !== 'desktop') await bookstoreSwitcher(page).click();
  // A phone lists only the bookstores, without 全部書店.
  await expectTabNames(page.getByRole('tab', { name: /^(?!全部)/ }), names);
  if (layout !== 'desktop') {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: '切換書店' })).toBeHidden();
  }
};

const openRecord = async (page: Page, api: MockApi, ids: string[]) => {
  const { id } = api.addRecord('小王子', ids);
  await page.goto(`/searches/${id}`);
  await expectResultsPage(page);
};

for (const layout of ['desktop', 'tablet', 'phone'] as const) {
  const { label, viewport } = layouts[layout];

  test.describe(`查詢的開始與結束${label}`, () => {
    test.use({ viewport });

    const searched = [readmoo, kobo, pubu];
    const pending = searched.map(({ displayName }) => `${displayName} 查詢中`);
    for (const { name, answers, statuses, check } of [
      {
        name: 'Loading → Ready：有結果且全部完成，沒有失敗的提示',
        answers: {},
        statuses: ['2 筆', '2 筆', '1 筆'],
        check: async (page: Page) => {
          await expect(bookTitles(page)).toHaveCount(5);
          await expect(failureNotice(page)).toHaveCount(0);
          await expect(page.getByRole('button', { name: '重試' })).toHaveCount(0);
        },
      },
      {
        name: 'Loading → Empty：全部成功且合計為零',
        answers: { [readmoo.id]: [], [kobo.id]: [], [pubu.id]: [] },
        statuses: ['0 筆', '0 筆', '0 筆'],
        check: async (page: Page) => {
          await expect(message(page, '查無搜尋結果')).toBeVisible();
          await expect(failureNotice(page)).toHaveCount(0);
        },
      },
      {
        name: 'Loading → Partial：有結果、0 筆與失敗的書店各自更新',
        answers: { [kobo.id]: [], [pubu.id]: 'failed' },
        // A bookstore that failed goes to the end of the list.
        statuses: ['2 筆', '0 筆', '查詢失敗'],
        check: async (page: Page) => {
          await expect(failureNotice(page)).toBeVisible();
          await expect(bookTitles(page)).toHaveCount(2);
        },
      },
      {
        name: 'Loading → Error：全部失敗，不說查無結果',
        answers: { [readmoo.id]: 'failed', [kobo.id]: 'failed', [pubu.id]: 'failed' },
        statuses: ['查詢失敗', '查詢失敗', '查詢失敗'],
        check: async (page: Page) => {
          await expect(message(page, '搜尋失敗')).toBeVisible();
          await expect(message(page, '查無搜尋結果')).toHaveCount(0);
        },
      },
    ] as Array<{
      name: string;
      answers: MockApi['answers'];
      statuses: string[];
      check: (page: Page) => Promise<void>;
    }>) {
      test(name, async ({ page, api }) => {
        Object.assign(api.answers, answers);
        const searches = await holdSearches(page);
        const query = searched.map(({ id }) => `&bookstores=${id}`).join('');
        await page.goto(`/searches?q=小王子${query}`);
        await expectMessage(page, '正在搜尋「小王子」', '正在查詢各書店的電子書與價格。');
        await expectBookstores(page, layout, pending);

        // The list that is open while the search runs changes in place.
        if (layout !== 'desktop') await bookstoreSwitcher(page).click();
        await searches.release();
        await expectTabNames(
          page.getByRole('tab', { name: /^(?!全部)/ }),
          searched.map(({ displayName }, index) => `${displayName} ${statuses[index]}`),
        );
        if (layout !== 'desktop') await page.keyboard.press('Escape');

        await check(page);
        await expect(art(page)).toHaveCount(0);
        expect(searches.count()).toBe(1);
      });
    }

    test('Ready → Loading：套用新範圍，沒選過的書店加入查詢，移除的不再列出', async ({
      page,
      api,
    }) => {
      await openRecord(page, api, [readmoo.id, kobo.id]);
      await expect(failureNotice(page)).toHaveCount(0);
      await expectBookstores(page, layout, [
        `${readmoo.displayName} 2 筆`,
        `${kobo.displayName} 2 筆`,
      ]);
      const searches = await holdSearches(page);

      await openFilter(page);
      await page.getByRole('checkbox', { name: readmoo.displayName }).uncheck();
      await page.getByRole('checkbox', { name: pubu.displayName }).check();
      await applyFilter(page);
      await expect(bookStreet(page)).toBeVisible();
      await expect(bookTitles(page)).toHaveCount(0);
      await expectBookstores(page, layout, [
        `${kobo.displayName} 查詢中`,
        `${pubu.displayName} 查詢中`,
      ]);

      await searches.release();
      await expect(bookTitles(page)).toHaveCount(3);
      expect(api.receivedSearches).toEqual([
        { keyword: '小王子', bookstoreIds: [kobo.id, pubu.id] },
      ]);
    });

    test('Partial → Loading：套用新範圍，失敗的提示跟著舊結果移除', async ({ page, api }) => {
      await openRecord(page, api, [readmoo.id, kobo.id, failing.id]);
      await expect(failureNotice(page)).toBeVisible();
      const searches = await holdSearches(page);

      await openFilter(page);
      await page.getByRole('checkbox', { name: failing.displayName }).uncheck();
      await applyFilter(page);
      await expect(bookStreet(page)).toBeVisible();
      await expect(failureNotice(page)).toHaveCount(0);

      await searches.release();
      await expect(bookTitles(page)).toHaveCount(4);
      await expect(failureNotice(page)).toHaveCount(0);
      expect(api.receivedSearches).toEqual([
        { keyword: '小王子', bookstoreIds: [readmoo.id, kobo.id] },
      ]);
    });

    test('新一輪搜尋：有結果、0 筆與失敗的書店都重新查詢', async ({ page, api }) => {
      api.answers[kobo.id] = [];
      await openRecord(page, api, [readmoo.id, kobo.id, failing.id]);
      await expectBookstores(page, layout, [
        `${readmoo.displayName} 2 筆`,
        `${kobo.displayName} 0 筆`,
        `${failing.displayName} 查詢失敗`,
      ]);
      delete api.answers[kobo.id];
      const searches = await holdSearches(page);

      await searchFor(page, '哈利波特');
      await expectMessage(page, '正在搜尋「哈利波特」', '正在查詢各書店的電子書與價格。');
      await expectBookstores(
        page,
        layout,
        [readmoo, kobo, failing].map(({ displayName }) => `${displayName} 查詢中`),
      );
      await searches.release();
      await expect(bookTitles(page)).toHaveCount(4);
      await expectBookstores(page, layout, [
        `${readmoo.displayName} 2 筆`,
        `${kobo.displayName} 2 筆`,
        `${failing.displayName} 查詢失敗`,
      ]);
    });
  });
}
