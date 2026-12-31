import type { Locator, Page } from '@playwright/test';
import { booksByStore, kobo, type MockApi, readmoo } from './support/mockApi';
import {
  bookstoreSwitcher,
  bookTitles,
  expect,
  expectApplied,
  expectResultsPage,
  filterSortButton,
  keywordInput,
  moreButton,
  openApp,
  openFilter,
  openMore,
  openShare,
  openSort,
  searchFor,
  test,
} from './support/test';

// A window that is turned or resized switches the layout of the results page. What is open stays
// open in the look of the new layout, with its draft and the focus, and so does the editing of the
// keyword (#222, docs/redesign-spec.md 4 and the path I of 5).

const sizes = {
  landscape: { label: '平板橫向', viewport: { width: 1194, height: 834 } },
  tablet: { label: '平板直向', viewport: { width: 834, height: 1194 } },
  phone: { label: '手機', viewport: { width: 390, height: 844 } },
};

type Size = keyof typeof sizes;

const switches: Array<[Size, Size]> = [
  ['tablet', 'landscape'],
  ['landscape', 'tablet'],
  ['landscape', 'phone'],
  ['phone', 'landscape'],
  ['tablet', 'phone'],
  ['phone', 'tablet'],
];

const cancelButton = (page: Page) => page.getByRole('button', { name: '取消', exact: true });
const magnifier = (page: Page) => page.getByRole('button', { name: '搜尋', exact: true });
const dialog = (page: Page, name: string) => page.getByRole('dialog', { name });
const sidebarButton = (page: Page) => page.getByRole('button', { name: '書店側欄' });

/** Two bookstores, with enough books to scroll. Sends no search. */
const openRecord = async (page: Page, api: MockApi, keyword = '小王子') => {
  const { id, results } = api.addRecord(keyword, [readmoo.id, kobo.id]);
  const [book] = booksByStore[kobo.id];
  results[1].books = Array.from({ length: 30 }, (_, index) => ({
    ...book,
    title: `測試書 ${index}`,
  }));
  await page.goto(`/searches/${id}`);
  await expectResultsPage(page);
};

const expectFocusInside = (locator: Locator) =>
  expect
    .poll(() => locator.evaluate((element) => element.contains(document.activeElement)))
    .toBe(true);

/** Switches the layout, and checks that every frame until well after it has an open dialog. */
const resizeWithDialog = async (page: Page, size: Size) => {
  await page.evaluate(() => {
    const startedAt = performance.now();
    const seen = { without: 0, time: 0 };
    Object.assign(window, { seen });
    const look = () => {
      seen.time = performance.now() - startedAt;
      if (!document.querySelector('[role=dialog]')) seen.without += 1;
      requestAnimationFrame(look);
    };
    look();
  });
  await page.setViewportSize(sizes[size].viewport);
  await expectLayout(page, size);
  // Longer than the wait of a phone for its results, after which its menus load.
  const seen = () =>
    page.evaluate(() => Reflect.get(window, 'seen') as { without: number; time: number });
  await expect.poll(async () => (await seen()).time).toBeGreaterThan(1600);
  expect(await seen()).toMatchObject({ without: 0 });
};

/** Only the wide layout has the button of the sidebar, and only a phone has no field in its header. */
const expectLayout = async (page: Page, size: Size) => {
  await expect(page.getByLabel('書店側欄')).toHaveCount(size === 'landscape' ? 1 : 0);
  await expect(page.locator('.results-phone')).toHaveCount(size === 'phone' ? 1 : 0);
};

/** A phone has bottom sheets; on the other layouts 篩選書店 and the dialogs of ⋯ are in the middle. */
const expectDialogPlace = async (panel: Locator, size: Size) => {
  const { width, height } = sizes[size].viewport;
  await expect
    .poll(async () => {
      const box = await panel.boundingBox();
      if (!box) return 'none';
      const isSheet =
        Math.abs(box.x - 12) < 1 &&
        Math.abs(box.width - (width - 24)) < 1 &&
        Math.abs(box.y + box.height - (height - 14)) < 1;
      const isCentered =
        Math.abs(box.x + box.width / 2 - width / 2) < 1 &&
        Math.abs(box.y + box.height / 2 - height / 2) < 1;
      return isSheet ? 'sheet' : isCentered ? 'centered' : 'elsewhere';
    })
    .toBe(size === 'phone' ? 'sheet' : 'centered');
};

/** The menus and 排序方式 are bottom sheets on a phone, and hang below the toolbar elsewhere. */
const expectMenuPlace = async (panel: Locator, size: Size) => {
  if (size === 'phone') return expectDialogPlace(panel, size);
  const box = await panel.boundingBox();
  expect(box?.y).toBeGreaterThan(60);
  expect(box?.y).toBeLessThan(80);
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThan(sizes[size].viewport.width - 200);
};

for (const [from, to] of switches) {
  test.describe(`${sizes[from].label} → ${sizes[to].label}`, () => {
    test.use({ viewport: sizes[from].viewport });

    test('篩選書店仍開著，沒套用的勾選還在，可以套用', async ({ page, api }) => {
      await openRecord(page, api);
      await openFilter(page);
      const panel = dialog(page, '篩選書店');
      await panel.getByRole('checkbox', { name: kobo.displayName }).uncheck();

      await resizeWithDialog(page, to);
      await expectDialogPlace(panel, to);
      await expectFocusInside(panel);
      await expect(panel.getByRole('checkbox', { name: kobo.displayName })).not.toBeChecked();
      await expect(panel.getByRole('checkbox', { name: readmoo.displayName })).toBeChecked();
      expect(api.receivedSearches).toEqual([]);

      await panel.getByRole('button', { name: '套用篩選' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect
        .poll(() => api.receivedSearches)
        .toEqual([{ keyword: '小王子', bookstoreIds: [readmoo.id] }]);
      await expect(filterSortButton(page)).toBeFocused();
    });

    test('排序方式仍開著，沒套用的選擇還在；關閉後捨棄', async ({ page, api }) => {
      await openRecord(page, api);
      await openSort(page);
      const panel = dialog(page, '排序方式');
      await panel.getByRole('radio', { name: '價格由低至高' }).check();

      await resizeWithDialog(page, to);
      await expectMenuPlace(panel, to);
      await expectFocusInside(panel);
      await expect(panel.getByRole('radio', { name: '價格由低至高' })).toBeChecked();

      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(filterSortButton(page)).toBeFocused();
      await openSort(page);
      await expect(panel.getByRole('radio', { name: '綜合排序' })).toBeChecked();
      await panel.getByRole('radio', { name: '價格由低至高' }).check();
      await panel.getByRole('button', { name: '套用排序' }).click();
      await expectApplied(page, '價格由低至高 | 已選 2 間');
    });

    test('篩選與排序和更多操作的選單仍開著', async ({ page, api }) => {
      await openRecord(page, api);
      await filterSortButton(page).click();
      const tools = dialog(page, '篩選與排序');
      await expect(tools).toBeVisible();
      await resizeWithDialog(page, to);
      await expectMenuPlace(tools, to);
      await expectFocusInside(tools);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(filterSortButton(page)).toBeFocused();

      await openMore(page);
      await resizeWithDialog(page, from);
      const more = dialog(page, '更多操作');
      await expectMenuPlace(more, from);
      await expectFocusInside(more);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(moreButton(page)).toBeFocused();
      // The page can be used again.
      await openMore(page);
    });

    for (const { name, open } of [
      { name: '分享搜尋結果', open: openShare },
      { name: '下載 App', open: openApp },
    ]) {
      test(`${name}一直開著，沒有消失再出現，也不搶走焦點`, async ({ page, api }) => {
        await openRecord(page, api);
        await open(page);
        // The code of the other layouts and of the menus takes a while.
        await page.route('**/assets/*.js', async (route) => {
          await new Promise((resolve) => setTimeout(resolve, 300));
          await route.fallback();
        });
        await resizeWithDialog(page, to);
        await expectDialogPlace(dialog(page, name), to);
        await expectFocusInside(dialog(page, name));
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(moreButton(page)).toBeFocused();
      });
    }

    for (const way of ['取消', 'Esc'] as const) {
      test(`搜尋欄仍在編輯，草稿與焦點都在，${way}還原`, async ({ page, api }) => {
        await openRecord(page, api);
        await keywordInput(page).click();
        // The press selected the keyword; the cursor goes after it.
        await page.keyboard.press('ArrowRight');
        await page.keyboard.type('哈利');
        await expect(keywordInput(page)).toHaveValue('小王子哈利');

        await page.setViewportSize(sizes[to].viewport);
        await expectLayout(page, to);
        await expect(keywordInput(page)).toHaveValue('小王子哈利');
        await expect(cancelButton(page)).toBeVisible();
        await expect(filterSortButton(page)).toBeHidden();
        await expect(keywordInput(page)).toBeFocused();
        await page.keyboard.type('波特');
        await expect(keywordInput(page)).toHaveValue('小王子哈利波特');

        if (way === '取消') await cancelButton(page).click();
        else await page.keyboard.press('Escape');
        await expect(cancelButton(page)).toBeHidden();
        await expect(keywordInput(page)).toHaveValue(to === 'phone' ? '' : '小王子');
        await expect(filterSortButton(page)).toBeVisible();
        expect(api.receivedSearches).toEqual([]);
      });
    }
  });
}

for (const [from, to] of [
  ['tablet', 'phone'],
  ['phone', 'tablet'],
] as const) {
  test(`切換書店：${sizes[from].label} → ${sizes[to].label}仍開著，可以選書店`, async ({
    page,
    api,
  }) => {
    await page.setViewportSize(sizes[from].viewport);
    await openRecord(page, api);
    await bookstoreSwitcher(page).click();
    const panel = dialog(page, '切換書店');
    await expect(panel).toBeVisible();
    await resizeWithDialog(page, to);
    await expectFocusInside(panel);
    await panel.getByRole('tab', { name: readmoo.displayName }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(bookTitles(page)).toHaveText(['測試書甲', '測試書乙']);
    expect(api.receivedSearches).toEqual([]);
  });
}

test('切換書店：側欄收合的寬版與較窄的版型之間也仍開著', async ({ page, api }) => {
  await page.setViewportSize(sizes.landscape.viewport);
  await openRecord(page, api);
  await sidebarButton(page).click();
  await bookstoreSwitcher(page).click();
  const panel = dialog(page, '切換書店');
  await expect(panel).toBeVisible();
  for (const size of ['tablet', 'landscape', 'phone', 'landscape'] as const) {
    await resizeWithDialog(page, size);
    await expectFocusInside(panel);
  }
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(bookstoreSwitcher(page)).toBeFocused();
});

for (const from of ['tablet', 'phone'] as const) {
  test(`切換書店：${sizes[from].label} → 有側欄的寬版，由側欄接手`, async ({ page, api }) => {
    await page.setViewportSize(sizes[from].viewport);
    await openRecord(page, api);
    await bookstoreSwitcher(page).click();
    await expect(dialog(page, '切換書店')).toBeVisible();

    await page.setViewportSize(sizes.landscape.viewport);
    await expect(page.getByRole('tab', { name: /^全部/ })).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.keyboard.press('ArrowDown');
    await expect(bookTitles(page)).toHaveCount(30);

    // The visitor is done with it, so it does not open again.
    await page.setViewportSize(sizes[from].viewport);
    await expect(bookstoreSwitcher(page)).toContainText(kobo.displayName);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
}

test.describe('上一頁與離開編輯', () => {
  for (const [size, { label, viewport }] of Object.entries(sizes)) {
    test(`${label}編輯中按上一頁：離開編輯，直接看到前一筆結果`, async ({ page, api }) => {
      await page.setViewportSize(viewport);
      await openRecord(page, api, '小王子');
      await searchFor(page, '哈利波特');
      const heading = page.getByRole('heading', { level: 1 });
      await expect(heading).toHaveText('「哈利波特」的搜尋結果');
      await expectResultsPage(page);
      await keywordInput(page).click();
      await page.keyboard.type('魔戒');
      await expect(cancelButton(page)).toBeVisible();

      await page.goBack();
      await expect(heading).toHaveText('「小王子」的搜尋結果');
      await expect(cancelButton(page)).toBeHidden();
      await expect(bookTitles(page).first()).toBeVisible();
      await expect(filterSortButton(page)).toBeVisible();
      await expect(keywordInput(page)).toHaveValue(size === 'phone' ? '' : '小王子');
      await expect(keywordInput(page)).toBeFocused();

      await page.goForward();
      await expect(heading).toHaveText('「哈利波特」的搜尋結果');
      await expect(cancelButton(page)).toBeHidden();
      await expect(keywordInput(page)).toHaveValue(size === 'phone' ? '' : '哈利波特');
    });
  }

  for (const way of ['取消', 'Esc'] as const) {
    const leave = async (page: Page) => {
      if (way === '取消') await cancelButton(page).click();
      else await page.keyboard.press('Escape');
      await expect(cancelButton(page)).toBeHidden();
    };

    test(`手機按${way}離開編輯，焦點回到搜尋欄，捲動後是放大鏡`, async ({ page, api }) => {
      await page.setViewportSize(sizes.phone.viewport);
      await openRecord(page, api);
      await keywordInput(page).click();
      await leave(page);
      await expect(keywordInput(page)).toBeFocused();

      await page.evaluate(() => window.scrollTo({ top: 1500, behavior: 'instant' }));
      await magnifier(page).click();
      await expect(keywordInput(page)).toBeFocused();
      await leave(page);
      await expect(magnifier(page)).toBeFocused();
    });
  }

  test('手機送出沒改的關鍵字，焦點回到放大鏡', async ({ page, api }) => {
    await page.setViewportSize(sizes.phone.viewport);
    await openRecord(page, api);
    await page.evaluate(() => window.scrollTo({ top: 1500, behavior: 'instant' }));
    await magnifier(page).click();
    await page.keyboard.press('Enter');
    await expect(cancelButton(page)).toBeHidden();
    await expect(magnifier(page)).toBeFocused();
    expect(api.receivedSearches).toEqual([]);
  });

  test.describe('觸控裝置', () => {
    test.use({ hasTouch: true, isMobile: true });

    test('手機離開編輯：焦點在搜尋欄的外框，輸入欄沒有焦點，系統鍵盤收起', async ({ page, api }) => {
      await page.setViewportSize(sizes.phone.viewport);
      await openRecord(page, api);
      await keywordInput(page).tap();
      await expect(keywordInput(page)).toBeFocused();
      await cancelButton(page).tap();
      await expect(cancelButton(page)).toBeHidden();
      await expect(page.getByRole('search')).toBeFocused();
      await expect(keywordInput(page)).not.toBeFocused();
      // A tap edits again.
      await keywordInput(page).tap();
      await expect(keywordInput(page)).toBeFocused();
      await expect(cancelButton(page)).toBeVisible();
    });

    test('選單開著時點搜尋欄，取消後選單不會再出現', async ({ page, api }) => {
      await page.setViewportSize(sizes.tablet.viewport);
      await openRecord(page, api);
      await openMore(page);
      await keywordInput(page).tap();
      await expect(cancelButton(page)).toBeVisible();
      await cancelButton(page).tap();
      await expect(moreButton(page)).toBeVisible();
      await expect(page.getByRole('dialog')).toHaveCount(0);
    });
  });
});
