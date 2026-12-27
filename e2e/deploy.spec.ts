import type { Page } from '@playwright/test';
import {
  bookTitles,
  expect,
  expectResultsPage,
  filterSortButton,
  openMore,
  searchFor,
  test,
} from './support/test';

// A Deploy removes the files of the Release before it, while visitors still have pages of that
// Release open (docs/adr/0015-open-pages-survive-a-deploy.md).

const phone = { width: 390, height: 844 };
const tablet = { width: 834, height: 1194 };
const desktop = { width: 1280, height: 2000 };

const parts = [
  'ResultsLayout',
  'ResultsPage',
  'ResultsMessage',
  'ResultsTable',
  'TabletLayout',
  'WideLayout',
  'FilterSortMenu',
  'MoreMenu',
  'book-street',
];

/** Waits until the page has loaded all of its parts. */
const expectAllParts = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(
        (parts) => {
          const loaded = performance
            .getEntriesByType('resource')
            .filter((entry) => entry instanceof PerformanceResourceTiming && entry.responseEnd > 0)
            .map(({ name }) => name);
          return parts.filter((part) => !loaded.some((url) => url.includes(`/assets/${part}-`)));
        },
        parts,
      ),
    )
    .toEqual([]);

/** Removes the code of the site from the server. Returns what the page still asks for. */
const deploy = async (page: Page) => {
  const requested: string[] = [];
  await page.route(/\/assets\/[^/]+\.js$/, (route) => {
    requested.push(new URL(route.request().url()).pathname);
    return route.fulfill({ status: 404 });
  });
  return requested;
};

const expectEveryLayout = async (page: Page) => {
  await page.setViewportSize(desktop);
  await expect(page.getByLabel('書店側欄')).toHaveCount(1);
  await expect(bookTitles(page)).toHaveCount(5);
  await page.setViewportSize(tablet);
  await expect(page.getByLabel('書店側欄')).toHaveCount(0);
  await expect(bookTitles(page)).toHaveCount(5);
  await page.setViewportSize(phone);
  await expect(page.locator('.results-phone')).toHaveCount(1);
  await expect(filterSortButton(page)).toBeEnabled();
  await openMore(page);
};

test('首頁開著時 Deploy，仍可搜尋並使用每種版面，不重新載入', async ({ page }) => {
  let loads = 0;
  page.on('load', () => (loads += 1));
  await page.goto('/');
  await expectAllParts(page);
  const requested = await deploy(page);

  await searchFor(page, '小王子');
  await expectResultsPage(page);
  await expectEveryLayout(page);
  expect(requested).toEqual([]);
  expect(loads).toBe(1);
});

test('手機的結果頁開著時 Deploy，仍可換成其他版面，不重新載入', async ({ page, api }) => {
  const { id } = api.addRecord('小王子');
  let loads = 0;
  page.on('load', () => (loads += 1));
  await page.setViewportSize(phone);
  await page.goto(`/searches/${id}`);
  await expect(bookTitles(page)).toHaveCount(5);
  await expectAllParts(page);
  const requested = await deploy(page);

  await expectEveryLayout(page);
  expect(requested).toEqual([]);
  expect(loads).toBe(1);
});
