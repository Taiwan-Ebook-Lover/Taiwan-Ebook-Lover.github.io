import { booksByStore, failing, kobo, pubu, readmoo } from './support/mockApi';
import { layouts } from './support/pageStates';
import {
  bookTitles,
  expect,
  expectHomePage,
  expectResultsPage,
  keywordInput,
  openedAddress,
  searchFor,
  test,
  expectBookstoreTabs,
  bookstoreSwitcher,
  switchBookstore,
} from './support/test';

const titlesOf = (id: string) => booksByStore[id].map(({ title }) => title);

test.describe('搜尋成功', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await searchFor(page, '小王子');
    await expectResultsPage(page);
  });

  test('「全部」列出所有書店的書', async ({ page }) => {
    await expectBookstoreTabs(page, [
      '全部書店 5 筆',
      `${readmoo.displayName} 2 筆`,
      `${kobo.displayName} 2 筆`,
      `${pubu.displayName} 1 筆`,
      failing.displayName,
    ]);
    await expect(page.getByRole('banner').getByText('5 筆', { exact: true })).toBeVisible();
    await expect(bookTitles(page)).toHaveText(
      [readmoo, kobo, pubu].flatMap((store) => titlesOf(store.id)),
    );
    await expect(page.getByText('測試作者').first()).toBeVisible();
    await expect(page.getByText('NT$ 1,200')).toBeVisible();
  });

  test('選一家書店，只列出那家的書', async ({ page }) => {
    for (const store of [kobo, readmoo]) {
      await page.getByRole('tab', { name: store.displayName }).click();
      await expect(bookTitles(page)).toHaveText(titlesOf(store.id));
      await expect(page.getByRole('banner')).toContainText(`${store.displayName}2 筆`);
    }

    await page.getByRole('tab', { name: '全部' }).click();
    await expect(bookTitles(page)).toHaveCount(5);
  });

  test('一家書店失敗時，說明那家暫時無法搜尋，其他書店照常', async ({ page }) => {
    const whole = `${failing.displayName} 暫時無法搜尋，請稍後再試。`;
    await expect(bookTitles(page)).toHaveCount(5);
    await expect(page.getByText('暫時無法搜尋')).toBeHidden();

    await page.getByRole('tab', { name: failing.displayName }).click();
    await expect(page.getByText(whole)).toBeVisible();
    await expect(page.getByText('查無資料')).toBeHidden();
    await expect(bookTitles(page)).toHaveCount(0);

    await page.getByRole('tab', { name: pubu.displayName }).click();
    await expect(bookTitles(page)).toHaveText(titlesOf(pubu.id));
    await expect(page.getByText('暫時無法搜尋')).toBeHidden();
  });

  test('點書名，在新分頁開啟書店的商品頁', async ({ page }) => {
    const address = await openedAddress(page, bookTitles(page).first());

    expect(address.href).toBe(booksByStore[readmoo.id][0].link);
  });

  test('在結果頁換關鍵字再搜尋', async ({ page, api }) => {
    await searchFor(page, '哈利波特');

    await expect
      .poll(() => api.receivedSearches.map(({ keyword }) => keyword))
      .toEqual(['小王子', '哈利波特']);
    await expectResultsPage(page);
    await expect(keywordInput(page)).toHaveValue('哈利波特');
    await expect(bookTitles(page)).toHaveCount(5);
  });

  test('點 logo 回首頁', async ({ page }) => {
    await page.getByRole('link', { name: '回首頁' }).click();

    await expectHomePage(page);
  });
});

// The tablet and the phone show a list, and 切換書店 instead of the sidebar (#193).
for (const layout of ['tablet', 'phone'] as const) {
  test.describe(layouts[layout].label, () => {
    test.use({ viewport: layouts[layout].viewport });

    test.beforeEach(async ({ page }) => {
      await page.goto('/');
      await searchFor(page, '小王子');
      await expectResultsPage(page);
    });

    test('「全部」列出所有書店的書，切換書店只列出那家的書', async ({ page }) => {
      await expect(bookstoreSwitcher(page)).toContainText('全部書店');
      await expect(bookTitles(page)).toHaveText(
        [readmoo, kobo, pubu].flatMap((store) => titlesOf(store.id)),
      );
      await expect(page.getByText('測試作者').first()).toBeVisible();
      await expect(page.getByText('NT$ 1,200')).toBeVisible();
      // The results fill the width, apart from their margins.
      const panel = await page.getByRole('tabpanel').boundingBox();
      expect(panel?.width).toBeGreaterThan(layouts[layout].viewport.width - 60);

      await switchBookstore(page, kobo.displayName);
      await expect(bookTitles(page)).toHaveText(titlesOf(kobo.id));
      await expect(bookstoreSwitcher(page)).toContainText(kobo.displayName);
    });

    test('點書名，在新分頁開啟書店的商品頁', async ({ page }) => {
      const address = await openedAddress(page, bookTitles(page).first());

      expect(address.href).toBe(booksByStore[readmoo.id][0].link);
    });
  });
}

test('所有書店都失敗時，不顯示查無資料', async ({ page, api }) => {
  const { id, results } = api.addRecord('小王子', [readmoo.id, kobo.id]);
  for (const result of results) Object.assign(result, { isOkay: false, books: [] });
  await page.goto(`/searches/${id}`);

  await expect(page.getByText('所有書店暫時無法搜尋，請稍後再試。')).toBeVisible();
  await expect(page.getByText('查無資料')).toBeHidden();
  await page.getByRole('tab', { name: kobo.displayName }).click();
  await expect(page.getByText(`${kobo.displayName} 暫時無法搜尋，請稍後再試。`)).toBeVisible();
});

test('書店有回應但沒有書時，顯示查無資料', async ({ page, api }) => {
  const { id, results } = api.addRecord('小王子', [readmoo.id, failing.id]);
  results[0].books = [];
  await page.goto(`/searches/${id}`);

  await expect(page.getByText('查無資料')).toBeVisible();
  await expect(page.getByText('暫時無法搜尋')).toBeHidden();
});

test('搜尋整體失敗時提示', async ({ page, api }) => {
  api.isSearchDown = true;
  await page.goto('/');
  await searchFor(page, '小王子');

  await expect(page.getByText('oops！搜尋出了點問題，請稍後再試。')).toBeVisible();
  await expect(bookTitles(page)).toHaveCount(0);
});

test('搜尋失敗後，用同樣的關鍵字可以再搜尋一次', async ({ page, api }) => {
  api.isSearchDown = true;
  await page.goto('/');
  await searchFor(page, '小王子');
  await expect(page.getByText('oops！搜尋出了點問題，請稍後再試。')).toBeVisible();

  api.isSearchDown = false;
  await searchFor(page, '小王子');

  await expectResultsPage(page);
  await expect(bookTitles(page)).toHaveCount(5);
});

test('等待搜尋結果時顯示載入中，只採用最後一次搜尋', async ({ page }) => {
  const answers: Array<() => void> = [];
  await page.route('**/v1/searches?*', async (route) => {
    await new Promise<void>((resolve) => answers.push(resolve));
    await route.fallback();
  });
  await page.goto('/');
  await searchFor(page, '小王子');
  await expect(page.getByText('正在查詢各書店的電子書與價格。')).toBeVisible();
  await expect(keywordInput(page)).toHaveValue('小王子');

  await searchFor(page, '哈利波特');
  await expect.poll(() => answers.length).toBe(2);
  await expect(keywordInput(page)).toBeFocused();
  const firstAnswer = page.waitForResponse(/\/v1\/searches\?/);
  answers[0]();
  await firstAnswer;
  await expect(page.getByText('正在查詢各書店的電子書與價格。')).toBeVisible();
  await expect(bookTitles(page)).toHaveCount(0);

  answers[1]();
  await expectResultsPage(page);
  await expect(page.getByText('正在查詢各書店的電子書與價格。')).toBeHidden();
  await expect(keywordInput(page)).toHaveValue('哈利波特');
});

for (const layout of ['desktop', 'tablet', 'phone'] as const) {
  test(`沒有價格的書顯示「至書店查價」，不當成 0 元，免費的書照常顯示${layouts[layout].label}`, async ({
    page,
    api,
  }) => {
    await page.setViewportSize(layouts[layout].viewport);
    const { id, results } = api.addRecord('小王子', [readmoo.id]);
    const [book] = booksByStore[readmoo.id];
    results[0].books = [-1, undefined, 0].map((price) => ({ ...book, price }));
    await page.goto(`/searches/${id}`);

    await expect(bookTitles(page)).toHaveCount(3);
    await expect(page.getByText(/^(至書店查價|-?NT\$.*)$/)).toHaveText([
      '至書店查價',
      '至書店查價',
      'NT$ 0',
    ]);
  });
}

test('用鍵盤切換書店時才顯示焦點框', async ({ page, api }) => {
  const { id } = api.addRecord('小王子');
  await page.goto(`/searches/${id}`);
  const tab = (name: string) => page.getByRole('tab', { name });
  // The browser shows the focus of a tab clicked after typing, unless the page prevents it.
  await keywordInput(page).press('End');

  await tab(kobo.displayName).click();
  await expect(tab(kobo.displayName)).toBeFocused();
  await expect(tab(kobo.displayName)).toHaveCSS('outline-style', 'none');

  await page.keyboard.press('ArrowDown');
  await expect(tab(pubu.displayName)).toBeFocused();
  await expect(tab(pubu.displayName)).toHaveCSS('outline-style', 'solid');
});
