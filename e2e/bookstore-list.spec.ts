import type { Page } from '@playwright/test';
import { bookstores, failing, kobo, offline, pubu, readmoo } from './support/mockApi';
import {
  applyFilter,
  bookstoreSwitcher,
  bookTitles,
  expect,
  expectApplied,
  expectHomePage,
  expectToolsReady,
  filterSortButton,
  homeFilterButton,
  keywordInput,
  openFilter,
  searchFor,
  test,
} from './support/test';

// The list of bookstores is late, or cannot be read (#221, docs/redesign-spec.md 3.2 and 3.3).

const sizes = {
  desktop: { label: '桌面', viewport: { width: 1440, height: 900 } },
  landscape: { label: '平板橫向', viewport: { width: 1194, height: 834 } },
  tablet: { label: '平板直向', viewport: { width: 834, height: 1194 } },
  phone: { label: '手機', viewport: { width: 390, height: 844 } },
};
type Size = keyof typeof sizes;

/** Holds the list of bookstores until the returned function is called. */
const holdBookstoreList = async (page: Page) => {
  let release = () => {};
  const isReleased = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/v1/bookstores', async (route) => {
    await isReleased;
    await route.fallback();
  });
  return () => release();
};

/** Counts the requests for the list. The site asks three times before it gives up. */
const countListRequests = (page: Page) => {
  let count = 0;
  page.on('response', (response) => {
    if (response.url().endsWith('/v1/bookstores')) count += 1;
  });
  return () => count;
};

/** The page shows a search of all bookstores, with nothing applied. */
const expectAllBookstores = async (page: Page, size: Size) => {
  await expectApplied(page);
  if (size === 'phone') {
    await expect(bookstoreSwitcher(page)).toContainText('全部書店 · 5 筆');
    await expect(filterSortButton(page)).not.toHaveClass(/phone-chosen/);
  } else {
    await expect(page.getByRole('banner').getByRole('heading', { level: 2 })).toContainText(
      '全部書店',
    );
  }
  if (size === 'tablet') {
    await expect(page.getByRole('button', { name: /^移除條件/ })).toHaveCount(0);
  }
};

const waiting = '正在取得書店列表';
const failed = '暫時無法取得書店列表';

/** The open dialog waits, says that the list cannot be read, and gets it with 重試. */
const expectRetry = async (page: Page, name: string, recover: () => void) => {
  const dialog = page.getByRole('dialog', { name });
  await expect(dialog.getByRole('status')).toContainText(waiting);
  await expect(dialog).toHaveAccessibleDescription(waiting);
  await expect(dialog).not.toContainText(/共 \d+ 間|暫停服務/);

  await expect(dialog.getByRole('status')).toContainText(failed);
  await expect(dialog).not.toContainText(/共 \d+ 間|暫停服務/);
  // Nothing that needs the list can be pressed.
  await expect(dialog.getByRole('button')).toHaveText(['', '重試']);

  recover();
  await dialog.getByRole('button', { name: '重試' }).click();
  await expect(dialog).toContainText(`共 ${bookstores.length} 間`);
  await expect(dialog.getByRole('button', { name: '重試' })).toHaveCount(0);
  await expect(dialog.getByText(failed)).toHaveCount(0);
  // The button is gone, and the focus is still in the dialog.
  expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  return dialog;
};

for (const size of Object.keys(sizes) as Size[]) {
  const { label, viewport } = sizes[size];

  test.describe(label, () => {
    test.use({ viewport });

    test('讀不到書店列表：全部書店的紀錄不變成已選 N 間，再搜尋仍是全部書店', async ({
      page,
      api,
    }) => {
      api.isBookstoreListDown = true;
      const listRequests = countListRequests(page);
      const { id } = api.addRecord('小王子');
      await page.goto(`/searches/${id}`);
      await expect(bookTitles(page)).toHaveCount(5);
      await expectToolsReady(page);
      await expectAllBookstores(page, size);
      await expect.poll(listRequests).toBe(3);
      await expectAllBookstores(page, size);

      await searchFor(page, '大亨小傳');
      await expect.poll(() => api.receivedSearches).toEqual([
        { keyword: '大亨小傳', bookstoreIds: [] },
      ]);
      await expect(page).not.toHaveURL((url) => url.pathname === `/searches/${id}`);
      await expect(bookTitles(page)).toHaveCount(5);
      await expectAllBookstores(page, size);
    });

    test('書店列表較慢：全部書店的紀錄不閃出已選 N 間，部分書店的在列表到了之後顯示', async ({
      page,
      api,
    }) => {
      const release = await holdBookstoreList(page);
      // Every summary that the button had, also the ones between two checks.
      await page.addInitScript(() => {
        new MutationObserver(() => {
          for (const button of document.querySelectorAll('button[aria-label^="篩選與排序"]')) {
            const name = button.getAttribute('aria-label') ?? '';
            const seen = (sessionStorage.getItem('seen') ?? '').split('\n');
            if (!seen.includes(name)) sessionStorage.setItem('seen', [...seen, name].join('\n'));
          }
        }).observe(document, { subtree: true, childList: true, attributes: true });
      });
      const { id } = api.addRecord('小王子');
      await page.goto(`/searches/${id}`);
      await expect(bookTitles(page)).toHaveCount(5);
      await expectToolsReady(page);
      await expectAllBookstores(page, size);
      release();
      await openFilter(page);
      await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(4);
      await page.keyboard.press('Escape');
      await expectAllBookstores(page, size);
      expect(await page.evaluate(() => sessionStorage.getItem('seen'))).toBe('\n篩選與排序');

      const part = api.addRecord('小王子', [readmoo.id, kobo.id]);
      await page.goto(`/searches/${part.id}`);
      await expectApplied(page, '已選 2 間');
    });

    test('首頁「篩選書店」：等待、讀不到與重試，之後可以套用', async ({ page, api }) => {
      api.isBookstoreListDown = true;
      await page.goto('/');
      await expectHomePage(page);
      await homeFilterButton(page).click();
      const dialog = await expectRetry(page, '篩選書店', () => (api.isBookstoreListDown = false));
      await expect(dialog).toContainText('已選 4 間書店，共 5 間');
      await dialog.getByRole('checkbox', { name: readmoo.displayName }).uncheck();
      await expect(dialog.getByRole('checkbox', { name: offline.displayName })).toBeDisabled();
      await dialog.getByRole('button', { name: '套用篩選' }).click();
      await expect(homeFilterButton(page)).toHaveAccessibleName(/已選 3 間/);
    });

    test('首頁「查看支援書店」：等待、讀不到與重試，之後列出書店', async ({ page, api }) => {
      api.isBookstoreListDown = true;
      await page.goto('/');
      await expectHomePage(page);
      await page.getByRole('button', { name: '查看支援書店' }).click();
      const dialog = await expectRetry(page, '支援書店', () => (api.isBookstoreListDown = false));
      await expect(dialog.getByRole('link')).toHaveCount(bookstores.length);
      await dialog.getByRole('button', { name: '完成' }).click();
      await expect(page.getByRole('button', { name: '查看支援書店' })).toBeFocused();
    });

    test('結果頁「篩選書店」：等待、讀不到與重試，之後勾的是這次搜尋的書店', async ({
      page,
      api,
    }) => {
      api.isBookstoreListDown = true;
      const { id } = api.addRecord('小王子', [readmoo.id, kobo.id]);
      await page.goto(`/searches/${id}`);
      await expect(bookTitles(page)).toHaveCount(4);
      await expectToolsReady(page);
      await openFilter(page);
      const dialog = await expectRetry(page, '篩選書店', () => (api.isBookstoreListDown = false));

      await expect(dialog).toContainText('已選 2 間書店，共 5 間');
      await expect(dialog.getByRole('checkbox', { name: kobo.displayName })).toBeChecked();
      await expect(dialog.getByRole('checkbox', { name: pubu.displayName })).not.toBeChecked();
      await dialog.getByRole('checkbox', { name: pubu.displayName }).check();
      await applyFilter(page);
      await expectApplied(page, '已選 3 間');
      expect(api.receivedSearches).toEqual([
        { keyword: '小王子', bookstoreIds: [readmoo.id, kobo.id, pubu.id] },
      ]);
    });
  });
}

test('列表在篩選彈窗打開時才到：清單補上，勾的是全部可用的書店', async ({ page }) => {
  const release = await holdBookstoreList(page);
  await page.goto('/');
  await homeFilterButton(page).click();
  const dialog = page.getByRole('dialog', { name: '篩選書店' });
  await expect(dialog.getByRole('status')).toContainText(waiting);
  release();
  await expect(dialog.getByRole('checkbox', { checked: true })).toHaveCount(4);
  await expect(dialog.getByRole('checkbox', { name: failing.displayName })).toBeChecked();
});

test('讀不到時按重試又失敗：先回到等待，再說讀不到；Esc 關閉後焦點回到入口', async ({
  page,
  api,
}) => {
  api.isBookstoreListDown = true;
  await page.goto('/');
  await homeFilterButton(page).click();
  const dialog = page.getByRole('dialog', { name: '篩選書店' });
  await dialog.getByRole('button', { name: '重試' }).press('Enter');
  await expect(dialog.getByRole('status')).toContainText(waiting);
  await expect(dialog.getByRole('button', { name: '重試' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(homeFilterButton(page)).toBeFocused();
});

test('網址自己寫明的書店仍是選取，列表讀不到也照樣搜尋', async ({ page, api }) => {
  api.isBookstoreListDown = true;
  await page.route('**/v1/searches?*', () => {}); // Never answered.
  await page.goto(`/searches?q=小王子&bookstores=${readmoo.id}&bookstores=${kobo.id}`);
  await expect(keywordInput(page)).toHaveValue('小王子');
  await expectApplied(page, '已選 2 間');
});
