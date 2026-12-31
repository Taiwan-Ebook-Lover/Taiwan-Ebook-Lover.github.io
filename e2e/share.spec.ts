import type { Page } from '@playwright/test';
import { failing, kobo, type MockApi, pubu, readmoo } from './support/mockApi';
import {
  applyFilter,
  applyOrder,
  bookTitles,
  clickOutsideDialog,
  expect,
  expectApplied,
  expectResultsPage,
  holdSearches,
  keywordInput,
  moreButton,
  openedAddress,
  openFilter,
  openMore,
  openShare,
  searchFor,
  test,
} from './support/test';

// 分享搜尋結果 (#197, docs/redesign-spec.md 2.3 and 4.3).

const sizes = [
  { label: '桌面', viewport: { width: 1440, height: 900 } },
  { label: '平板橫向', viewport: { width: 1194, height: 834 } },
  { label: '平板直向', viewport: { width: 834, height: 1194 } },
  { label: '手機', viewport: { width: 390, height: 844 } },
];

const openRecord = async (page: Page, api: MockApi, ids: string[] = []) => {
  const { id } = api.addRecord('小王子', ids);
  await page.goto(`/searches/${id}`);
  await expectResultsPage(page);
  return id;
};

const copyButton = (page: Page) => page.getByRole('button', { name: '複製連結' });
const denied = '複製失敗，請手動複製上方連結';

/** The icon of 複製連結: a link, or a check once the link is copied. */
const copyIcon = (page: Page) => copyButton(page).locator('path').getAttribute('d');

/** Decides what the clipboard answers. A `held` one waits for the event `answer-copy`. */
const setClipboard = (page: Page, answer: 'accepts' | 'refuses' | 'held') =>
  page.evaluate((answer) => {
    navigator.clipboard.writeText = (text) => {
      document.documentElement.dataset.copied = text;
      const { count = '0' } = document.documentElement.dataset;
      document.documentElement.dataset.count = `${Number(count) + 1}`;
      if (answer === 'accepts') return Promise.resolve();
      if (answer === 'refuses') return Promise.reject(new DOMException('no', 'NotAllowedError'));
      return new Promise((resolve) => addEventListener('answer-copy', () => resolve(), { once: true }));
    };
  }, answer);

for (const { label, viewport } of sizes) {
  test.describe(label, () => {
    test.use({ viewport });

    test('路徑 G：複製成功只把圖示變成勾，讀屏聽得到；被拒時保留連結與按鈕，可再試', async ({
      page,
      api,
    }) => {
      const id = await openRecord(page, api);
      // ⋯ is the only way to share.
      await expect(page.getByRole('button', { name: /分享/ })).toHaveCount(0);
      const dialog = await openShare(page);
      await expect(dialog).toContainText('小王子 · 5 筆結果');
      const link = dialog.getByRole('textbox', { name: '分享連結' });
      await expect(link).toHaveText(page.url());
      expect(page.url()).toContain(`/searches/${id}`);
      const linkIcon = await copyIcon(page);

      await setClipboard(page, 'refuses');
      await copyButton(page).click();
      await expect(dialog.getByRole('alert')).toHaveText(denied);
      await expect(link).toBeVisible();
      await expect(copyButton(page)).toBeInViewport({ ratio: 1 });
      expect(await copyIcon(page)).toBe(linkIcon);

      await setClipboard(page, 'accepts');
      const box = await copyButton(page).boundingBox();
      await copyButton(page).click();
      await expect(dialog.getByRole('status')).toHaveText('連結已複製');
      await expect(page.getByText(denied)).toHaveCount(0);
      expect(await copyIcon(page)).not.toBe(linkIcon);
      // No words that a sighted visitor sees, and the button keeps its name and size.
      expect((await dialog.getByRole('status').boundingBox())?.width).toBeLessThanOrEqual(1);
      expect((await copyButton(page).boundingBox())?.width).toBe(box?.width);
      await expect(page.locator('html')).toHaveAttribute('data-copied', page.url());

      // Leaving 分享 starts it over.
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await openShare(page);
      expect(await copyIcon(page)).toBe(linkIcon);
      await expect(dialog.getByRole('status')).toBeEmpty();
    });

    test('Esc、關閉鈕與點外面都關閉，焦點回到 ⋯', async ({ page, api }) => {
      await openRecord(page, api);
      for (const close of [
        () => page.keyboard.press('Escape'),
        () => page.getByRole('button', { name: '關閉' }).click(),
        () => clickOutsideDialog(page),
      ]) {
        const dialog = await openShare(page);
        await expect(dialog.getByRole('button', { name: 'Facebook' })).toBeFocused();
        await close();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(moreButton(page)).toBeFocused();
      }
    });
  });
}

test('複製還沒有結果時再按不重複複製，也還沒有回饋', async ({ page, api }) => {
  await openRecord(page, api);
  const dialog = await openShare(page);
  const linkIcon = await copyIcon(page);
  await setClipboard(page, 'held');
  await copyButton(page).click();
  await copyButton(page).click();
  await expect(page.locator('html')).toHaveAttribute('data-count', '1');
  expect(await copyIcon(page)).toBe(linkIcon);
  await expect(dialog.getByRole('status')).toBeEmpty();

  await page.evaluate(() => dispatchEvent(new Event('answer-copy')));
  await expect(dialog.getByRole('status')).toHaveText('連結已複製');
});

test('用鍵盤走到連結時整段選取，可以手動複製', async ({ page, api }) => {
  await openRecord(page, api);
  await openShare(page);
  await setClipboard(page, 'refuses');
  await copyButton(page).click();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('textbox', { name: '分享連結' })).toBeFocused();
  expect(await page.evaluate(() => getSelection()?.toString())).toBe(page.url());
});

test('分享到六個社群網站，帶著連結；能帶文字的也有網站名稱', async ({ page, api }) => {
  await openRecord(page, api);
  const dialog = await openShare(page);
  // Facebook and LinkedIn accept only an address.
  const sites: Array<[name: string, hostname: RegExp, hasText: boolean]> = [
    ['Facebook', /(^|\.)facebook\.com$/, false],
    ['LINE', /(^|\.)line\.me$/, true],
    ['LinkedIn', /(^|\.)linkedin\.com$/, false],
    ['Reddit', /(^|\.)reddit\.com$/, true],
    ['Telegram', /^(telegram|t)\.me$/, true],
    ['X', /(^|\.)(twitter|x)\.com$/, true],
  ];
  for (const [name, hostname, hasText] of sites) {
    const button = dialog.getByRole('button', { name, exact: true });
    const address = await openedAddress(page, button);
    expect(address.hostname).toMatch(hostname);
    const values = [...address.searchParams.values()];
    expect(values).toContain(page.url());
    if (hasText) expect(values).toContain('台灣電子書搜尋');
  }
});

test('瀏覽器有系統分享時，也開啟同一個分享彈窗', async ({ page, api }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'share', {
      value: () => {
        document.documentElement.dataset.shared = 'system';
        return Promise.resolve();
      },
    });
  });
  await openRecord(page, api);
  await expect((await openShare(page)).getByRole('button', { name: 'Telegram' })).toBeVisible();
  await expect(page.locator('html')).not.toHaveAttribute('data-shared');
});

test('複製的連結帶著書店與排序，別人打開時不重新搜尋', async ({
  page,
  api,
  context,
  newVisitor,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await searchFor(page, '小王子');
  await expectResultsPage(page);
  await openFilter(page);
  await page.getByRole('checkbox', { name: pubu.displayName }).uncheck();
  await applyFilter(page);
  await expect(bookTitles(page)).toHaveCount(4);
  await applyOrder(page, '價格由低至高');
  const titles = ['測試書丙', '測試書甲', '測試書丁', '測試書乙'];
  await expect(bookTitles(page)).toHaveText(titles);

  const dialog = await openShare(page);
  await copyButton(page).click();
  await expect(dialog.getByRole('status')).toHaveText('連結已複製');
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toBe(page.url());
  expect(new URL(link).search).toBe('?order=priceAsc');
  const searchCount = api.receivedSearches.length;

  const visitor = await newVisitor();
  await visitor.goto(link);
  await expect(bookTitles(visitor)).toHaveText(titles);
  await expect(keywordInput(visitor)).toHaveValue('小王子');
  await expectApplied(visitor, '價格由低至高 | 已選 3 間');
  await openFilter(visitor);
  await expect(visitor.getByRole('checkbox', { name: kobo.displayName })).toBeChecked();
  await expect(visitor.getByRole('checkbox', { name: pubu.displayName })).not.toBeChecked();
  expect(api.receivedSearches).toHaveLength(searchCount);
});

test('分享的連結只有紀錄與排序，不帶網址裡其他的參數', async ({ page, api }) => {
  const { id } = api.addRecord('小王子');
  const link = page.getByRole('textbox', { name: '分享連結' });

  await page.goto(`/searches/${id}?order=priceAsc&fbclid=X&bookstores=kobo#top`);
  await expectResultsPage(page);
  await openShare(page);
  const { origin } = new URL(page.url());
  await expect(link).toHaveText(`${origin}/searches/${id}?order=priceAsc`);
  await setClipboard(page, 'accepts');
  await copyButton(page).click();
  await expect(page.locator('html')).toHaveAttribute(
    'data-copied',
    `${origin}/searches/${id}?order=priceAsc`,
  );

  // An order that is not one is not part of the search either.
  await page.goto(`/searches/${id}?order=newest&utm_source=X`);
  await expectResultsPage(page);
  await openShare(page);
  await expect(link).toHaveText(`${origin}/searches/${id}`);
});

test('重試之後分享的仍是原本那筆紀錄', async ({ page, api }) => {
  const id = await openRecord(page, api, [readmoo.id, failing.id]);
  const before = page.url();
  api.answers[failing.id] = [];
  await page.getByRole('button', { name: '重試' }).click();
  await expect.poll(() => api.receivedSearches).toHaveLength(1);
  await expect(page.getByRole('button', { name: '重試' })).toHaveCount(0);

  const dialog = await openShare(page);
  await expect(dialog.getByRole('textbox', { name: '分享連結' })).toHaveText(before);
  expect(before).toContain(`/searches/${id}`);
});

test('視窗很矮時，標題與複製鍵留在視窗內，內容可以捲動', async ({ page, api }) => {
  await openRecord(page, api);
  // As wide as the window that opened the dialog: a narrower one switches the layout.
  await page.setViewportSize({ width: 1280, height: 300 });
  await openShare(page);
  await expect(copyButton(page)).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: '關閉' })).toBeInViewport({ ratio: 1 });
  const link = page.getByRole('textbox', { name: '分享連結' });
  await link.scrollIntoViewIfNeeded();
  await expect(link).toBeInViewport({ ratio: 1 });
});

test.describe('沒有搜尋紀錄時選單不列出分享', () => {
  const expectNoShare = async (page: Page) => {
    const menu = await openMore(page);
    await expect(menu.getByRole('button', { name: '下載 App' })).toBeVisible();
    await expect(menu.getByRole('button', { name: '分享搜尋結果' })).toHaveCount(0);
    return menu;
  };

  test('搜尋進行中沒有，有結果後出現在同一個選單', async ({ page }) => {
    const searches = await holdSearches(page);
    await page.goto('/searches?q=小王子');
    const menu = await expectNoShare(page);
    await searches.release();
    await expect(menu.getByRole('button', { name: '分享搜尋結果' })).toBeVisible();
  });

  test('搜尋失敗', async ({ page, api }) => {
    api.isSearchDown = true;
    await page.goto('/searches?q=小王子');
    await expect(page.getByRole('button', { name: '重試' })).toBeVisible({ timeout: 15_000 });
    await expectNoShare(page);
  });

  test('紀錄不存在', async ({ page }) => {
    await page.goto('/searches/missing');
    await expect(page.getByText('分享連結可能已失效，請重新搜尋。')).toBeVisible();
    await expectNoShare(page);
  });
});
