import type { Locator, Page } from '@playwright/test';
import { failing, kobo, manyBookstores, pubu, readmoo } from './support/mockApi';
import { disableSystemShare, layouts } from './support/pageStates';
import {
  bookstoreSwitcher,
  bookTitles,
  confirmButton,
  expect,
  expectHomePage,
  expectResultsPage,
  homeFilterButton,
  homeOrderButton,
  keywordInput,
  test,
} from './support/test';

// These tests use the site like someone without a mouse. So they never click, and they never
// put the focus on an element with a script.

/** Presses a key until the element has the focus, like someone who looks for it. */
const moveTo = async (page: Page, target: Locator, key = 'Tab') => {
  await expect(target).toBeVisible();
  for (let presses = 0; presses < 40; presses++) {
    await page.keyboard.press(key);
    if (await target.evaluate((element) => element === document.activeElement)) return;
  }
  throw new Error(`The ${key} key does not get to ${target}.`);
};

const orderSelect = (page: Page) => page.getByRole('combobox', { name: '結果排序' });
const option = (page: Page, name: string) => page.getByRole('option', { name });
const checkbox = (page: Page, name: string) => page.getByRole('checkbox', { name });

/** Chooses the next order in the menu. The focus must be on the select. */
const chooseOrder = async (page: Page, from: string, to: string) => {
  await page.keyboard.press('Enter');
  await expect(option(page, from)).toBeFocused();
  // An open menu keeps the focus, although the page behind it stays focusable.
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(option(page, from)).toBeFocused();

  await page.keyboard.press('ArrowDown');
  await expect(option(page, to)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(orderSelect(page)).toHaveText(to);
  await expect(orderSelect(page)).toBeFocused();
};

/**
 * Opens a dialog with the button that has the focus, and checks that the focus goes to the first
 * element a visitor expects to use there.
 */
const openDialog = async (
  page: Page,
  name: string,
  firstFocus: (dialog: Locator) => Locator,
  key: 'Enter' | 'Space' = 'Enter',
) => {
  await page.keyboard.press(key);
  const dialog = page.getByRole('dialog', { name });
  await expect(dialog).toBeVisible();
  await expect(firstFocus(dialog)).toBeFocused();
  return dialog;
};

/**
 * Moves through a dialog in both directions. The focus gets to everything in it, never leaves it,
 * and stays in sight.
 */
const expectFocusStaysIn = async (page: Page, dialog: Locator) => {
  const count = await dialog
    .locator('a, button:not(:disabled, [tabindex="-1"]), input:not(:disabled)')
    .count();
  for (const key of ['Tab', 'Shift+Tab']) {
    const visited = await page.evaluateHandle(() => new Set<Element | null>());
    for (let presses = 0; presses <= count; presses++) {
      await page.keyboard.press(key);
      // A position between two pixels counts as slightly less than all of it.
      await expect(dialog.locator(':focus')).toBeInViewport({ ratio: 0.95 });
      await visited.evaluate((visited) => visited.add(document.activeElement));
    }
    expect(await visited.evaluate((visited) => visited.size)).toBe(count);
  }
};

const selectAll = (dialog: Locator) => dialog.getByRole('checkbox', { name: '全選' });

/**
 * Closes a dialog with the Esc key, then with its button. The focus must be on `trigger` before,
 * and it has to come back there.
 */
const openAndCloseTwice = async (
  page: Page,
  trigger: Locator,
  name: string,
  firstFocus: (dialog: Locator) => Locator,
) => {
  for (const way of ['Esc', '關閉']) {
    const dialog = await openDialog(page, name, firstFocus, way === 'Esc' ? 'Enter' : 'Space');
    await expectFocusStaysIn(page, dialog);
    if (way === 'Esc') {
      await page.keyboard.press('Escape');
    } else {
      await moveTo(page, dialog.getByRole('button', { name: '關閉' }));
      await page.keyboard.press('Enter');
    }
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  }
};

const searchFromHome = async (page: Page) => {
  await page.goto('/');
  await expectHomePage(page);
  await moveTo(page, keywordInput(page));
  await page.keyboard.type('小王子');

  await moveTo(page, homeFilterButton(page));
  const filter = await openDialog(page, '篩選書店', (dialog) =>
    dialog.getByRole('checkbox', { name: readmoo.displayName }),
  );
  await page.keyboard.press('Space');
  await expect(checkbox(page, readmoo.displayName)).not.toBeChecked();
  await expectFocusStaysIn(page, filter);
  await moveTo(page, filter.getByRole('button', { name: '套用篩選' }));
  await page.keyboard.press('Enter');
  await expect(filter).toBeHidden();
  await expect(homeFilterButton(page)).toBeFocused();
  await expect(homeFilterButton(page)).toHaveAccessibleName('篩選書店：已選 3 間');

  // The selected order gets the focus, and the arrow keys choose another one.
  await moveTo(page, homeOrderButton(page));
  const sort = await openDialog(page, '排序方式', (dialog) =>
    dialog.getByRole('radio', { name: '綜合排序' }),
  );
  // Radix checks the radio that the focus moves to while the arrow key is still down, like a
  // person holds it for a moment. An instant press would end before the focus moves.
  await page.keyboard.down('ArrowDown');
  await expect(sort.getByRole('radio', { name: '價格由低至高' })).toBeFocused();
  await page.keyboard.up('ArrowDown');
  await expect(sort.getByRole('radio', { name: '價格由低至高' })).toBeChecked();
  await moveTo(page, sort.getByRole('button', { name: '套用排序' }));
  await page.keyboard.press('Enter');
  await expect(sort).toBeHidden();
  await expect(homeOrderButton(page)).toBeFocused();
  await expect(homeOrderButton(page)).toHaveAccessibleName('排序方式：價格由低至高');

  await moveTo(page, page.getByRole('button', { name: '搜尋', exact: true }), 'Shift+Tab');
  await page.keyboard.press('Space');
  await expectResultsPage(page);
  await expect(bookTitles(page)).toHaveText(['測試書丙', '測試書戊', '測試書丁']);
};

/** Looks at one bookstore in the sidebar of the wide layout, where the arrows go up and down. */
const switchBookstoreInSidebar = async (page: Page) => {
  const tab = (name: string) => page.getByRole('tab', { name });
  await moveTo(page, tab('全部'));
  await page.keyboard.press('ArrowDown');
  await expect(tab(readmoo.displayName)).toBeFocused();
  await expect(bookTitles(page)).toHaveText(['測試書乙', '測試書甲']);
  await page.keyboard.press('ArrowUp');
  await expect(tab('全部')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(tab(failing.displayName)).toBeFocused();
  await expect(page.getByText('無法取得這間書店的資料，請稍後重試。')).toBeVisible();
  await page.keyboard.press('Home');
  await expect(tab('全部')).toBeFocused();
  await page.keyboard.press('End');
  await expect(tab(failing.displayName)).toBeFocused();
  await page.keyboard.press('Home');

  // The first book is the next stop after the toolbar.
  await moveTo(page, page.getByRole('link', { name: '測試書乙' }));
  await expect(tab('全部')).toHaveAttribute('aria-selected', 'true');
};

test.describe('桌面寬度', () => {
  test.use({ viewport: layouts.desktop.viewport });

  test('只用鍵盤，從首頁搜尋到改篩選、排序與書店分頁', async ({ page, api }) => {
    await searchFromHome(page);

    await moveTo(page, page.getByRole('button', { name: '篩選書店' }));
    await openDialog(page, '篩選書店', selectAll, 'Space');
    await moveTo(page, checkbox(page, readmoo.displayName));
    await page.keyboard.press('Space');
    await moveTo(page, confirmButton(page));
    await page.keyboard.press('Enter');
    await expect(bookTitles(page)).toHaveCount(5);
    await expect(page.getByRole('button', { name: '篩選書店' })).toBeFocused();

    await moveTo(page, orderSelect(page));
    await chooseOrder(page, '價格由低至高', '價格由高至低');
    await expect(bookTitles(page).first()).toHaveText('測試書乙');

    await switchBookstoreInSidebar(page);
    expect(api.receivedSearches).toEqual([
      { keyword: '小王子', bookstoreIds: [kobo.id, pubu.id, failing.id] },
      { keyword: '小王子', bookstoreIds: [] },
    ]);
  });
});

/**
 * Opens 切換書店 of a tablet or a phone, looks at a bookstore with the keyboard, and comes back to
 * the name of the bookstore. An arrow key only moves in the list; Enter chooses and closes it.
 */
const switchBookstoreInSwitcher = async (
  page: Page,
  first: string,
  next: string,
  nextTitles: string[],
) => {
  const tab = (name: string) => page.getByRole('tab', { name });
  const switcher = bookstoreSwitcher(page);
  await moveTo(page, switcher);
  const dialog = await openDialog(page, '切換書店', () => tab(first));
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(switcher).toBeFocused();

  await openDialog(page, '切換書店', () => tab(first));
  await page.keyboard.press('ArrowDown');
  await expect(tab(next)).toBeFocused();
  // Only the focus moves: the bookstore is not chosen yet.
  await expect(tab(next)).toHaveAttribute('aria-selected', 'false');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(switcher).toBeFocused();
  await expect(switcher).toContainText(next);
  await expect(bookTitles(page)).toHaveText(nextTitles);

  // The chosen bookstore gets the focus when the switcher opens again.
  await openDialog(page, '切換書店', () => tab(next));
  await page.keyboard.press('Escape');
  await expect(switcher).toBeFocused();
};

test.describe('平板直向', () => {
  test.use({ viewport: layouts.tablet.viewport });

  test('只用鍵盤，從首頁搜尋到用切換書店看一家書店', async ({ page, api }) => {
    await searchFromHome(page);
    const options = page.getByRole('button', { name: '篩選與排序' });
    await moveTo(page, options);
    await openDialog(page, '篩選與排序', () => orderSelect(page));
    await moveTo(page, checkbox(page, '全選'));
    await page.keyboard.press('Space');
    await moveTo(page, confirmButton(page));
    await page.keyboard.press('Enter');
    await expect(options).toBeFocused();
    await expect(bookTitles(page)).toHaveCount(5);

    await switchBookstoreInSwitcher(page, '全部', readmoo.displayName, ['測試書甲', '測試書乙']);
    expect(api.receivedSearches.map(({ bookstoreIds }) => bookstoreIds)).toEqual([
      [kobo.id, pubu.id, failing.id],
      [],
    ]);
  });
});

test.describe('手機寬度', () => {
  test.use({ viewport: layouts.phone.viewport });

  test('只用鍵盤，從首頁搜尋到改篩選與排序、用切換書店看一家書店', async ({ page, api }) => {
    await searchFromHome(page);

    const options = page.getByRole('button', { name: '篩選與排序' });
    // Usable once its code is loaded, after the results.
    await expect(options).toBeEnabled();
    await moveTo(page, options);
    const popover = await openDialog(page, '篩選與排序', () => orderSelect(page));
    await page.keyboard.press('Escape');
    await expect(popover).toBeHidden();
    await expect(options).toBeFocused();

    await openDialog(page, '篩選與排序', () => orderSelect(page));
    await chooseOrder(page, '價格由低至高', '價格由高至低');
    await moveTo(page, checkbox(page, readmoo.displayName));
    await page.keyboard.press('Space');
    await moveTo(page, confirmButton(page));
    await page.keyboard.press('Enter');
    await expect(popover).toBeHidden();
    await expect(options).toBeFocused();
    await expect(bookTitles(page)).toHaveCount(5);
    await expect(bookTitles(page).first()).toHaveText('測試書乙');

    await switchBookstoreInSwitcher(page, readmoo.displayName, kobo.displayName, [
      '測試書丁',
      '測試書丙',
    ]);
    expect(api.receivedSearches.map(({ bookstoreIds }) => bookstoreIds)).toEqual([
      [kobo.id, pubu.id, failing.id],
      [],
    ]);
  });
});

for (const { label, viewport } of [layouts.tablet, layouts.phone]) {
  test(`只用鍵盤開關更多操作、Get App、分享與切換外觀${label}`, async ({ page, api }) => {
    await page.setViewportSize(viewport);
    await disableSystemShare(page);
    const { id } = api.addRecord('小王子');
    await page.goto(`/searches/${id}`);
    const more = page.getByRole('button', { name: '更多操作' });
    // Usable once its code is loaded, after the results.
    await expect(more).toBeEnabled();
    await moveTo(page, more);
    const menu = await openDialog(page, '更多操作', (dialog) =>
      dialog.getByRole('button', { name: '分享搜尋結果' }),
    );

    const getApp = menu.getByRole('button', { name: '下載 App' });
    await moveTo(page, getApp);
    await openAndCloseTwice(page, getApp, 'Get App', (dialog) =>
      dialog.getByRole('button', { name: '關閉' }),
    );
    const share = menu.getByRole('button', { name: '分享搜尋結果' });
    await moveTo(page, share, 'Shift+Tab');
    await openAndCloseTwice(page, share, '分享', (dialog) =>
      dialog.getByRole('button', { name: 'Facebook' }),
    );

    // The chosen appearance gets the focus, an arrow key moves to another one, and Space chooses it.
    await moveTo(page, menu.getByRole('radio', { name: '跟隨系統' }));
    await page.keyboard.press('ArrowLeft');
    await expect(menu.getByRole('radio', { name: '深色' })).toBeFocused();
    await page.keyboard.press('Space');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(more).toBeFocused();
  });
}

test.describe('書店很多，視窗很小', () => {
  test.use({ viewport: { width: 320, height: 568 } });

  test('焦點繞回書店篩選的另一頭時，清單跟著捲動', async ({ page, api }) => {
    api.bookstores = manyBookstores;
    await page.goto('/');
    await moveTo(page, homeFilterButton(page));
    await expectFocusStaysIn(
      page,
      await openDialog(page, '篩選書店', (dialog) => dialog.getByRole('checkbox').first()),
    );
  });
});

for (const { label, viewport } of [layouts.desktop]) {
  test(`只用鍵盤開關分享視窗與切換外觀${label}`, async ({ page, api }) => {
    await page.setViewportSize(viewport);
    await disableSystemShare(page);
    const { id } = api.addRecord('小王子');
    await page.goto(`/searches/${id}`);

    const theme = page.getByRole('button', { name: '外觀' });
    await moveTo(page, theme);
    await page.keyboard.press('Space');
    await expect(page.getByRole('radio', { name: '跟隨系統' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(theme).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('radio', { name: '深色' })).toBeFocused();
    await page.keyboard.press('Space');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(theme).toBeFocused();

    const share = page.getByRole('button', { name: '分享' });
    await moveTo(page, share);
    await openAndCloseTwice(page, share, '分享', (dialog) =>
      dialog.getByRole('button', { name: 'Facebook' }),
    );
  });
}

test('用滑鼠選過書店分頁後，鍵盤仍然回得到分頁', async ({ page, api }) => {
  const { id } = api.addRecord('小王子');
  await page.goto(`/searches/${id}`);
  const tab = page.getByRole('tab', { name: kobo.displayName });
  await tab.click();

  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(tab).toBeFocused();
});

test('選單的焦點框只給鍵盤：滑鼠移過選項時不出現', async ({ page }) => {
  await page.goto('/searches?q=小王子');
  await moveTo(page, orderSelect(page));
  await page.keyboard.press('Enter');
  await expect(option(page, '綜合排序')).toHaveCSS('outline-style', 'solid');

  await option(page, '價格由低至高').hover();
  await expect(option(page, '價格由低至高')).toBeFocused();
  await expect(option(page, '價格由低至高')).toHaveCSS('outline-style', 'none');

  await page.keyboard.press('ArrowDown');
  await expect(option(page, '價格由高至低')).toHaveCSS('outline-style', 'solid');
});
