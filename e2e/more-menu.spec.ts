import type { Locator, Page } from '@playwright/test';
import { type MockApi, readmoo } from './support/mockApi';
import {
  bookstoreSwitcher,
  clickOutsideDialog,
  expect,
  expectApplied,
  expectHomePage,
  expectResultsPage,
  filterSortButton,
  keywordInput,
  moreButton,
  openApp,
  openedAddress,
  openMore,
  openShare,
  searchFor,
  test,
} from './support/test';

// 更多操作 of the results page (#197, docs/redesign-spec.md 2.3 and 4.3).

const sizes = {
  desktop: { label: '桌面', viewport: { width: 1440, height: 900 } },
  landscape: { label: '平板橫向', viewport: { width: 1194, height: 834 } },
  tablet: { label: '平板直向', viewport: { width: 834, height: 1194 } },
  phone: { label: '手機', viewport: { width: 390, height: 844 } },
};

const openRecord = async (page: Page, api: MockApi, query = '') => {
  const { id } = api.addRecord('小王子', [readmoo.id]);
  await page.goto(`/searches/${id}${query}`);
  await expectResultsPage(page);
};

const boxOf = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`${locator.toString()} is not on the page.`);
  return { ...box, right: box.x + box.width, bottom: box.y + box.height };
};

const html = (page: Page) => page.locator('html');

for (const [size, { label, viewport }] of Object.entries(sizes)) {
  const isPhone = size === 'phone';

  test.describe(label, () => {
    test.use({ viewport });

    test('⋯ 與選單在規格的位置，依序是分享、下載 App 與外觀', async ({ page, api }) => {
      await openRecord(page, api);
      const more = await boxOf(moreButton(page));
      const filter = await boxOf(filterSortButton(page));
      const field = await boxOf(page.getByRole('search'));
      if (isPhone) {
        expect(more.right).toBeCloseTo(viewport.width - 17, 0);
        expect(more.bottom).toBeLessThan(filter.y);
      } else {
        expect(more.x).toBeCloseTo(filter.right, 0);
        expect(more.right).toBeLessThan(field.x);
      }

      const menu = await openMore(page);
      const share = menu.getByRole('button', { name: '分享搜尋結果' });
      const app = menu.getByRole('button', { name: '下載 App' });
      const appearance = menu.getByRole('radiogroup', { name: '外觀' }).or(
        menu.getByRole('group', { name: '外觀' }),
      );
      await expect(share).toBeFocused();
      const rows = [await boxOf(share), await boxOf(app), await boxOf(appearance)];
      expect(rows[0].bottom).toBeLessThanOrEqual(rows[1].y);
      expect(rows[1].bottom).toBeLessThanOrEqual(rows[2].y);

      const box = await boxOf(menu);
      if (isPhone) {
        await expect(menu).toContainText('小王子 · 2 筆結果');
        expect(box.x).toBeCloseTo(12, 0);
        expect(box.right).toBeCloseTo(viewport.width - 12, 0);
        expect(box.bottom).toBeCloseTo(viewport.height - 14, 0);
      } else {
        expect(box.width).toBeCloseTo(320, 0);
        expect(box.y).toBeGreaterThanOrEqual(more.bottom);
        expect(box.right).toBeGreaterThanOrEqual(more.right - 16);
        expect(box.right).toBeLessThan(field.x);
      }
    });

    test('在選單內改外觀：選單保持打開，不重新搜尋、不改搜尋設定', async ({ page, api }) => {
      await openRecord(page, api, '?order=priceAsc');
      const address = page.url();
      const menu = await openMore(page);
      for (const [name, theme] of [
        ['深色', 'dark'],
        ['淺色', 'light'],
        ['跟隨系統', 'light'],
      ]) {
        const option = menu.getByRole('radio', { name });
        await option.click();
        await expect(html(page)).toHaveAttribute('data-theme', theme);
        await expect(option).toBeChecked();
        await expect(menu).toBeVisible();
      }
      await page.emulateMedia({ colorScheme: 'dark' });
      await expect(html(page)).toHaveAttribute('data-theme', 'dark');
      await menu.getByRole('switch', { name: '提高對比' }).click();
      await expect(html(page)).toHaveAttribute('data-contrast', 'more');
      await expect(menu).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
      await expect(moreButton(page)).toBeFocused();
      expect(page.url()).toBe(address);
      expect(api.receivedSearches).toEqual([]);
      await expectApplied(page, '價格由低至高 | 已選 1 間');
    });

    test('下載 App 有兩枚徽章，各自連到商店；完成、關閉、Esc 與點外面回到 ⋯', async ({
      page,
      api,
    }) => {
      await openRecord(page, api);
      const dialog = await openApp(page);
      const box = await boxOf(dialog);
      if (isPhone) {
        expect(box.bottom).toBeCloseTo(viewport.height - 14, 0);
      } else {
        expect(box.width).toBeCloseTo(550, 0);
        expect(box.y + box.height / 2).toBeCloseTo(viewport.height / 2, 0);
      }
      for (const [name, address] of [
        ['App Store', 'https://denkeni.medium.com/farewell-ebooktw-ios-dea6fd5e542b'],
        [
          'Google Play Store',
          'https://play.google.com/store/apps/details?id=liou.rayyuan.ebooksearchtaiwan',
        ],
      ]) {
        const badge = dialog.getByRole('link', { name });
        await expect(badge.getByRole('img')).toBeInViewport({ ratio: 1 });
        expect((await openedAddress(page, badge)).href).toBe(address);
      }

      for (const close of [
        () => dialog.getByRole('button', { name: '完成' }).click(),
        () => dialog.getByRole('button', { name: '關閉' }).click(),
        () => page.keyboard.press('Escape'),
        () => clickOutsideDialog(page),
      ]) {
        if (await dialog.isHidden()) await openApp(page);
        await close();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(moreButton(page)).toBeFocused();
      }
    });

    test('搜尋欄編輯時收起 ⋯，取消後回來，選單不會自己打開', async ({ page, api }) => {
      await openRecord(page, api);
      await openMore(page);
      if (isPhone) await page.keyboard.press('Escape');
      await keywordInput(page).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(moreButton(page)).toBeHidden();
      await page.getByRole('button', { name: '取消' }).click();
      await expect(moreButton(page)).toBeVisible();
      await expect(page.getByRole('dialog')).toHaveCount(0);
    });
  });
}

test('路徑 H：系統模式跟著系統，在更多操作改深色後保持，重新整理也在', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await page.getByRole('button', { name: '外觀' }).click();
  await page.getByRole('radio', { name: '跟隨系統' }).click();
  await searchFor(page, '小王子');
  await expectResultsPage(page);
  await expect(html(page)).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html(page)).toHaveAttribute('data-theme', 'light');

  const menu = await openMore(page);
  await expect(menu.getByRole('radio', { name: '跟隨系統' })).toBeChecked();
  await menu.getByRole('radio', { name: '深色' }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: '回首頁' }).click();
  await expectHomePage(page);
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: '外觀' }).click();
  await expect(page.getByRole('radio', { name: '深色' })).toBeChecked();
});

test('路徑 I：平板直向開下載 App，旋轉為橫向再切成手機寬度，彈窗與搜尋條件都在', async ({
  page,
  api,
}) => {
  await page.setViewportSize(sizes.tablet.viewport);
  await openRecord(page, api, '?order=priceAsc');
  const address = page.url();
  const dialog = await openApp(page);
  for (const { viewport } of [sizes.landscape, sizes.phone, sizes.tablet, sizes.phone]) {
    await page.setViewportSize(viewport);
    for (const name of ['App Store', 'Google Play Store']) {
      await expect(dialog.getByRole('img', { name })).toBeInViewport({ ratio: 1 });
    }
    await expect(dialog.getByRole('button', { name: '完成' })).toBeInViewport({ ratio: 1 });
  }
  await dialog.getByRole('button', { name: '完成' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(moreButton(page)).toBeFocused();
  expect(page.url()).toBe(address);
  expect(api.receivedSearches).toEqual([]);
  await expectApplied(page, '價格由低至高 | 已選 1 間');
});

test('分享打開時按上一頁到沒有紀錄的頁面，彈窗關閉，也不會再自己打開', async ({ page }) => {
  await page.goto('/searches/missing');
  await expect(page.getByText('分享連結可能已失效，請重新搜尋。')).toBeVisible();
  await searchFor(page, '小王子');
  await expect(page.getByRole('heading', { name: '測試書甲' })).toBeVisible();
  await openShare(page);
  await page.goBack();
  await expect(page.getByText('分享連結可能已失效，請重新搜尋。')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(moreButton(page)).toBeFocused();
  await page.goForward();
  await expect(page.getByRole('heading', { name: '測試書甲' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('從 ⋯ 直接點篩選與排序：一次只有一個選單', async ({ page, api }) => {
  await openRecord(page, api);
  await openMore(page);
  await filterSortButton(page).click();
  await expect(page.getByRole('dialog', { name: '篩選與排序' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await moreButton(page).click();
  await expect(page.getByRole('dialog', { name: '更多操作' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(1);
});

test('從切換書店直接點篩選與排序再點回來：新的浮層留著，焦點在裡面', async ({ page, api }) => {
  await page.setViewportSize(sizes.tablet.viewport);
  await openRecord(page, api);
  const switcher = page.getByRole('dialog', { name: '切換書店' });
  const menu = page.getByRole('dialog', { name: '篩選與排序' });
  await bookstoreSwitcher(page).click();
  await expect(switcher.getByRole('tab', { name: /^全部/ })).toBeFocused();
  await filterSortButton(page).click();
  await expect(menu.getByRole('button', { name: /^篩選書店/ })).toBeFocused();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await bookstoreSwitcher(page).click();
  await expect(switcher.getByRole('tab', { name: /^全部/ })).toBeFocused();
  await expect(page.getByRole('dialog')).toHaveCount(1);
});
