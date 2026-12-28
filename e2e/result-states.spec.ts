import type { Locator, Page } from '@playwright/test';
import {
  booksByStore,
  failing,
  kobo,
  type MockApi,
  offline,
  pubu,
  readmoo,
} from './support/mockApi';
import { type Layout, layouts } from './support/pageStates';
import {
  bookstoreSwitcher,
  bookTitles,
  expect,
  expectHomePage,
  expectToolsReady,
  keywordInput,
  searchFor,
  test,
} from './support/test';

// The results page when it has no books to show, or not all of them (#194, docs/redesign-spec.md
// 3.2 and 4.1), in the three layouts.

const tab = (page: Page, name: string | RegExp) => page.getByRole('tab', { name });
const message = (page: Page, title: string) => page.getByRole('heading', { name: title, level: 2 });
const box = async (locator: Locator) => {
  const found = await locator.boundingBox();
  if (!found) throw new Error('The element is not on the page.');
  return found;
};
const notice = (page: Page) => page.getByText(/^\d+ 間書店查詢失敗，僅顯示已取得的結果。$/);

/** A record of these bookstores, changed before the page opens it. */
const openRecord = async (
  page: Page,
  api: MockApi,
  ids: string[],
  change: (results: ReturnType<MockApi['addRecord']>['results']) => void = () => {},
) => {
  const record = api.addRecord('小王子', ids);
  change(record.results);
  await page.goto(`/searches/${record.id}`);
  await expectToolsReady(page);
  return record;
};

/** Opens the list of the bookstores: the sidebar is always open, the others open from the header. */
const openList = async (page: Page, layout: Layout) => {
  if (layout === 'desktop') return;
  await bookstoreSwitcher(page).click();
  await expect(page.getByRole('dialog', { name: '切換書店' })).toBeVisible();
};

const chooseBookstore = async (page: Page, layout: Layout, name: string) => {
  await openList(page, layout);
  await tab(page, name).click();
  await expect(page.getByRole('dialog', { name: '切換書店' })).toBeHidden();
  // The switcher gives the focus back a moment after it closed, and would take it from what a test
  // focuses before that.
  if (layout !== 'desktop') await expect(bookstoreSwitcher(page)).toBeFocused();
};

/** Goes back to the whole search: 全部書店, or on a phone 查看全部結果 at the end of the sheet. */
const chooseAll = async (page: Page, layout: Layout) => {
  await openList(page, layout);
  if (layout === 'phone') {
    await page.getByRole('button', { name: '查看全部結果' }).click();
  } else {
    await tab(page, /^全部/).click();
  }
  await expect(page.getByRole('dialog', { name: '切換書店' })).toBeHidden();
};

const closeList = async (page: Page, layout: Layout) => {
  if (layout === 'desktop') return;
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: '切換書店' })).toBeHidden();
};

for (const layout of ['desktop', 'tablet', 'phone'] as const) {
  const { label, viewport } = layouts[layout];

  test.describe(`結果頁的狀態${label}`, () => {
    test.use({ viewport });

    test('部分失敗：保留成功的結果，提示在結果上方，搜尋仍可用', async ({ page, api }) => {
      await openRecord(page, api, [readmoo.id, kobo.id, failing.id]);

      await expect(notice(page)).toHaveText('1 間書店查詢失敗，僅顯示已取得的結果。');
      await expect(bookTitles(page)).toHaveCount(4);
      const noticeBox = await box(notice(page));
      const firstBook = await box(bookTitles(page).first());
      expect(noticeBox.y + noticeBox.height).toBeLessThan(firstBook.y);
      if (layout === 'phone') {
        // Below the header with the keyword.
        const header = await box(page.getByRole('banner'));
        expect(noticeBox.y).toBeGreaterThanOrEqual(header.y + header.height);
      }

      // The search is still usable.
      await keywordInput(page).fill('大亨小傳');
      await keywordInput(page).press('Enter');
      await expect.poll(() => api.receivedSearches.map(({ keyword }) => keyword)).toEqual([
        '大亨小傳',
      ]);
    });

    test('書店清單：筆數、0 與警告三角形，不用破折號', async ({ page, api }) => {
      await openRecord(page, api, [readmoo.id, kobo.id, failing.id], (results) => {
        results[1].books = [];
      });
      await openList(page, layout);

      await expect(tab(page, readmoo.displayName)).toHaveAccessibleName(
        `${readmoo.displayName} 2 筆`,
      );
      await expect(tab(page, kobo.displayName)).toHaveAccessibleName(`${kobo.displayName} 0 筆`);
      // The warning has a name: the state is not only a color.
      await expect(tab(page, failing.displayName)).toHaveAccessibleName(
        `${failing.displayName} 查詢失敗`,
      );
      await expect(
        tab(page, failing.displayName).getByRole('img', { name: '查詢失敗' }),
      ).toBeVisible();
      await expect(page.getByRole('tablist')).not.toContainText(/[－—–-]/);
    });

    test('單店失敗：顯示該店的失敗畫面，回全部書店仍是這次範圍內的全部結果', async ({
      page,
      api,
    }) => {
      await openRecord(page, api, [readmoo.id, kobo.id, failing.id]);

      await chooseBookstore(page, layout, failing.displayName);
      await expect(message(page, `${failing.displayName} 查詢失敗`)).toBeVisible();
      await expect(page.getByText('無法取得這間書店的資料，請稍後重試。')).toBeVisible();
      await expect(notice(page)).toBeHidden();
      await expect(bookTitles(page)).toHaveCount(0);

      await chooseAll(page, layout);
      await expect(bookTitles(page)).toHaveCount(4);
      await expect(notice(page)).toBeVisible();
      expect(api.receivedSearches).toEqual([]);
    });

    test('單店無結果：顯示 0 筆的單店畫面，查看全部結果回到這次範圍內的全部結果', async ({
      page,
      api,
    }) => {
      await openRecord(page, api, [readmoo.id, kobo.id, pubu.id], (results) => {
        results[1].books = [];
      });

      await chooseBookstore(page, layout, kobo.displayName);
      await expect(message(page, `${kobo.displayName} 查無結果`)).toBeVisible();
      await expect(page.getByText('其他書店共有 3 筆搜尋結果。')).toBeVisible();
      // The header gives no number for a bookstore without books.
      await expect(page.getByRole('banner')).not.toContainText('0 筆');

      await page.getByRole('main').getByRole('button', { name: '查看全部結果' }).click();
      await expect(bookTitles(page)).toHaveCount(3);
      if (layout === 'desktop') {
        await expect(tab(page, /^全部/)).toHaveAttribute('aria-selected', 'true');
      } else {
        await expect(bookstoreSwitcher(page)).toContainText(
          layout === 'phone' ? '已選 3 間' : '全部結果',
        );
      }
      expect(api.receivedSearches).toEqual([]);
    });

    test('單店無結果時用鍵盤按查看全部結果，焦點移到結果開頭', async ({ page, api }) => {
      await openRecord(page, api, [readmoo.id, kobo.id], (results) => {
        results[1].books = [];
      });
      await chooseBookstore(page, layout, kobo.displayName);
      const showAll = page.getByRole('main').getByRole('button', { name: '查看全部結果' });

      await showAll.focus();
      await page.keyboard.press('Enter');
      await expect(bookTitles(page)).toHaveCount(2);
      await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
      // The next Tab key goes on with the results.
      await page.keyboard.press('Tab');
      await expect(page.getByRole('tabpanel')).toBeFocused();
    });

    test('查無結果：全部成功而且是 0 筆，修改搜尋條件選取搜尋欄的詞', async ({ page, api }) => {
      await openRecord(page, api, [readmoo.id, kobo.id], (results) => {
        for (const result of results) result.books = [];
      });

      await expect(message(page, '查無搜尋結果')).toBeVisible();
      await expect(page.getByText('試著縮短關鍵字，或改用 ISBN 搜尋。')).toBeVisible();
      await expect(notice(page)).toBeHidden();
      if (layout !== 'phone') await expect(page.getByRole('banner')).toContainText('搜尋結果');

      // The list is `emptylist`: every bookstore shows 0.
      await openList(page, layout);
      await expect(tab(page, kobo.displayName)).toHaveAccessibleName(`${kobo.displayName} 0 筆`);
      await closeList(page, layout);

      await page.getByRole('button', { name: '修改搜尋條件' }).click();
      await expect(keywordInput(page)).toBeFocused();
      const selected = await keywordInput(page).evaluate((input: HTMLInputElement) =>
        input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0),
      );
      expect(selected).toBe('小王子');
      expect(api.receivedSearches).toEqual([]);
    });

    test('部分失敗而成功的書店都是 0 筆：仍揭露沒完成的書店', async ({ page, api }) => {
      await openRecord(page, api, [readmoo.id, failing.id], (results) => {
        results[0].books = [];
      });

      await expect(notice(page)).toHaveText('1 間書店查詢失敗，僅顯示已取得的結果。');
      await expect(bookTitles(page)).toHaveCount(0);
    });

    test('全部失敗：顯示搜尋失敗，不顯示查無結果或 0 筆', async ({ page, api }) => {
      await openRecord(page, api, [readmoo.id, kobo.id], (results) => {
        for (const result of results) Object.assign(result, { isOkay: false, books: [] });
      });

      await expect(message(page, '搜尋失敗')).toBeVisible();
      await expect(page.getByText('暫時無法取得搜尋結果，請稍後再試。')).toBeVisible();
      await expect(message(page, '查無搜尋結果')).toBeHidden();
      await expect(notice(page)).toBeHidden();

      await openList(page, layout);
      // Nobody answered, so the whole search has no number, not 0.
      if (layout !== 'phone') await expect(tab(page, /^全部/)).toHaveAccessibleName('全部結果');
      await expect(tab(page, kobo.displayName)).toHaveAccessibleName(
        `${kobo.displayName} 查詢失敗`,
      );
      await tab(page, kobo.displayName).click();
      await expect(message(page, `${kobo.displayName} 查詢失敗`)).toBeVisible();
    });

    test('搜尋無法執行：顯示搜尋失敗', async ({ page, api }) => {
      api.isSearchDown = true;
      await page.clock.install();
      await page.goto('/');
      await searchFor(page, '小王子');

      await expect(async () => {
        await page.clock.fastForward(5000);
        await expect(message(page, '搜尋失敗')).toBeVisible({ timeout: 100 });
      }).toPass();
      await expect(bookTitles(page)).toHaveCount(0);
      await expect(page.getByText(/\d+ 筆/)).toHaveCount(0);
    });

    test('分享連結失效：找不到紀錄，回首頁搜尋回到首頁，不顯示成查到 0 筆', async ({
      page,
    }) => {
      await page.clock.install();
      await page.goto('/searches/unknown');

      await expect(async () => {
        await page.clock.fastForward(5000);
        await expect(message(page, '找不到這筆搜尋紀錄')).toBeVisible({ timeout: 100 });
      }).toPass();
      await expect(page.getByText('分享連結可能已失效，請重新搜尋。')).toBeVisible();
      await expect(message(page, '查無搜尋結果')).toBeHidden();
      await expect(page.getByText(/\d+ 筆/)).toHaveCount(0);
      if (layout === 'desktop') {
        // The bookstores show without a number, and cannot be chosen.
        await expect(tab(page, readmoo.displayName)).toBeDisabled();
        await expect(tab(page, readmoo.displayName)).toHaveAccessibleName(readmoo.displayName);
      }

      await page.getByRole('link', { name: '回首頁搜尋' }).click();
      await expectHomePage(page);
    });

    test('書封載入失敗：顯示書本占位圖，其餘資料保留', async ({ page, api }) => {
      await page.route('https://covers.example.com/**', (route) =>
        route.request().url().endsWith('/broken.jpg')
          ? route.abort()
          : route.fulfill({
              contentType: 'image/svg+xml',
              body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="420"/>',
            }),
      );
      await openRecord(page, api, [readmoo.id], (results) => {
        results[0].books = results[0].books.map((book, index) => ({
          ...book,
          thumbnail: `https://covers.example.com/${index ? 'fine' : 'broken'}.jpg`,
        }));
      });

      const covers = page.locator('img[src^="https://covers.example.com/"]');
      await expect(covers).toHaveCount(1);
      await expect(covers).toHaveAttribute('src', /fine/);
      await expect(page.locator('.cover-placeholder')).toHaveCount(1);
      await expect(bookTitles(page)).toHaveText(booksByStore[readmoo.id].map(({ title }) => title));
      await expect(page.getByText('NT$ 1,200')).toBeVisible();
    });

    test('驗收路徑 C：從已篩選的範圍點單店再回全部，清單只列這次的書店，切換不查詢', async ({
      page,
      api,
    }) => {
      await openRecord(page, api, [readmoo.id, kobo.id, pubu.id]);
      await openList(page, layout);
      const names = [readmoo.displayName, kobo.displayName, pubu.displayName];
      await expect(page.getByRole('tab')).toHaveCount(layout === 'phone' ? 3 : 4);
      for (const name of names) await expect(tab(page, name)).toBeVisible();
      await expect(tab(page, failing.displayName)).toHaveCount(0);
      await expect(page.getByRole('tablist')).not.toContainText(/[－—–-]/);
      await closeList(page, layout);

      await chooseBookstore(page, layout, pubu.displayName);
      await expect(bookTitles(page)).toHaveCount(1);
      await chooseAll(page, layout);
      await expect(bookTitles(page)).toHaveCount(5);
      expect(api.receivedSearches).toEqual([]);
    });

    test('驗收路徑 D：停服的書店不在切換書店裡，0 筆仍顯示 0', async ({ page, api }) => {
      await page.goto('/');
      await searchFor(page, '小王子');
      await expect(bookTitles(page).first()).toBeVisible();
      await expectToolsReady(page);
      await openList(page, layout);

      await expect(tab(page, offline.displayName)).toHaveCount(0);
      await expect(tab(page, readmoo.displayName)).toBeVisible();
      await closeList(page, layout);

      await openRecord(page, api, [readmoo.id, kobo.id], (results) => {
        for (const result of results) result.books = [];
      });
      await openList(page, layout);
      await expect(tab(page, readmoo.displayName)).toHaveAccessibleName(
        `${readmoo.displayName} 0 筆`,
      );
    });
  });
}

test.describe('失敗時的側欄', () => {
  test.use({ viewport: layouts.desktop.viewport });

  for (const [contrast, opacity] of [
    ['no-preference', '0.6'],
    ['more', '1'],
  ] as const) {
    test(`搜尋失敗時側欄照原型變淡，提高對比時不變淡（prefers-contrast: ${contrast}）`, async ({
      page,
      api,
    }) => {
      await page.emulateMedia({ contrast });
      await openRecord(page, api, [readmoo.id, kobo.id], (results) => {
        for (const result of results) Object.assign(result, { isOkay: false, books: [] });
      });
      await expect(page.locator('html')).toHaveAttribute(
        'data-contrast',
        contrast === 'more' ? 'more' : 'normal',
      );
      await expect
        .poll(() =>
          page
            .getByRole('tablist')
            .evaluate((list) => list.parentElement && getComputedStyle(list.parentElement).opacity),
        )
        .toBe(opacity);
    });
  }
});

test.describe('只搜尋部分書店（limited）', () => {
  test.use({ viewport: layouts.phone.viewport });

  test('手機的副標與面板說明已選幾間；搜尋全部書店時照舊', async ({
    page,
    api,
  }) => {
    await openRecord(page, api, [readmoo.id, kobo.id, pubu.id]);
    await expect(bookstoreSwitcher(page)).toContainText('已選 3 間 · 5 筆');
    await bookstoreSwitcher(page).click();
    await expect(page.getByRole('dialog', { name: '切換書店' })).toHaveAccessibleDescription(
      '已選 3 間書店',
    );
    await page.keyboard.press('Escape');

    await openRecord(page, api, []);
    await expect(bookstoreSwitcher(page)).toContainText('全部書店 · 5 筆');
    await bookstoreSwitcher(page).click();
    await expect(page.getByRole('dialog', { name: '切換書店' })).toHaveAccessibleDescription(
      '查看單一書店的搜尋結果',
    );
  });
});
