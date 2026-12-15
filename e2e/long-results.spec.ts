import type { Page } from '@playwright/test';
import { booksByStore, kobo, readmoo } from './support/mockApi';
import { bookTitles, expect, test } from './support/test';

const bookCount = 60;

test.use({ viewport: { width: 1280, height: 900 } });

test.beforeEach(async ({ page, api }) => {
  const { id, results } = api.addRecord('小王子', [readmoo.id, kobo.id]);
  const [book] = booksByStore[readmoo.id];
  results[0].books = Array.from({ length: bookCount }, (_, index) => ({
    ...book,
    title: `測試書 ${index}`,
    thumbnail: `https://covers.example.com/${index}.svg`,
  }));

  // Slow, so that the page is complete before the first cover arrives.
  await page.route('https://covers.example.com/**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="420"/>',
    });
  });
  await page.addInitScript(() => {
    new PerformanceObserver((list) => {
      document.documentElement.dataset.shifts = String(list.getEntries().length);
    }).observe({ type: 'layout-shift' });
  });
  await page.goto(`/searches/${id}`);
  await expect(bookTitles(page)).toHaveCount(bookCount + booksByStore[kobo.id].length);
});

const covers = (page: Page) => page.locator('img[src^="https://covers.example.com/"]');

const isLoaded = (image: HTMLImageElement) => image.naturalWidth > 0;

test('書封捲到附近才載入，載入時版面不位移', async ({ page }) => {
  await expect.poll(() => covers(page).first().evaluate(isLoaded)).toBe(true);
  expect(await covers(page).last().evaluate(isLoaded)).toBe(false);
  await expect(page.locator('html')).not.toHaveAttribute('data-shifts');

  await covers(page).last().scrollIntoViewIfNeeded();
  await expect.poll(() => covers(page).last().evaluate(isLoaded)).toBe(true);
});

for (const [reducedMotion, jumps] of [
  ['no-preference', false],
  ['reduce', true],
] as const) {
  test(`回到頁首（prefers-reduced-motion: ${reducedMotion}）`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await bookTitles(page).nth(20).scrollIntoViewIfNeeded();
    const isAtTopAtOnce = await page
      .getByRole('button', { name: '回到頁首' })
      .evaluate((button: HTMLElement) => {
        button.click();
        return window.scrollY === 0;
      });

    expect(isAtTopAtOnce).toBe(jumps);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });
}
