import { Page } from '@playwright/test';
import { kobo, pubu } from './support/mockApi';
import {
  bookTitles,
  applyOrder,
  applyFilter,
  expect,
  expectResultsPage,
  keywordInput,
  openedAddress,
  searchFor,
  test,
  expectApplied,
  openFilter,
} from './support/test';

const openResults = async (page: Page) => {
  await page.goto('/');
  await searchFor(page, '小王子');
  await expectResultsPage(page);
  await expect(bookTitles(page)).toHaveCount(5);
};

test.describe('瀏覽器不支援系統分享', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'share', { value: undefined });
    });
    await openResults(page);
    await page.getByRole('button', { name: '分享' }).click();
    await expect(page.getByRole('dialog', { name: '分享' })).toBeVisible();
  });

  test('複製的連結，別人打開會看到同樣的搜尋', async ({ page, context, newVisitor }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByRole('button', { name: '複製連結' }).click();

    await expect(page.getByText('連結已複製！')).toBeVisible();
    const link = await page.evaluate(() => navigator.clipboard.readText());
    expect(link).toBe(page.url());

    const visitor = await newVisitor();
    await visitor.goto(link);
    await expectResultsPage(visitor);
    await expect(keywordInput(visitor)).toHaveValue('小王子');
    await expect(bookTitles(visitor)).toHaveCount(5);
  });

  test('複製的連結帶著書店與排序，別人打開時不重新搜尋', async ({
    page,
    api,
    context,
    newVisitor,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.keyboard.press('Escape');
    await openFilter(page);
    await page.getByRole('checkbox', { name: pubu.displayName }).uncheck();
    await applyFilter(page);
    await expect(bookTitles(page)).toHaveCount(4);
    await applyOrder(page, '價格由低至高');
    const titles = await bookTitles(page).allTextContents();
    expect(titles).toEqual(['測試書丙', '測試書甲', '測試書丁', '測試書乙']);

    await page.getByRole('button', { name: '分享' }).click();
    await page.getByRole('button', { name: '複製連結' }).click();
    await expect(page.getByText('連結已複製！')).toBeVisible();
    const link = await page.evaluate(() => navigator.clipboard.readText());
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

  test('提示 3 秒後消失，再次提示時重新計時', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.clock.install();
    const copy = page.getByRole('button', { name: '複製連結' });
    const message = page.getByText('連結已複製！');
    await copy.click();
    await expect(message).toBeVisible();
    await page.clock.fastForward(2000);
    await copy.click();
    await page.clock.fastForward(2000);
    await expect(message).toBeVisible();
    await page.clock.fastForward(1000);
    await expect(message).toBeHidden();
  });

  test('分享到各個社群網站', async ({ page }) => {
    const sites: Array<[RegExp, RegExp]> = [
      [/^facebook$/i, /(^|\.)facebook\.com$/],
      [/^line$/i, /(^|\.)line\.me$/],
      [/^linkedin$/i, /(^|\.)linkedin\.com$/],
      [/^reddit$/i, /(^|\.)reddit\.com$/],
      [/^telegram$/i, /^(telegram|t)\.me$/],
      [/^twitter$/i, /(^|\.)(twitter|x)\.com$/],
    ];

    for (const [name, hostname] of sites) {
      const address = await openedAddress(page, page.getByRole('button', { name }));
      expect(address.hostname).toMatch(hostname);
      expect([...address.searchParams.values()]).toContain(page.url());
    }
  });

  test('分享的文字帶有網站名稱', async ({ page }) => {
    // Facebook and LinkedIn accept only an address.
    for (const name of ['Line', 'Reddit', 'Telegram', 'Twitter']) {
      const address = await openedAddress(page, page.getByRole('button', { name }));
      expect([...address.searchParams.values()]).toContain('台灣電子書搜尋');
    }
  });

  test('複製失敗時提示', async ({ page }) => {
    await page.evaluate(() => {
      navigator.clipboard.writeText = () => Promise.reject(new Error('denied'));
    });
    await page.getByRole('button', { name: '複製連結' }).click();

    // Found by its role, because the open dialog must not hide it from screen readers.
    await expect(page.getByRole('status')).toHaveText('複製失敗。');
  });

  test('只用鍵盤操作，關閉後焦點回到分享按鈕', async ({ page }) => {
    const dialog = page.getByRole('dialog', { name: '分享' });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: '分享' })).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    const buttons = await dialog.getByRole('button').all();
    expect(buttons).toHaveLength(8);
    for (const button of buttons) {
      await expect(button).toBeFocused();
      await page.keyboard.press('Tab');
    }
    await expect(buttons[0]).toBeFocused();
  });

  test('視窗很矮時，可以捲到分享視窗的頭尾', async ({ page }) => {
    // As wide as the window that opened the dialog: a narrower one switches the layout.
    await page.setViewportSize({ width: 1280, height: 300 });

    for (const name of ['複製連結', '關閉']) {
      const button = page.getByRole('button', { name });
      await button.scrollIntoViewIfNeeded();
      await expect(button).toBeInViewport({ ratio: 1 });
    }
  });

  test('可以關閉分享視窗', async ({ page }) => {
    await page.getByRole('button', { name: /^(close|關閉)$/i }).click();

    await expect(page.getByRole('dialog', { name: '分享' })).toBeHidden();
  });
});

test('瀏覽器支援系統分享時，交給系統分享', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'share', {
      value: async (data: ShareData) => {
        document.documentElement.dataset.shared = JSON.stringify(data);
      },
    });
  });
  await openResults(page);
  await page.getByRole('button', { name: '分享' }).click();

  await expect(page.locator('html')).toHaveAttribute('data-shared', /./);
  const shared = JSON.parse((await page.locator('html').getAttribute('data-shared')) as string);
  expect(shared.url).toBe(page.url());
  expect(shared.text).toContain('台灣電子書搜尋');
  await expect(page.getByRole('dialog', { name: '分享' })).toBeHidden();
});

test('取消系統分享時，不開分享視窗也不報錯', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'share', {
      value: async () => {
        document.documentElement.dataset.shared = 'cancelled';
        throw new DOMException('Share canceled', 'AbortError');
      },
    });
  });
  await openResults(page);
  await page.getByRole('button', { name: '分享' }).click();

  await expect(page.locator('html')).toHaveAttribute('data-shared', 'cancelled');
  await expect(page.getByRole('dialog', { name: '分享' })).toBeHidden();
  expect(errors).toEqual([]);
});

test('搜尋進行中沒有分享按鈕，有結果才出現', async ({ page }) => {
  await openResults(page);
  const shareButton = page.getByRole('button', { name: '分享' });
  await expect(shareButton).toBeVisible();

  let answer = () => {};
  const isAnswered = new Promise<void>((resolve) => (answer = resolve));
  await page.route('**/v1/searches?*', async (route) => {
    await isAnswered;
    await route.fallback();
  });
  await searchFor(page, '哈利波特');
  await expect(page.getByText('正在查詢各書店的電子書與價格。')).toBeVisible();
  await expect(shareButton).toHaveCount(0);

  answer();
  await expect(shareButton).toBeVisible();
  expect(new URL(page.url()).pathname).toMatch(/^\/searches\/./);
});
