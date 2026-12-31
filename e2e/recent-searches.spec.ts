import type { Page } from '@playwright/test';
import { kobo, type MockApi, readmoo } from './support/mockApi';
import {
  applyFilter,
  bookTitles,
  expect,
  expectHomePage,
  expectResultsPage,
  keywordInput,
  openFilter,
  searchFor,
  test,
} from './support/test';

// 最近搜尋 of the search field on the results page (#29, docs/redesign-spec.md 2.2), in the four
// sizes of the prototype.

const sizes = {
  桌面: { width: 1440, height: 900 },
  平板橫向: { width: 1194, height: 834 },
  平板直向: { width: 834, height: 1194 },
  手機: { width: 390, height: 844 },
};

const storageKey = 'recent-searches';

const panel = (page: Page) => page.getByRole('region', { name: /^(最近搜尋|符合的紀錄)$/ });
const keywords = (page: Page) => panel(page).getByRole('listitem');
const keywordButton = (page: Page, keyword: string) =>
  panel(page).getByRole('button', { name: keyword, exact: true });
const removeButton = (page: Page, keyword: string) =>
  panel(page).getByRole('button', { name: `刪除「${keyword}」` });
const clearAll = (page: Page) => page.getByRole('button', { name: '清除最近搜尋' });
const confirmation = (page: Page) => page.getByRole('dialog', { name: '清除最近搜尋？' });
const cancelEditing = (page: Page) => page.getByRole('button', { name: '取消' });
const heading = (page: Page) => page.getByRole('heading', { level: 1 });

const save = (page: Page, saved: string[]) =>
  page.addInitScript(
    ([key, value]) => {
      // Only once, so that a reload keeps what the page saved.
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    },
    [storageKey, JSON.stringify(saved)] as const,
  );

const readSaved = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '[]') as string[], storageKey);

/** Opens a shared link of 小王子, which sends no search and saves nothing. */
const openRecord = async (page: Page, api: MockApi) => {
  const { id } = api.addRecord('小王子', [readmoo.id, kobo.id]);
  await page.goto(`/searches/${id}`);
  await expectResultsPage(page);
  await expect(bookTitles(page).first()).toBeVisible();
};

/** Edits the keyword, with this draft. */
const edit = async (page: Page, draft = '') => {
  await keywordInput(page).click();
  await keywordInput(page).fill(draft);
  await expect(cancelEditing(page)).toBeVisible();
};

for (const [label, viewport] of Object.entries(sizes)) {
  test.describe(label, () => {
    test.use({ viewport });

    test('首頁與結果頁送出的搜尋都記下，空白時列出，最新的在前，重複的移到最前', async ({ page }) => {
      await page.goto('/');
      await expectHomePage(page);
      for (const keyword of ['小王子', '哈利波特', '  小王子 ']) {
        await searchFor(page, keyword);
        await expect(heading(page)).toHaveText(`「${keyword.trim()}」的搜尋結果`);
        await expectResultsPage(page);
      }

      await edit(page);
      await expect(panel(page).getByRole('heading')).toHaveText('最近搜尋');
      await expect(keywords(page)).toHaveText(['小王子', '哈利波特']);

      await page.reload();
      await expectResultsPage(page);
      await edit(page);
      await expect(keywords(page)).toHaveText(['小王子', '哈利波特']);
    });

    test('有字時只列符合的，不分大小寫，不查詢；沒有符合的就不顯示', async ({ page, api }) => {
      await save(page, ['Atomic Habits', '原子習慣', '原子習慣實踐']);
      await openRecord(page, api);

      await edit(page, '原子');
      await expect(panel(page).getByRole('heading')).toHaveText('符合的紀錄');
      await expect(keywords(page)).toHaveText(['原子習慣', '原子習慣實踐']);
      await keywordInput(page).fill('HABIT');
      await expect(keywords(page)).toHaveText(['Atomic Habits']);
      await keywordInput(page).fill('沒有這本');
      await expect(panel(page)).toBeHidden();
      expect(api.receivedSearches).toEqual([]);
    });

    test('點一筆就用那個關鍵字重查，並移到最前', async ({ page, api }) => {
      await save(page, ['哈利波特', '原子習慣']);
      await openRecord(page, api);
      await edit(page);

      await keywordButton(page, '原子習慣').click();
      await expect(heading(page)).toHaveText('「原子習慣」的搜尋結果');
      await expectResultsPage(page);
      await expect(cancelEditing(page)).toBeHidden();
      await expect(panel(page)).toBeHidden();
      expect(api.receivedSearches.map(({ keyword }) => keyword)).toEqual(['原子習慣']);
      expect(await readSaved(page)).toEqual(['原子習慣', '哈利波特']);
    });

    test('刪一筆：其他的留著，仍在編輯；刪到沒有就不顯示', async ({ page, api }) => {
      await save(page, ['哈利波特', '原子習慣']);
      await openRecord(page, api);
      await edit(page);

      await removeButton(page, '哈利波特').click();
      await expect(keywords(page)).toHaveText(['原子習慣']);
      await expect(keywordInput(page)).toBeFocused();
      expect(await readSaved(page)).toEqual(['原子習慣']);

      await removeButton(page, '原子習慣').click();
      await expect(panel(page)).toBeHidden();
      await expect(cancelEditing(page)).toBeVisible();
      expect(api.receivedSearches).toEqual([]);
    });

    test('全部清除要確認：取消與 Esc 都保留，確認後清空，仍在編輯', async ({ page, api }) => {
      await save(page, ['哈利波特', '原子習慣']);
      await openRecord(page, api);
      await edit(page);

      for (const close of [
        () => confirmation(page).getByRole('button', { name: '取消' }).click(),
        () => page.keyboard.press('Escape'),
      ]) {
        await clearAll(page).click();
        await expect(confirmation(page)).toContainText('這會刪除此裝置上的搜尋紀錄。');
        await close();
        await expect(confirmation(page)).toBeHidden();
        await expect(clearAll(page)).toBeFocused();
        await expect(keywords(page)).toHaveText(['哈利波特', '原子習慣']);
      }

      await clearAll(page).click();
      await confirmation(page).getByRole('button', { name: '全部清除' }).click();
      await expect(confirmation(page)).toBeHidden();
      await expect(panel(page)).toBeHidden();
      await expect(keywordInput(page)).toBeFocused();
      await expect(cancelEditing(page)).toBeVisible();
      expect(await readSaved(page)).toEqual([]);
    });

    test('只用鍵盤：Tab 走到每一列，刪除後焦點回搜尋欄，Esc 還原關鍵字', async ({ page, api }) => {
      await save(page, ['哈利波特', '原子習慣']);
      await openRecord(page, api);
      await edit(page);

      const tabTo = async (target: ReturnType<typeof clearAll>) => {
        await expect(async () => {
          await page.keyboard.press('Tab');
          await expect(target).toBeFocused({ timeout: 100 });
        }).toPass();
      };
      await tabTo(clearAll(page));
      await tabTo(keywordButton(page, '哈利波特'));
      await tabTo(removeButton(page, '哈利波特'));
      await page.keyboard.press('Enter');
      await expect(keywordInput(page)).toBeFocused();
      await expect(keywords(page)).toHaveText(['原子習慣']);

      await tabTo(keywordButton(page, '原子習慣'));
      await page.keyboard.press('Escape');
      await expect(panel(page)).toBeHidden();
      await expect(cancelEditing(page)).toBeHidden();
      await expect(heading(page)).toHaveText('「小王子」的搜尋結果');
      expect(api.receivedSearches).toEqual([]);
    });
  });
}

test('最多顯示 5 筆、存 20 筆；其餘的仍比對得到', async ({ page, api }) => {
  await save(
    page,
    Array.from({ length: 20 }, (_, index) => `舊書 ${index + 1}`),
  );
  await openRecord(page, api);
  await edit(page);
  await expect(keywords(page)).toHaveText(['舊書 1', '舊書 2', '舊書 3', '舊書 4', '舊書 5']);
  await keywordInput(page).fill('舊書 20');
  await expect(keywords(page)).toHaveText(['舊書 20']);

  await searchFor(page, '新書');
  await expect(heading(page)).toHaveText('「新書」的搜尋結果');
  const saved = await readSaved(page);
  expect(saved).toHaveLength(20);
  expect(saved[0]).toBe('新書');
  expect(saved).not.toContain('舊書 20');
});

test('開啟分享連結不記；在那裡套用篩選是訪客的搜尋，會記', async ({ page, api }) => {
  await openRecord(page, api);
  await edit(page);
  await expect(panel(page)).toBeHidden();
  expect(await readSaved(page)).toEqual([]);

  await cancelEditing(page).click();
  const dialog = await openFilter(page);
  await dialog.getByRole('checkbox', { name: kobo.displayName }).uncheck();
  await applyFilter(page);
  await expect.poll(() => readSaved(page)).toEqual(['小王子']);
});

test('重試不記', async ({ page, api }) => {
  api.isSearchDown = true;
  await page.clock.install();
  // A link to a search that has not run yet.
  await page.goto('/searches?q=小王子');
  const retry = page.getByRole('button', { name: '重試' });
  await expect(async () => {
    await page.clock.fastForward(5000);
    await expect(retry).toBeVisible({ timeout: 100 });
  }).toPass();
  api.isSearchDown = false;
  await retry.click();
  await expect(bookTitles(page).first()).toBeVisible();
  expect(await readSaved(page)).toEqual([]);
});

test('捲動後面板蓋在清單與表頭上，按面板的空白處仍在編輯，點別處才離開', async ({ page, api }) => {
  await page.setViewportSize({ width: 1440, height: 500 });
  await save(page, ['哈利波特', '原子習慣']);
  await openRecord(page, api);
  await page.evaluate(() => window.scrollTo({ top: 100, behavior: 'instant' }));
  await edit(page);
  await panel(page).getByRole('heading').click();
  await expect(keywordInput(page)).toBeFocused();
  await expect(panel(page)).toBeVisible();

  await page.getByRole('banner').getByText('書名與作者').click();
  await expect(panel(page)).toBeHidden();
  await expect(cancelEditing(page)).toBeHidden();
});

test('確認彈窗打開時換版型：彈窗留著，取消後仍在編輯', async ({ page, api }) => {
  await save(page, ['哈利波特']);
  await openRecord(page, api);
  await edit(page);
  await clearAll(page).click();
  for (const viewport of [sizes.手機, sizes.平板直向]) {
    await page.setViewportSize(viewport);
    await expect(confirmation(page)).toBeVisible();
  }
  await confirmation(page).getByRole('button', { name: '取消' }).click();
  await expect(confirmation(page)).toBeHidden();
  await expect(keywords(page)).toHaveText(['哈利波特']);
});

for (const [label, breakStorage] of Object.entries({
  '瀏覽器不給用儲存空間': () =>
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('Blocked', 'SecurityError');
      },
    }),
  '存的內容不是清單': () => localStorage.setItem('recent-searches', '{"oops":'),
})) {
  test(`${label}時不報錯，這次打開的期間仍可用`, async ({ page }) => {
    const errors: Error[] = [];
    page.on('pageerror', (error) => errors.push(error));
    await page.addInitScript(breakStorage);
    await page.goto('/');
    await searchFor(page, '小王子');
    await expectResultsPage(page);
    await searchFor(page, '哈利波特');
    await expect(heading(page)).toHaveText('「哈利波特」的搜尋結果');
    await expectResultsPage(page);
    await edit(page);
    await expect(keywords(page)).toHaveText(['哈利波特', '小王子']);
    expect(errors).toEqual([]);
  });
}
