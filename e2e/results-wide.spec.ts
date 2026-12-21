import type { Page } from '@playwright/test';
import { booksByStore, failing, kobo, type MockApi, pubu, readmoo } from './support/mockApi';
import { bookTitles, expect, expectHomePage, keywordInput, test } from './support/test';

// The results page from `lg` (#192): the sidebar, the toolbar and the table.
test.use({ viewport: { width: 1280, height: 800 }, contextOptions: { reducedMotion: 'reduce' } });

const sidebarButton = (page: Page) => page.getByRole('button', { name: '書店側欄' });
const switcher = (page: Page) => page.getByRole('dialog', { name: '切換書店' });
const switcherButton = (page: Page) => page.getByRole('button', { name: '切換書店' });
const tab = (page: Page, name: string) => page.getByRole('tab', { name });
const toolbar = (page: Page) => page.getByRole('banner');
const orderSelect = (page: Page) => page.getByRole('combobox', { name: '結果排序' });

/** Opens a search of these bookstores, as a record, so that the page sends no search. */
const openRecord = async (page: Page, api: MockApi, ids: string[], query = '') => {
  const record = api.addRecord('小王子', ids);
  await page.goto(`/searches/${record.id}${query}`);
  await expect(tab(page, '全部')).toBeVisible();
  return record;
};

test('側欄只列這次搜尋的書店與實際筆數，總數不算失敗的書店', async ({ page, api }) => {
  const { id, results } = api.addRecord('小王子', [readmoo.id, kobo.id, failing.id]);
  results[1].books = [];
  await page.goto(`/searches/${id}`);

  await expect(page.getByRole('tablist', { name: '書店' })).toHaveAttribute(
    'aria-orientation',
    'vertical',
  );
  // The most books first, then a bookstore without books, then the one that failed.
  await expect(page.getByRole('tab')).toHaveText([
    '全部結果 2 筆',
    `${readmoo.displayName} 2 筆`,
    `${kobo.displayName} 0 筆`,
    failing.displayName,
  ]);
  await expect(tab(page, pubu.displayName)).toHaveCount(0);
  await expect(toolbar(page)).toContainText('全部結果2 筆');

  await tab(page, kobo.displayName).click();
  // The toolbar gives no number for a bookstore without books, as in the prototype.
  await expect(toolbar(page).getByRole('heading', { name: kobo.displayName })).toBeVisible();
  await expect(toolbar(page)).not.toContainText('0 筆');
  await expect(page.getByRole('heading', { name: `${kobo.displayName} 查無結果` })).toBeVisible();
});

test('切換書店只改正在看的結果：不再搜尋，排序與書店選取不變', async ({ page, api }) => {
  await openRecord(page, api, [readmoo.id, kobo.id], '?order=priceDesc');
  const address = page.url();
  await expect(bookTitles(page)).toHaveText(['測試書乙', '測試書丁', '測試書甲', '測試書丙']);

  await tab(page, kobo.displayName).click();
  await expect(tab(page, kobo.displayName)).toHaveAttribute('aria-selected', 'true');
  await expect(bookTitles(page)).toHaveText(['測試書丁', '測試書丙']);
  await expect(toolbar(page)).toContainText(`${kobo.displayName}2 筆`);

  expect(api.receivedSearches).toEqual([]);
  expect(page.url()).toBe(address);
  await expect(orderSelect(page)).toHaveAccessibleName('結果排序');
  await orderSelect(page).click();
  await expect(page.getByRole('option', { name: '價格由高至低' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '篩選書店' }).click();
  await expect(page.getByRole('checkbox', { name: readmoo.displayName })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: kobo.displayName })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: pubu.displayName })).not.toBeChecked();
});

test('收合側欄後 Logo 移進頁首，從書店名稱打開切換書店', async ({ page, api }) => {
  await openRecord(page, api, [readmoo.id, kobo.id]);
  await expect(toolbar(page).getByRole('link', { name: '回首頁' })).toHaveCount(0);

  await sidebarButton(page).click();
  await expect(sidebarButton(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('tablist')).toBeHidden();
  await expect(toolbar(page).getByRole('link', { name: '回首頁' })).toBeVisible();

  await switcherButton(page).click();
  await expect(switcher(page)).toBeVisible();
  await expect(switcher(page).getByRole('tab', { name: '全部', selected: true })).toBeFocused();
  await switcher(page).getByRole('tab', { name: kobo.displayName }).click();

  await expect(switcher(page)).toBeHidden();
  await expect(switcherButton(page)).toBeFocused();
  await expect(switcherButton(page)).toContainText(kobo.displayName);
  await expect(bookTitles(page)).toHaveText(['測試書丙', '測試書丁']);

  // The sidebar comes back with the same bookstore.
  await sidebarButton(page).click();
  await expect(tab(page, kobo.displayName)).toHaveAttribute('aria-selected', 'true');
  await expect(sidebarButton(page)).toHaveAttribute('aria-expanded', 'true');
});

test('只用鍵盤操作切換書店：方向鍵只移動，Enter 選擇，Esc 不改變', async ({ page, api }) => {
  await openRecord(page, api, [readmoo.id, kobo.id]);
  await sidebarButton(page).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('tablist')).toBeHidden();
  await expect(sidebarButton(page)).toBeFocused();

  await page.keyboard.press('Tab');
  await expect(switcherButton(page)).toBeFocused();
  await page.keyboard.press('Enter');
  const all = switcher(page).getByRole('tab', { name: '全部' });
  await expect(all).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(switcher(page).getByRole('tab', { name: readmoo.displayName })).toBeFocused();
  await expect(all).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(switcher(page)).toBeHidden();
  await expect(switcherButton(page)).toBeFocused();
  await expect(bookTitles(page)).toHaveCount(4);

  await page.keyboard.press('Enter');
  await page.keyboard.press('End');
  await expect(switcher(page).getByRole('tab', { name: kobo.displayName })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(switcher(page)).toBeHidden();
  await expect(switcherButton(page)).toBeFocused();
  await expect(bookTitles(page)).toHaveText(['測試書丙', '測試書丁']);
});

test('用方向鍵在側欄切換書店，焦點框只給鍵盤', async ({ page, api }) => {
  await openRecord(page, api, [readmoo.id, kobo.id]);
  // The page shows the focus of a tab when a key was the last thing that the visitor used.
  await keywordInput(page).press('End');

  await tab(page, readmoo.displayName).click();
  await expect(tab(page, readmoo.displayName)).toBeFocused();
  await expect(tab(page, readmoo.displayName)).toHaveCSS('outline-style', 'none');

  await page.keyboard.press('ArrowDown');
  await expect(tab(page, kobo.displayName)).toBeFocused();
  await expect(tab(page, kobo.displayName)).toHaveAttribute('aria-selected', 'true');
  await expect(tab(page, kobo.displayName)).toHaveCSS('outline-style', 'solid');
  await expect(bookTitles(page)).toHaveText(['測試書丙', '測試書丁']);
});

test('捲動後出現回到頁首，按下只改捲動位置', async ({ page, api }) => {
  const { id, results } = api.addRecord('小王子', [readmoo.id, kobo.id]);
  const [book] = booksByStore[readmoo.id];
  results[0].books = Array.from({ length: 30 }, (_, index) => ({
    ...book,
    title: `測試書 ${index}`,
  }));
  await page.goto(`/searches/${id}?order=priceAsc`);
  await tab(page, readmoo.displayName).click();
  const address = page.url();
  const backToTop = page.getByRole('button', { name: '回到頁首' });
  await expect(backToTop).toBeHidden();

  await bookTitles(page).nth(25).scrollIntoViewIfNeeded();
  await expect(backToTop).toBeVisible();
  // The toolbar stays at the top while the page scrolls.
  await expect(toolbar(page)).toBeInViewport();
  await backToTop.click();

  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(backToTop).toBeHidden();
  await expect(tab(page, readmoo.displayName)).toHaveAttribute('aria-selected', 'true');
  expect(page.url()).toBe(address);
  expect(api.receivedSearches).toEqual([]);
});

// With smooth scrolling, as most visitors have it: the button hides on the way up.
test.describe('平滑捲動', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });

  for (const [label, viewport, firstStop] of [
    ['桌面', { width: 1440, height: 900 }, 'tabpanel'],
    ['平板橫向', { width: 1194, height: 834 }, 'tabpanel'],
    ['平板直向', { width: 834, height: 1194 }, 'tabpanel'],
    ['手機', { width: 390, height: 844 }, 'tabpanel'],
  ] as const) {
    for (const way of ['滑鼠', '鍵盤']) {
      test(`${label}用${way}按回到頁首，捲到最上面，焦點在結果的開頭`, async ({ page, api }) => {
        await page.setViewportSize(viewport);
        const { id, results } = api.addRecord('小王子', [readmoo.id]);
        const [book] = booksByStore[readmoo.id];
        results[0].books = Array.from({ length: 30 }, (_, index) => ({
          ...book,
          title: `測試書 ${index}`,
        }));
        await page.goto(`/searches/${id}`);
        await expect(bookTitles(page)).toHaveCount(30);
        await page.evaluate(() => window.scrollTo({ top: 2000, behavior: 'instant' }));
        const backToTop = page.getByRole('button', { name: '回到頁首' });

        if (way === '滑鼠') {
          await backToTop.click();
        } else {
          await backToTop.focus();
          await page.keyboard.press('Enter');
        }

        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
        await expect(backToTop).toBeHidden();
        await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
        await page.keyboard.press('Tab');
        // Then the results, from their start.
        await expect(page.getByRole(firstStop)).toBeFocused();
      });
    }
  }
});

test('點 Logo 回首頁，外觀偏好不變', async ({ page, api }) => {
  await openRecord(page, api, [readmoo.id]);
  await page.getByRole('button', { name: '外觀' }).click();
  await page.getByRole('radio', { name: '深色' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.getByRole('link', { name: '回首頁' }).click();
  await expectHomePage(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: '外觀' }).click();
  await expect(page.getByRole('radio', { name: '深色' })).toBeChecked();
  await page.keyboard.press('Escape');

  // From the toolbar too, when the sidebar is hidden.
  await page.goBack();
  await sidebarButton(page).click();
  await toolbar(page).getByRole('link', { name: '回首頁' }).click();
  await expectHomePage(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('視窗在四種版型之間變換時，保留搜尋設定、正在看的書店與還沒送出的關鍵字', async ({
  page,
  api,
}) => {
  await openRecord(page, api, [readmoo.id, kobo.id], '?order=priceDesc');
  await tab(page, kobo.displayName).click();
  await keywordInput(page).fill('哈利');
  const expectKept = async (switcherText: string, titles: string[], keyword = '哈利') => {
    await expect(page.getByRole('heading', { level: 2 })).toContainText(switcherText);
    await expect(bookTitles(page)).toHaveText(titles);
    await expect(keywordInput(page)).toHaveValue(keyword);
    expect(new URL(page.url()).searchParams.get('order')).toBe('priceDesc');
  };

  // The tablet: the name of the bookstore opens 切換書店, and 篩選與排序 has the settings.
  await page.setViewportSize({ width: 834, height: 1194 });
  await expectKept(kobo.displayName, ['測試書丁', '測試書丙']);
  await page.getByRole('button', { name: '篩選與排序' }).click();
  await expect(page.getByRole('checkbox', { name: pubu.displayName })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: kobo.displayName })).toBeChecked();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^切換書店：/ }).click();
  await switcher(page).getByRole('tab', { name: readmoo.displayName }).click();

  // The phone: the same. Its field shows only a hint until it is edited; the larger layouts
  // below show that the draft is still there.
  await page.setViewportSize({ width: 390, height: 844 });
  await expectKept(readmoo.displayName, ['測試書乙', '測試書甲'], '');
  await page.getByRole('button', { name: '篩選與排序' }).click();
  await expect(page.getByRole('checkbox', { name: pubu.displayName })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: readmoo.displayName })).toBeChecked();
  await expect(orderSelect(page)).toHaveText('價格由高至低');
  await page.keyboard.press('Escape');

  // The landscape tablet and the desktop, with the sidebar.
  for (const viewport of [
    { width: 1194, height: 834 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(tab(page, readmoo.displayName)).toHaveAttribute('aria-selected', 'true');
    await expectKept(readmoo.displayName, ['測試書乙', '測試書甲']);
  }
  expect(api.receivedSearches).toEqual([]);
});

test('書架照片只下載一張，結果列不用霧面玻璃', async ({ page, api }) => {
  const photos: string[] = [];
  page.on('request', (request) => {
    if (/shelf-(dark|light)[^/]*\.(avif|webp)$/.test(request.url())) photos.push(request.url());
  });
  await openRecord(page, api, [readmoo.id, kobo.id]);
  await expect.poll(() => photos.length).toBeGreaterThan(0);
  // The sidebar and the results draw the same file, from the cache.
  expect(new Set(photos).size).toBe(1);

  const blurred = await page.evaluate(
    () =>
      [...document.querySelectorAll('tr, td, h3, img')].filter(
        (element) => getComputedStyle(element).backdropFilter !== 'none',
      ).length,
  );
  expect(blurred).toBe(0);
});

test.describe('記住側欄收合（#210）', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });

  const expectCollapsed = async (page: Page, isCollapsed: boolean) => {
    await expect(sidebarButton(page)).toHaveAttribute('aria-expanded', String(!isCollapsed));
    await expect(page.getByRole('tablist')).toBeVisible({ visible: !isCollapsed });
  };

  test('收合後重新整理、再次搜尋、回首頁再回來都維持收合，展開亦然', async ({ page, api }) => {
    await openRecord(page, api, [readmoo.id, kobo.id]);
    await expectCollapsed(page, false);
    await sidebarButton(page).click();
    await expectCollapsed(page, true);

    await page.reload();
    await expect(bookTitles(page).first()).toBeVisible();
    await expectCollapsed(page, true);

    await keywordInput(page).fill('哈利波特');
    await keywordInput(page).press('Enter');
    await expect.poll(() => api.receivedSearches.map(({ keyword }) => keyword)).toEqual(['哈利波特']);
    await expect(bookTitles(page).first()).toBeVisible();
    await expectCollapsed(page, true);

    await toolbar(page).getByRole('link', { name: '回首頁' }).click();
    await expectHomePage(page);
    await keywordInput(page).fill('小王子');
    await keywordInput(page).press('Enter');
    await expect(bookTitles(page).first()).toBeVisible();
    await expectCollapsed(page, true);

    await sidebarButton(page).click();
    await expectCollapsed(page, false);
    await page.reload();
    await expect(bookTitles(page).first()).toBeVisible();
    await expectCollapsed(page, false);
  });
});
