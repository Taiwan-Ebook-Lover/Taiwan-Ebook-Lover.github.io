import { Page } from '@playwright/test';
import {
  bookTitles,
  expect,
  expectResultsPage,
  keywordInput,
  openedAddress,
  searchFor,
  test,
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
