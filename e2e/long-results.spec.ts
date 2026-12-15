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
  // The shifts of anything in the results count. A cover that moves the cards is not a source
  // of the shift itself, because it has no size before it loads.
  await page.addInitScript(() => {
    type LayoutShift = PerformanceEntry & { sources: Array<{ node: Node | null }> };
    new PerformanceObserver((list) => {
      const isInResults = (list.getEntries() as LayoutShift[])
        .flatMap(({ sources }) => sources)
        .some(({ node }) =>
          (node instanceof Element ? node : node?.parentElement)?.closest('[role=tabpanel]'),
        );
      if (isInResults) document.documentElement.dataset.resultsShifted = '';
    }).observe({ type: 'layout-shift' });
  });
  await page.goto(`/searches/${id}`);
  await expect(bookTitles(page)).toHaveCount(bookCount + booksByStore[kobo.id].length);
});

const covers = (page: Page) => page.locator('img[src^="https://covers.example.com/"]');

const isLoaded = (image: HTMLImageElement) => image.naturalWidth > 0;

test('書封捲到附近才載入，載入時版面不位移', async ({ page }) => {
  for (const cover of (await covers(page).all()).slice(0, 4)) {
    await expect.poll(() => cover.evaluate(isLoaded)).toBe(true);
  }
  expect(await covers(page).last().evaluate(isLoaded)).toBe(false);
  // A shift is reported only after the frame that paints it.
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 100)));
      }),
  );
  expect(await page.locator('html').getAttribute('data-results-shifted')).toBeNull();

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
