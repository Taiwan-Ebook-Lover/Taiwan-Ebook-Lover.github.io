import type { Page } from '@playwright/test';
import { bookstores, kobo, manyBookstores, pubu, readmoo } from './support/mockApi';
import {
  applyHomeFilter,
  clickOutsideDialog,
  applyHomeOrder,
  expect,
  expectHomePage,
  expectResultsPage,
  homeFilterButton,
  homeOrderButton,
  keywordInput,
  openedAddress,
  referred,
  searchFor,
  test,
} from './support/test';

// 查看支援書店 on the home page (#191, docs/redesign-spec.md 2.1 and 3.1).

const supportButton = (page: Page) => page.getByRole('button', { name: '查看支援書店' });
const supportDialog = (page: Page) => page.getByRole('dialog', { name: '支援書店' });

/** Ways to close the dialog. */
const closings = {
  完成: (page: Page) => supportDialog(page).getByRole('button', { name: '完成' }).click(),
  關閉: (page: Page) => supportDialog(page).getByRole('button', { name: '關閉' }).click(),
  Esc: (page: Page) => page.keyboard.press('Escape'),
  點彈窗外面: clickOutsideDialog,
};

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expectHomePage(page);
});

test('預設收合；打開後列出數量與每家書店的網站，不列服務狀態', async ({ page }) => {
  await expect(supportDialog(page)).toBeHidden();
  await supportButton(page).click();

  const dialog = supportDialog(page);
  await expect(dialog.getByText(`共 ${bookstores.length} 間書店，點選即可前往`)).toBeVisible();
  const links = dialog.getByRole('link');
  await expect(links).toHaveText(bookstores.map(({ displayName }) => displayName));
  for (const { displayName, website } of bookstores) {
    const link = dialog.getByRole('link', { name: displayName });
    await expect(link).toHaveAttribute('href', referred(website, 'supported_bookstores'));
    await expect(link).toHaveAttribute('target', '_blank');
  }
  // A bookstore out of service is in the directory too, without a status.
  await expect(dialog.getByText(/服務中|暫停服務/)).toHaveCount(0);
});

test('點書店，在新分頁開它的網站，彈窗留著', async ({ page }) => {
  await supportButton(page).click();
  const address = await openedAddress(page, supportDialog(page).getByRole('link', { name: kobo.displayName }));
  expect(address.href).toBe(referred(kobo.website, 'supported_bookstores'));
  await expect(supportDialog(page)).toBeVisible();
});

for (const [way, close] of Object.entries(closings)) {
  test(`用${way}關閉後，焦點回到按鈕，搜尋設定不變`, async ({ page, api }) => {
    await applyHomeFilter(page, [readmoo.displayName, pubu.displayName]);
    await applyHomeOrder(page, '價格由低至高');
    await keywordInput(page).fill('小王子');

    await supportButton(page).click();
    await expect(supportDialog(page).getByRole('button', { name: '關閉' })).toBeFocused();
    await close(page);
    await expect(supportDialog(page)).toBeHidden();
    await expect(supportButton(page)).toBeFocused();

    await expect(keywordInput(page)).toHaveValue('小王子');
    await expect(homeFilterButton(page)).toHaveText('已選 2 間');
    await expect(homeOrderButton(page)).toHaveText('價格由低至高');
    await searchFor(page, '小王子');
    await expectResultsPage(page);
    await expect(page).toHaveURL((url) => url.searchParams.get('order') === 'priceAsc');
    expect(api.receivedSearches).toEqual([
      { keyword: '小王子', bookstoreIds: [readmoo.id, pubu.id] },
    ]);
  });
}

test('只用鍵盤打開、走過每家書店、用 Enter 開網站，再用 Esc 關閉', async ({ page }) => {
  await supportButton(page).focus();
  await page.keyboard.press('Enter');
  const dialog = supportDialog(page);
  await expect(dialog.getByRole('button', { name: '關閉' })).toBeFocused();

  for (const { displayName } of bookstores) {
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('link', { name: displayName })).toBeFocused();
  }
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: '完成' })).toBeFocused();
  // The focus stays in the dialog.
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: '關閉' })).toBeFocused();

  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  const last = bookstores[bookstores.length - 1];
  await expect(dialog.getByRole('link', { name: last.displayName })).toBeFocused();
  const [opened] = await Promise.all([
    page.context().waitForEvent('page'),
    page.keyboard.press('Enter'),
  ]);
  await opened.waitForURL((url) => url.protocol.startsWith('http'));
  // The browser writes the host in lower case.
  expect(opened.url()).toBe(referred(new URL(last.website).href, 'supported_bookstores'));
  await opened.close();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(supportButton(page)).toBeFocused();
});

for (const viewport of [
  { width: 320, height: 568 },
  { width: 390, height: 664 },
]) {
  test(`手機上很多書店時，彈窗是窄版置中，捲得到最後一家，看得到關閉與完成（寬 ${viewport.width}）`, async ({
    page,
    api,
  }) => {
    api.bookstores = manyBookstores;
    await page.setViewportSize(viewport);
    await page.goto('/');
    await supportButton(page).click();

    const dialog = supportDialog(page);
    const links = dialog.getByRole('link');
    await expect(links).toHaveCount(manyBookstores.length);
    const box = await dialog.evaluate((element) => element.getBoundingClientRect().toJSON() as DOMRect);
    expect(box.width).toBe(viewport.width - 32);
    expect(Math.abs(box.x + box.width / 2 - viewport.width / 2)).toBeLessThan(1);
    const positions = await links.evaluateAll((all) =>
      all.map((link) => link.getBoundingClientRect().x),
    );
    expect(new Set(positions).size).toBe(1);

    const close = dialog.getByRole('button', { name: '關閉' });
    const done = dialog.getByRole('button', { name: '完成' });
    await expect(close).toBeInViewport({ ratio: 1 });
    await expect(done).toBeInViewport({ ratio: 1 });
    await links.first().hover();
    await page.mouse.wheel(0, 5000);
    await expect(links.last()).toBeInViewport({ ratio: 1 });
    await expect(close).toBeInViewport({ ratio: 1 });
    await expect(done).toBeInViewport({ ratio: 1 });
    await done.click();
    await expect(dialog).toBeHidden();
  });
}
