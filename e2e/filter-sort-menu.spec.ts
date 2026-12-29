import type { Page } from '@playwright/test';
import { failing, kobo, type MockApi, offline, pubu, readmoo } from './support/mockApi';
import {
  applyFilter,
  applyHomeFilter,
  applyHomeOrder,
  applyOrder,
  bookstoreSwitcher,
  bookTitles,
  clickOutsideDialog,
  expect,
  expectApplied,
  expectBookstoreTabs,
  expectResultsPage,
  filterSortButton,
  moreButton,
  openFilter,
  openMore,
  openSort,
  searchFor,
  switchBookstore,
  test,
} from './support/test';

// 篩選與排序 of the results page (#196, docs/redesign-spec.md 3.3 and 4.3).

const sizes = {
  desktop: { label: '桌面', viewport: { width: 1440, height: 900 } },
  landscape: { label: '平板橫向', viewport: { width: 1194, height: 834 } },
  tablet: { label: '平板直向', viewport: { width: 834, height: 1194 } },
  phone: { label: '手機', viewport: { width: 390, height: 844 } },
};
type Size = keyof typeof sizes;
const allSizes = Object.keys(sizes) as Size[];

const menu = (page: Page) => page.getByRole('dialog', { name: '篩選與排序' });
const checkbox = (page: Page, name: string) => page.getByRole('checkbox', { name });
const token = (page: Page, text: string) => page.getByRole('button', { name: `移除條件：${text}` });

/** Opens a search that has its record already, so that the page sends no search. */
const openRecord = async (page: Page, api: MockApi, ids: string[] = [], query = '') => {
  const { id } = api.addRecord('小王子', ids);
  await page.goto(`/searches/${id}${query}`);
  await expectResultsPage(page);
};

const boxOf = async (locator: ReturnType<Page['getByRole']>) => {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`${locator.toString()} is not on the page.`);
  return { ...box, right: box.x + box.width, bottom: box.y + box.height };
};

for (const size of allSizes) {
  const { label, viewport } = sizes[size];
  const isPhone = size === 'phone';

  test.describe(label, () => {
    test.use({ viewport });

    test('選單永遠列出兩項目前的值，各自開啟對應的彈窗', async ({ page, api }) => {
      await openRecord(page, api, [readmoo.id, kobo.id], '?order=priceAsc');
      await filterSortButton(page).click();
      await expect(menu(page).getByRole('button', { name: '篩選書店：已選 2 間' })).toBeFocused();
      await expect(menu(page).getByRole('button', { name: '排序方式：價格由低至高' })).toBeVisible();
      if (isPhone) await expect(menu(page)).toContainText('小王子 · 4 筆結果');
      await page.keyboard.press('Escape');
      await expect(filterSortButton(page)).toBeFocused();

      await openFilter(page);
      await expect(menu(page)).toBeHidden();
      await expect(checkbox(page, readmoo.displayName)).toBeChecked();
      await expect(checkbox(page, pubu.displayName)).not.toBeChecked();
      await page.keyboard.press('Escape');
      await openSort(page);
      await expect(page.getByRole('radio', { name: '價格由低至高' })).toBeChecked();
    });

    test('入口與彈窗在規格的位置', async ({ page, api }) => {
      await openRecord(page, api);
      const entry = await boxOf(filterSortButton(page));
      const field = await boxOf(page.getByRole('search'));
      if (isPhone) {
        expect(entry.x).toBeGreaterThan(field.right);
        expect(entry.right).toBeCloseTo(viewport.width - 17, 0);
      } else {
        expect(entry.right).toBeLessThan(field.x);
      }

      await filterSortButton(page).click();
      const options = await boxOf(menu(page));
      await page.keyboard.press('Escape');
      const filter = await boxOf(await openFilter(page));
      await page.keyboard.press('Escape');
      const sort = await boxOf(await openSort(page));
      if (isPhone) {
        for (const sheet of [options, filter, sort]) {
          expect(sheet.x).toBeCloseTo(12, 0);
          expect(sheet.width).toBeCloseTo(viewport.width - 24, 0);
          expect(sheet.bottom).toBeCloseTo(viewport.height - 14, 0);
        }
        return;
      }
      expect(filter.width).toBeCloseTo(610, 0);
      expect(filter.x + filter.width / 2).toBeCloseTo(viewport.width / 2, 0);
      expect(filter.y + filter.height / 2).toBeCloseTo(viewport.height / 2, 0);
      // They hang below the button, which they are as wide as the prototype draws them.
      for (const [popover, width] of [[options, 342], [sort, 356]] as const) {
        expect(popover.width).toBeCloseTo(width, 0);
        expect(popover.y).toBeGreaterThanOrEqual(entry.bottom);
        expect(popover.x).toBeLessThan(entry.right);
        expect(popover.right).toBeGreaterThan(entry.x);
        expect(popover.x).toBeGreaterThan(0);
      }
    });

    test('套用新範圍重新查詢並保留排序；同樣的範圍不查詢', async ({ page, api }) => {
      await openRecord(page, api, [], '?order=priceDesc');
      await openFilter(page);
      await checkbox(page, readmoo.displayName).uncheck();
      await checkbox(page, readmoo.displayName).check();
      await applyFilter(page);
      const address = page.url();

      await openFilter(page);
      await checkbox(page, readmoo.displayName).uncheck();
      await checkbox(page, pubu.displayName).uncheck();
      expect(api.receivedSearches).toEqual([]);
      await applyFilter(page);
      await expect(bookTitles(page)).toHaveText(['測試書丁', '測試書丙']);
      expect(page.url()).not.toBe(address);
      expect(new URL(page.url()).search).toBe('?order=priceDesc');
      expect(api.receivedSearches).toEqual([
        { keyword: '小王子', bookstoreIds: [kobo.id, failing.id] },
      ]);
    });

    test('排序只重新排列，不查詢，重新整理後還原', async ({ page, api }) => {
      await openRecord(page, api, [readmoo.id, kobo.id]);
      const sort = await openSort(page);
      await sort.getByRole('radio', { name: '價格由低至高' }).check();
      // Only 套用排序 changes the results.
      // On a phone, the sheet hides the page behind it from screen readers.
      const titles = page.getByRole('heading', { name: /^測試書/, includeHidden: true });
      await expect(titles.first()).toHaveText('測試書甲');
      expect(new URL(page.url()).search).toBe('');
      await sort.getByRole('button', { name: '套用排序' }).click();

      const cheapestFirst = ['測試書丙', '測試書甲', '測試書丁', '測試書乙'];
      await expect(bookTitles(page)).toHaveText(cheapestFirst);
      expect(new URL(page.url()).search).toBe('?order=priceAsc');
      await page.reload();
      await expect(bookTitles(page)).toHaveText(cheapestFirst);
      await expectApplied(page, '價格由低至高 | 已選 2 間');
      expect(api.receivedSearches).toEqual([]);
    });

    test('取消、關閉、Esc 與點外面都捨棄草稿，焦點回到入口', async ({ page, api }) => {
      await openRecord(page, api);
      const address = page.url();
      const ways = {
        Esc: () => page.keyboard.press('Escape'),
        關閉: () => page.getByRole('button', { name: '關閉' }).click(),
      };
      for (const close of Object.values(ways)) {
        const filter = await openFilter(page);
        await checkbox(page, readmoo.displayName).uncheck();
        await close();
        await expect(filter).toBeHidden();
        await expect(filterSortButton(page)).toBeFocused();
        const sort = await openSort(page);
        await sort.getByRole('radio', { name: '價格由低至高' }).check();
        await close();
        await expect(sort).toBeHidden();
        await expect(filterSortButton(page)).toBeFocused();
      }
      await openSort(page);
      await page.getByRole('radio', { name: '價格由低至高' }).check();
      await page.getByRole('button', { name: '取消', exact: true }).click();
      await expect(filterSortButton(page)).toBeFocused();

      await openFilter(page);
      await checkbox(page, readmoo.displayName).uncheck();
      await clickOutsideDialog(page);
      await openSort(page);
      await page.getByRole('radio', { name: '價格由低至高' }).check();
      await clickOutsideDialog(page);

      await openFilter(page);
      await expect(checkbox(page, readmoo.displayName)).toBeChecked();
      await page.keyboard.press('Escape');
      await openSort(page);
      await expect(page.getByRole('radio', { name: '綜合排序' })).toBeChecked();
      expect(page.url()).toBe(address);
      expect(api.receivedSearches).toEqual([]);
    });

    test('「取消全選」清空勾選，空的範圍不能套用；停服的書店不能勾', async ({ page, api }) => {
      await openRecord(page, api, [readmoo.id, kobo.id]);
      const filter = await openFilter(page);
      await expect(filter).toContainText('已選 2 間書店，共 5 間');
      const outOfService = checkbox(page, offline.displayName);
      await expect(outOfService).toBeDisabled();
      await expect(outOfService).toHaveAccessibleDescription('無法勾選的書店目前暫停服務。');

      await filter.getByRole('button', { name: '取消全選' }).click();
      await expect(filter.getByRole('checkbox', { checked: true })).toHaveCount(0);
      await filter.getByRole('button', { name: '套用篩選' }).click();
      await expect(filter.getByRole('alert')).toHaveText('請選擇至少一家書店。');
      await expect(filter).toBeVisible();
      expect(api.receivedSearches).toEqual([]);

      await filter.getByRole('button', { name: '全選', exact: true }).click();
      await expect(filter).not.toContainText('請選擇至少一家書店。');
      await expect(filter.getByRole('checkbox', { checked: true })).toHaveCount(4);
      await expect(outOfService).not.toBeChecked();
      await applyFilter(page);
      await expectApplied(page);
      expect(api.receivedSearches).toEqual([{ keyword: '小王子', bookstoreIds: [] }]);
    });

    test('新範圍不含正在看的書店時，回到新範圍的全部結果', async ({ page, api }) => {
      await openRecord(page, api, [readmoo.id, kobo.id, pubu.id]);
      const look = (name: string) =>
        size === 'desktop' || size === 'landscape'
          ? page.getByRole('tab', { name }).click()
          : switchBookstore(page, name);
      await look(pubu.displayName);
      await expect(bookTitles(page)).toHaveText(['測試書戊']);

      await openFilter(page);
      await checkbox(page, pubu.displayName).uncheck();
      await applyFilter(page);
      await expect(bookTitles(page)).toHaveText(['測試書甲', '測試書乙', '測試書丙', '測試書丁']);
      await expect(page.getByRole('heading', { level: 2 }).first()).toContainText(
        isPhone ? '已選 2 間 · 4 筆' : '全部結果',
      );
    });

    test('驗收路徑 A：首頁選三店、低價優先、送出，兩個條件都保留', async ({ page, api }) => {
      await page.goto('/');
      await applyHomeFilter(page, [readmoo.displayName, kobo.displayName, pubu.displayName]);
      await applyHomeOrder(page, '價格由低至高');
      await searchFor(page, '小王子');
      await expectResultsPage(page);

      await expectApplied(page, '價格由低至高 | 已選 3 間');
      await expect(bookTitles(page)).toHaveText([
        '測試書丙',
        '測試書戊',
        '測試書甲',
        '測試書丁',
        '測試書乙',
      ]);
      expect(api.receivedSearches).toEqual([
        { keyword: '小王子', bookstoreIds: [readmoo.id, kobo.id, pubu.id] },
      ]);
      if (size === 'desktop' || size === 'landscape') {
        await expect(filterSortButton(page)).toHaveText('價格由低至高 | 已選 3 間', { useInnerText: true });
        await expectBookstoreTabs(page, [
          '全部',
          readmoo.displayName,
          kobo.displayName,
          pubu.displayName,
        ]);
      }
    });
  });
}

for (const size of ['desktop', 'landscape'] as const) {
  test(`寬版摘要的五種組合，和正在看的書店無關（${sizes[size].label}）`, async ({ page, api }) => {
    await page.setViewportSize(sizes[size].viewport);
    const three = [readmoo.id, kobo.id, pubu.id];
    const cases: Array<[string[], string, string]> = [
      [[], '', '篩選與排序'],
      [[], '?order=priceAsc', '價格由低至高'],
      [three, '', '已選 3 間'],
      [three, '?order=priceAsc', '價格由低至高 | 已選 3 間'],
      [three, '?order=priceDesc', '價格由高至低 | 已選 3 間'],
    ];
    for (const [ids, query, text] of cases) {
      await openRecord(page, api, ids, query);
      await expect(filterSortButton(page)).toHaveText(text, { useInnerText: true });
      await page.getByRole('tab', { name: kobo.displayName }).click();
      await expect(filterSortButton(page)).toHaveText(text, { useInnerText: true });
    }
  });
}

for (const { width, summary } of [
  { width: 992, summary: '低價優先 | 已選 3 間' },
  { width: 1099, summary: '低價優先 | 已選 3 間' },
  { width: 1100, summary: '價格由低至高 | 已選 3 間' },
  { width: 1194, summary: '價格由低至高 | 已選 3 間' },
]) {
  test(`寬 ${width}px：兩項都套用又有回頂鍵時，書店名稱與筆數完整，選單仍在入口下方`, async ({
    page,
    api,
  }) => {
    // The longest name of a bookstore that the site shows, with enough books to scroll.
    const longest = { ...pubu, displayName: 'Google Play 圖書' };
    api.bookstores = api.bookstores.map((store) => (store.id === pubu.id ? longest : store));
    const [book] = api.addRecord('小王子', [pubu.id]).results[0].books;
    api.answers[pubu.id] = Array.from({ length: 120 }, () => book);
    // Choosing a bookstore scrolls to the top, and a smooth scroll could go on after the test has
    // scrolled down.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height: 800 });
    await openRecord(page, api, [readmoo.id, kobo.id, pubu.id], '?order=priceAsc');
    // The code of the table loads on its own. Without the books the page is too short to scroll.
    await expect(page.getByRole('table')).toBeVisible();
    const header = page.getByRole('banner');

    for (const name of ['全部結果', 'Google Play 圖書']) {
      if (name !== '全部結果') await page.getByRole('tab', { name }).click();
      await page.evaluate(() => scrollTo(0, 900));
      await expect(header.getByRole('button', { name: '回到頁首' })).toBeVisible();
      await expect(filterSortButton(page)).toHaveText(summary, { useInnerText: true });
      await expectApplied(page, '價格由低至高 | 已選 3 間');

      const heading = header.getByRole('heading', { level: 2, name });
      const count = header.getByText(/^\d+ 筆$/);
      const cut = await header.evaluate((element) =>
        [...element.querySelectorAll('h2, h2 *, h2 + p, button')]
          // The text itself is measured too: `scrollWidth` leaves out a part of a pixel.
          .filter((part) => {
            const text = document.createRange();
            text.selectNodeContents(part);
            const { width } = part.getBoundingClientRect();
            return (
              part.scrollWidth > part.clientWidth + 1 ||
              text.getBoundingClientRect().width > width + 0.1
            );
          })
          .map((part) => part.textContent),
      );
      expect(cut).toEqual([]);

      // One line, in this order, inside the window.
      const parts = [
        heading,
        count,
        header.getByRole('button', { name: '回到頁首' }),
        filterSortButton(page),
        moreButton(page),
        page.getByRole('search'),
      ];
      const boxes = [];
      for (const part of parts) boxes.push(await boxOf(part));
      boxes.reduce((left, right) => {
        expect(right.x).toBeGreaterThanOrEqual(left.right - 0.5);
        expect(Math.abs(right.y + right.height / 2 - (left.y + left.height / 2))).toBeLessThan(3);
        return right;
      });
      expect(boxes[5].right).toBeLessThanOrEqual(width);
      expect(boxes[5].width).toBeGreaterThan(90);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

      // The menus follow the field, which gave some of its width away.
      const more = await boxOf(await openMore(page));
      expect(Math.abs(more.right - boxes[4].right)).toBeLessThan(10);
      await page.keyboard.press('Escape');
      const sort = await boxOf(await openSort(page));
      expect(Math.abs(sort.right - boxes[4].right)).toBeLessThan(10);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
    }
  });
}

test('收合側欄後，選單仍掛在入口下方', async ({ page, api }) => {
  await page.setViewportSize(sizes.desktop.viewport);
  await openRecord(page, api);
  await page.getByRole('button', { name: '書店側欄' }).click();
  const entry = await boxOf(filterSortButton(page));
  await filterSortButton(page).click();
  const options = await boxOf(menu(page));
  expect(options.y).toBeGreaterThanOrEqual(entry.bottom);
  expect(options.x).toBeLessThan(entry.right);
  expect(options.right).toBeGreaterThan(entry.x);
});

test.describe('平板直向的條件標籤', () => {
  test.use({ viewport: sizes.tablet.viewport });

  test('沒有條件時沒有標籤；兩個條件是兩個標籤，各自移除', async ({ page, api }) => {
    await openRecord(page, api);
    await expect(page.getByRole('button', { name: /^移除條件/ })).toHaveCount(0);

    await openRecord(page, api, [readmoo.id, kobo.id, pubu.id], '?order=priceAsc');
    await expect(page.getByRole('button', { name: /^移除條件/ })).toHaveText([
      '已選 3 間書店',
      '價格由低至高',
    ]);

    await token(page, '價格由低至高').click();
    await expect(token(page, '價格由低至高')).toHaveCount(0);
    await expect(bookTitles(page).first()).toHaveText('測試書甲');
    await expect(filterSortButton(page)).toBeFocused();
    expect(api.receivedSearches).toEqual([]);

    await token(page, '已選 3 間書店').click();
    await expect(token(page, '已選 3 間書店')).toHaveCount(0);
    await expect(filterSortButton(page)).toBeFocused();
    await expectResultsPage(page);
    await expectApplied(page);
    expect(api.receivedSearches).toEqual([{ keyword: '小王子', bookstoreIds: [] }]);
  });
});

test('手機副標跟著條件，單一書店用全名', async ({ page, api }) => {
  await page.setViewportSize(sizes.phone.viewport);
  const three = [readmoo.id, kobo.id, pubu.id];
  const cases: Array<[string[], string, string]> = [
    [[], '', '全部書店 · 5 筆'],
    [[], '?order=priceAsc', '低價優先 · 5 筆'],
    [[], '?order=priceDesc', '高價優先 · 5 筆'],
    [three, '', '已選 3 間 · 5 筆'],
    [three, '?order=priceAsc', '低價優先 · 已選 3 間 · 5 筆'],
  ];
  for (const [ids, query, text] of cases) {
    await openRecord(page, api, ids, query);
    await expect(bookstoreSwitcher(page)).toContainText(text);
  }
  await switchBookstore(page, pubu.displayName);
  await expect(bookstoreSwitcher(page)).toContainText(`${pubu.displayName} · 1 筆`);
});

test('失效的連結沒有關鍵字：套用的書店留到下一次搜尋', async ({ page, api }) => {
  await page.goto('/searches/unknown');
  await expect(page.getByText('分享連結可能已失效，請重新搜尋。')).toBeVisible();
  await openFilter(page);
  await page.getByRole('button', { name: '取消全選' }).click();
  await checkbox(page, kobo.displayName).check();
  await applyFilter(page);
  await expectApplied(page, '已選 1 間');
  expect(api.receivedSearches).toEqual([]);

  await searchFor(page, '小王子');
  await expect(bookTitles(page)).toHaveText(['測試書丙', '測試書丁']);
  expect(api.receivedSearches).toEqual([{ keyword: '小王子', bookstoreIds: [kobo.id] }]);
});

test('沒有送出的關鍵字留在搜尋欄，套用範圍仍查詢原本的關鍵字', async ({ page, api }) => {
  await openRecord(page, api);
  const field = page.getByRole('textbox', { name: '搜尋書名或 ISBN' });
  await field.fill('哈利');
  await page.getByRole('tab', { name: '全部' }).click();
  await openFilter(page);
  await checkbox(page, readmoo.displayName).uncheck();
  await applyFilter(page);
  await expect(bookTitles(page)).toHaveCount(3);
  await expect(field).toHaveValue('哈利');
  expect(api.receivedSearches).toEqual([
    { keyword: '小王子', bookstoreIds: [kobo.id, pubu.id, failing.id] },
  ]);
});

test('減少動態效果時，選單與彈窗的開關相同', async ({ page, api }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize(sizes.phone.viewport);
  await openRecord(page, api);
  await openFilter(page);
  await checkbox(page, readmoo.displayName).uncheck();
  await applyFilter(page);
  await applyOrder(page, '價格由高至低');
  await expectApplied(page, '價格由高至低 | 已選 3 間');
});
