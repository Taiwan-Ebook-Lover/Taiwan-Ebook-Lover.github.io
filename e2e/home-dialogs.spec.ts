import type { Page } from '@playwright/test';
import { bookstores, failing, kobo, offline, pubu, readmoo } from './support/mockApi';
import {
  applyHomeFilter,
  clickOutsideDialog,
  applyHomeOrder,
  bookTitles,
  expect,
  expectBookstoreTabs,
  expectHomePage,
  expectResultsPage,
  homeFilterButton,
  homeOrderButton,
  searchFor,
  test,
} from './support/test';

// The dialogs of 篩選書店 and 排序方式 on the home page (#190, docs/redesign-spec.md 4.3).

const online = [readmoo, kobo, pubu, failing];

const filterDialog = (page: Page) => page.getByRole('dialog', { name: '篩選書店' });
const sortDialog = (page: Page) => page.getByRole('dialog', { name: '排序方式' });
const checkbox = (page: Page, name: string) => filterDialog(page).getByRole('checkbox', { name });

/** Ways to close a dialog without applying it. */
const dismissals = {
  取消或關閉: async (page: Page) => {
    const dialog = page.getByRole('dialog');
    const cancel = dialog.getByRole('button', { name: '取消', exact: true });
    await ((await cancel.count()) ? cancel : dialog.getByRole('button', { name: '關閉' })).click();
  },
  Esc: (page: Page) => page.keyboard.press('Escape'),
  點彈窗外面: clickOutsideDialog,
};

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expectHomePage(page);
});

test('驗收路徑 A：選三家、價格由低至高，送出後兩項都帶進結果頁', async ({ page, api }) => {
  await applyHomeFilter(page, [readmoo.displayName, kobo.displayName, pubu.displayName]);
  await applyHomeOrder(page, '價格由低至高');
  await expect(homeFilterButton(page)).toHaveText('已選 3 間');
  await expect(homeOrderButton(page)).toHaveText('價格由低至高');
  await searchFor(page, '小王子');

  await expectResultsPage(page);
  await expect(page).toHaveURL((url) => url.searchParams.get('order') === 'priceAsc');
  await expectBookstoreTabs(page, [
    '全部',
    readmoo.displayName,
    kobo.displayName,
    pubu.displayName,
  ]);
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
});

test('按鈕顯示已套用的設定，螢幕閱讀器先讀出它設定什麼', async ({ page }) => {
  await expect(homeFilterButton(page)).toHaveAccessibleName('篩選書店');
  await expect(homeOrderButton(page)).toHaveAccessibleName('排序方式：綜合排序');

  await applyHomeFilter(page, [kobo.displayName]);
  await applyHomeOrder(page, '價格由高至低');
  await expect(homeFilterButton(page)).toHaveAccessibleName('篩選書店：已選 1 間');
  await expect(homeOrderButton(page)).toHaveAccessibleName('排序方式：價格由高至低');

  // Every bookstore is the same as no filter.
  await applyHomeFilter(page, 'all');
  await expect(homeFilterButton(page)).toHaveAccessibleName('篩選書店');
});

for (const [way, dismiss] of Object.entries(dismissals)) {
  test(`${way}只丟掉這次的草稿，已套用的設定不變`, async ({ page, api }) => {
    await applyHomeFilter(page, [readmoo.displayName, kobo.displayName]);
    await applyHomeOrder(page, '價格由高至低');

    await homeFilterButton(page).click();
    await checkbox(page, pubu.displayName).check();
    await checkbox(page, readmoo.displayName).uncheck();
    await dismiss(page);
    await expect(filterDialog(page)).toBeHidden();
    await expect(homeFilterButton(page)).toBeFocused();

    await homeOrderButton(page).click();
    await sortDialog(page).getByRole('radio', { name: '綜合排序' }).check();
    await dismiss(page);
    await expect(sortDialog(page)).toBeHidden();
    await expect(homeOrderButton(page)).toBeFocused();
    await expect(homeOrderButton(page)).toHaveText('價格由高至低');

    // The next time, the dialogs start from what is applied.
    await homeFilterButton(page).click();
    await expect(filterDialog(page).getByText('已選 2 間書店，共 5 間')).toBeVisible();
    await expect(checkbox(page, readmoo.displayName)).toBeChecked();
    await expect(checkbox(page, pubu.displayName)).not.toBeChecked();
    await page.keyboard.press('Escape');
    await expect(filterDialog(page)).toBeHidden();
    await homeOrderButton(page).click();
    await expect(sortDialog(page).getByRole('radio', { name: '價格由高至低' })).toBeFocused();
    await expect(sortDialog(page).getByRole('radio', { name: '價格由高至低' })).toBeChecked();
    await page.keyboard.press('Escape');
    await expect(sortDialog(page)).toBeHidden();

    await searchFor(page, '小王子');
    await expectResultsPage(page);
    await expect(page).toHaveURL((url) => url.searchParams.get('order') === 'priceDesc');
    expect(api.receivedSearches).toEqual([
      { keyword: '小王子', bookstoreIds: [readmoo.id, kobo.id] },
    ]);
  });
}

test('排序選列只改草稿，按「套用排序」才提交；套用一項時保留另一項', async ({ page }) => {
  await applyHomeFilter(page, [kobo.displayName]);

  await homeOrderButton(page).click();
  await sortDialog(page).getByRole('radio', { name: '價格由低至高' }).check();
  await expect(sortDialog(page)).toBeVisible();
  // The page behind the open dialog is hidden from screen readers.
  await expect(page.locator('button[aria-label^="排序方式："]')).toHaveAttribute(
    'aria-label',
    '排序方式：綜合排序',
  );
  await sortDialog(page).getByRole('button', { name: '套用排序' }).click();
  await expect(homeOrderButton(page)).toHaveText('價格由低至高');
  await expect(homeFilterButton(page)).toHaveText('已選 1 間');

  await applyHomeFilter(page, [kobo.displayName, pubu.displayName]);
  await expect(homeOrderButton(page)).toHaveText('價格由低至高');
});

test('暫停服務的書店顯示但不能勾，內容區頂端有提示', async ({ page }) => {
  await homeFilterButton(page).click();
  const dialog = filterDialog(page);
  const notice = dialog.getByText('無法勾選的書店目前暫停服務。');

  await expect(notice).toBeVisible();
  await expect(dialog.getByRole('checkbox')).toHaveText(
    bookstores.map(({ displayName }) => displayName),
  );
  const unavailable = checkbox(page, offline.displayName);
  await expect(unavailable).toBeDisabled();
  await expect(unavailable).not.toBeChecked();
  await expect(unavailable).toHaveAccessibleDescription('無法勾選的書店目前暫停服務。');
  await expect(dialog.getByText(`已選 4 間書店，共 ${bookstores.length} 間`)).toBeVisible();
});

test('全部書店都在服務時，提示仍在，和原型一樣', async ({ page, api }) => {
  api.bookstores = online;
  await page.reload();
  await homeFilterButton(page).click();

  await expect(checkbox(page, readmoo.displayName)).toBeEnabled();
  await expect(filterDialog(page).getByText('無法勾選的書店目前暫停服務。')).toBeVisible();
});

test('「取消全選」清空草稿，「全選」只選服務中的書店', async ({ page }) => {
  await homeFilterButton(page).click();
  const dialog = filterDialog(page);

  // The prototype says 重設; the button clears every check, so it says so (#210).
  await expect(dialog.getByRole('button', { name: '重設' })).toHaveCount(0);
  await dialog.getByRole('button', { name: '取消全選' }).click();
  await expect(dialog.getByText(`已選 0 間書店，共 ${bookstores.length} 間`)).toBeVisible();
  for (const { displayName } of online) await expect(checkbox(page, displayName)).not.toBeChecked();

  await dialog.getByRole('button', { name: '全選', exact: true }).click();
  await expect(dialog.getByText(`已選 4 間書店，共 ${bookstores.length} 間`)).toBeVisible();
  for (const { displayName } of online) await expect(checkbox(page, displayName)).toBeChecked();
  await expect(checkbox(page, offline.displayName)).not.toBeChecked();
});

test('一家都沒選時不能套用：提示並留在彈窗，已套用的設定不變', async ({ page, api }) => {
  await applyHomeFilter(page, [kobo.displayName]);
  await homeFilterButton(page).click();
  const dialog = filterDialog(page);
  await dialog.getByRole('button', { name: '取消全選' }).click();
  await dialog.getByRole('button', { name: '套用篩選' }).click();

  await expect(dialog.getByRole('alert')).toHaveText('請選擇至少一家書店。');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: '套用篩選' })).toBeInViewport({ ratio: 1 });

  // The message goes away with the next change.
  await checkbox(page, pubu.displayName).check();
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await page.keyboard.press('Escape');

  await expect(homeFilterButton(page)).toHaveText('已選 1 間');
  await searchFor(page, '小王子');
  await expectResultsPage(page);
  expect(api.receivedSearches).toEqual([{ keyword: '小王子', bookstoreIds: [kobo.id] }]);
});

test('打開彈窗時焦點在第一個選項：篩選是第一家可勾的書店，排序是已選的排序', async ({
  page,
  api,
}) => {
  api.bookstores = [offline, ...online];
  await page.reload();
  await homeFilterButton(page).click();
  await expect(checkbox(page, readmoo.displayName)).toBeFocused();
  await page.keyboard.press('Escape');

  await applyHomeOrder(page, '價格由高至低');
  await homeOrderButton(page).click();
  await expect(sortDialog(page).getByRole('radio', { name: '價格由高至低' })).toBeFocused();
});
