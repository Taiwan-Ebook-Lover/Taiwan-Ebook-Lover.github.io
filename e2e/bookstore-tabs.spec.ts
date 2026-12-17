import type { Page } from '@playwright/test';
import { failing, kobo, readmoo } from './support/mockApi';
import { bookTitles, expect, test } from './support/test';

// Too narrow for all bookstores. Without motion, every scroll is complete at once.
test.use({ viewport: { width: 390, height: 900 }, contextOptions: { reducedMotion: 'reduce' } });

test.beforeEach(async ({ page, api }) => {
  const { id } = api.addRecord('小王子');
  await page.goto(`/searches/${id}`);
  await expect(bookTitles(page)).toHaveCount(5);
});

const tabList = (page: Page) => page.getByRole('tablist', { name: '書店' });

const tab = (page: Page, name: string) => page.getByRole('tab', { name });

/** The buttons are only for the mouse, so they have no role to find them by. */
const scrollButtons = (page: Page) => page.locator('button[aria-hidden=true]');

const scrollLeft = (page: Page) => tabList(page).evaluate((list) => list.scrollLeft);

/** How far the middle of the tab is from the middle of the list, in pixels. */
const distanceFromMiddle = (page: Page, name: string) =>
  tab(page, name).evaluate((tab) => {
    const middle = (element: Element) => {
      const { left, width } = element.getBoundingClientRect();
      return left + width / 2;
    };
    const list = tab.closest('[role=tablist]');
    return list ? Math.abs(middle(tab) - middle(list)) : Infinity;
  });

test('捲動按鈕只出現在還有書店的那一邊', async ({ page }) => {
  await expect(scrollButtons(page)).toHaveCount(1);
  await scrollButtons(page).click();
  await expect(tab(page, failing.displayName)).toBeInViewport();
  await tabList(page).evaluate((list) => list.scrollTo({ left: list.scrollWidth }));
  await expect(scrollButtons(page)).toHaveCount(1);
  await scrollButtons(page).click();
  await expect.poll(() => scrollLeft(page)).toBe(0);
});

test('視窗變寬到放得下所有書店時，沒有捲動按鈕', async ({ page }) => {
  await expect(scrollButtons(page)).toHaveCount(1);
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(scrollButtons(page)).toHaveCount(0);
});

test('選的書店捲到中間，從書的書店名稱切換也一樣', async ({ page }) => {
  await tab(page, kobo.displayName).click();
  await expect.poll(() => distanceFromMiddle(page, kobo.displayName)).toBeLessThan(2);

  await tab(page, '全部').click();
  await expect.poll(() => scrollLeft(page)).toBe(0);
  await page.getByRole('tabpanel').getByText(kobo.displayName).first().click();
  await expect.poll(() => distanceFromMiddle(page, kobo.displayName)).toBeLessThan(2);
});

test('自己捲動書店列表後，畫面更新不會捲回選的書店', async ({ page }) => {
  await tab(page, readmoo.displayName).click();
  await tabList(page).evaluate((list) => list.scrollTo({ left: list.scrollWidth }));
  // The list reaches its end, so the page renders again without the right button.
  await expect(scrollButtons(page)).toHaveCount(1);
  const position = await scrollLeft(page);
  // Another render: the page forgets that the mouse was used last.
  await page.keyboard.press('Shift');
  await expect(tab(page, failing.displayName)).toBeInViewport();
  expect(await scrollLeft(page)).toBe(position);
});
