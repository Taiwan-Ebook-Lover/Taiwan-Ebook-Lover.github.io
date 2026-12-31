import { booksByStore, failing, kobo, pubu, readmoo } from './support/mockApi';
import { layouts } from './support/pageStates';
import {
  bookTitles,
  expect,
  expectHomePage,
  expectResultsPage,
  homeFilterButton,
  keywordInput,
  openedAddress,
  referred,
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

  test('一家書店失敗時，說明那家查詢失敗，其他書店照常', async ({ page }) => {
    const failure = page.getByText('無法取得這間書店的資料，請稍後重試。');
    await expect(bookTitles(page)).toHaveCount(5);
    await expect(failure).toBeHidden();

    await page.getByRole('tab', { name: failing.displayName }).click();
    await expect(
      page.getByRole('heading', { name: `${failing.displayName} 查詢失敗` }),
    ).toBeVisible();
    await expect(failure).toBeVisible();
    await expect(bookTitles(page)).toHaveCount(0);

    await page.getByRole('tab', { name: pubu.displayName }).click();
    await expect(bookTitles(page)).toHaveText(titlesOf(pubu.id));
    await expect(failure).toBeHidden();
  });

  test('點書名，在新分頁開啟書店的商品頁', async ({ page }) => {
    const address = await openedAddress(page, bookTitles(page).first());

    expect(address.href).toBe(referred(booksByStore[readmoo.id][0].link, 'search_results'));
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

      expect(address.href).toBe(referred(booksByStore[readmoo.id][0].link, 'search_results'));
    });
  });
}

test('書的連結帶上來源，書店原本的網址不變', async ({ page, api }) => {
  const [book] = booksByStore[readmoo.id];
  const utm = 'utm_source=taiwan-ebook-lover&utm_medium=referral&utm_campaign=search_results';
  api.answers[readmoo.id] = [
    { ...book, title: '有查詢與錨點', link: 'https://books.example.com/b?id=1&q=a%20b#buy' },
    { ...book, title: '已經有來源', link: 'https://books.example.com/b?utm_source=partner' },
    { ...book, title: '不是網址', link: 'not an address' },
  ];
  await page.goto(`/searches/${api.addRecord('小王子', [readmoo.id]).id}`);

  const link = (name: string) => page.getByRole('link', { name });
  await expect(link('有查詢與錨點')).toHaveAttribute(
    'href',
    `https://books.example.com/b?id=1&q=a%20b&${utm}#buy`,
  );
  await expect(link('已經有來源')).toHaveAttribute(
    'href',
    'https://books.example.com/b?utm_source=partner',
  );
  await expect(link('不是網址')).toHaveAttribute('href', 'not an address');
});

test('所有書店都失敗時，顯示搜尋失敗而不是查無結果', async ({ page, api }) => {
  const { id, results } = api.addRecord('小王子', [readmoo.id, kobo.id]);
  for (const result of results) Object.assign(result, { isOkay: false, books: [] });
  await page.goto(`/searches/${id}`);

  await expect(page.getByText('暫時無法取得搜尋結果，請稍後再試。')).toBeVisible();
  await expect(page.getByText('查無搜尋結果')).toBeHidden();
  await page.getByRole('tab', { name: kobo.displayName }).click();
  await expect(page.getByRole('heading', { name: `${kobo.displayName} 查詢失敗` })).toBeVisible();
});

test('書店有回應但沒有書時，顯示查無結果', async ({ page, api }) => {
  const { id, results } = api.addRecord('小王子', [readmoo.id, failing.id]);
  results[0].books = [];
  await page.goto(`/searches/${id}`);

  await expect(page.getByText('查無搜尋結果')).toBeVisible();
  await expect(page.getByText('無法取得這間書店的資料，請稍後重試。')).toBeHidden();
});

test('搜尋整體失敗時提示', async ({ page, api }) => {
  api.isSearchDown = true;
  await page.goto('/');
  await searchFor(page, '小王子');

  await expect(page.getByText('暫時無法取得搜尋結果，請稍後再試。')).toBeVisible();
  await expect(bookTitles(page)).toHaveCount(0);
});

test('搜尋失敗後，用同樣的關鍵字可以再搜尋一次', async ({ page, api }) => {
  api.isSearchDown = true;
  await page.goto('/');
  await searchFor(page, '小王子');
  await expect(page.getByText('暫時無法取得搜尋結果，請稍後再試。')).toBeVisible();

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

for (const viewport of [
  { width: 992, height: 834 },
  { width: 1194, height: 834 },
  { width: 1200, height: 900 },
  { width: 834, height: 1194 },
  { width: 390, height: 844 },
]) {
  test(`很長的價格不蓋到書店名稱，也不超出畫面（寬 ${viewport.width}）`, async ({ page, api }) => {
    await page.setViewportSize(viewport);
    api.bookstores = [{ ...readmoo, id: 'playStore', displayName: 'Google Play 圖書' }];
    const { id, results } = api.addRecord('小王子');
    const [book] = booksByStore[readmoo.id];
    results[0].books = [123456, 1234567, 1234567890].map((price) => ({ ...book, price }));
    await page.goto(`/searches/${id}`);
    await expect(bookTitles(page)).toHaveCount(3);

    const books = page.getByRole('tabpanel');
    for (const [index, price] of ['NT$ 123,456', 'NT$ 1,234,567', 'NT$ 1,234,567,890'].entries()) {
      const name = await books
        .getByText('Google Play 圖書', { exact: true })
        .nth(index)
        .boundingBox();
      const amount = await books.getByText(price, { exact: true }).boundingBox();
      if (!name || !amount) throw new Error('The book misses its bookstore or its price.');
      const isBeside = name.x + name.width <= amount.x;
      const isBelow = name.y >= amount.y + amount.height || amount.y >= name.y + name.height;
      expect(isBeside || isBelow, price).toBe(true);
      expect(amount.x + amount.width).toBeLessThanOrEqual(viewport.width);
    }
  });
}

for (const width of [992, 1100, 1199, 1200, 1440]) {
  test(`價格碰到書店名稱才換行，放得下就維持一行（寬 ${width}）`, async ({ page, api }) => {
    await page.setViewportSize({ width, height: 900 });
    api.bookstores = [{ ...readmoo, id: 'playStore', displayName: 'Google Play 圖書' }, kobo];
    const { id, results } = api.addRecord('小王子');
    const [book] = booksByStore[readmoo.id];
    const prices = [1280, 12345, 99999, 123456, 1234567];
    for (const result of results) result.books = prices.map((price) => ({ ...book, price }));
    await page.goto(`/searches/${id}`);
    await expect(bookTitles(page)).toHaveCount(2 * prices.length);

    for (const { displayName } of api.bookstores) {
      for (const price of prices) {
        const row = page
          .getByRole('row')
          .filter({ hasText: displayName })
          .filter({ hasText: `NT$ ${price.toLocaleString('en')}` });
        const nameEnd = await row
          .getByText(displayName, { exact: true })
          .evaluate((name) => name.getBoundingClientRect().right);
        // How wide the price is depends on the font of the system, so the test measures it.
        const amount = await row.getByText(/^NT\$/).evaluate((element) => {
          const { left, right, height } = element.getBoundingClientRect();
          const line = element.cloneNode(true) as HTMLElement;
          line.style.cssText = 'position: absolute; white-space: nowrap';
          element.after(line);
          const oneLine = line.getBoundingClientRect();
          line.remove();
          return {
            left,
            isOneLine: height === oneLine.height,
            space: right - oneLine.width,
          };
        });
        const label = `${displayName} NT$ ${price}`;
        expect(amount.left, label).toBeGreaterThanOrEqual(nameEnd);
        // At less than 6px, the two are too close to tell them apart.
        const fits = amount.space - nameEnd >= 6;
        expect(amount.isOneLine, label).toBe(fits);
        if (displayName === kobo.displayName && price < 1e6) expect(fits, label).toBe(true);
      }
    }
  });
}

test('價格有小數時照實顯示，整數不加小數', async ({ page, api }) => {
  const { id, results } = api.addRecord('小王子', [readmoo.id]);
  const [book] = booksByStore[readmoo.id];
  results[0].books = [
    { ...book, price: 9.99, priceCurrency: 'USD' },
    { ...book, price: 9.5, priceCurrency: 'USD' },
    { ...book, price: 10, priceCurrency: 'USD' },
    { ...book, price: 1200 },
  ];
  for (const { viewport } of Object.values(layouts)) {
    await page.setViewportSize(viewport);
    await page.goto(`/searches/${id}`);
    await expect(page.getByRole('tabpanel').getByText(/^(NT)?\$ /)).toHaveText([
      '$ 9.99',
      '$ 9.50',
      '$ 10',
      'NT$ 1,200',
    ]);
  }
});

for (const layout of ['desktop', 'tablet', 'phone'] as const) {
  test(`網站還沒有圖示的書店，用通用的書店圖示${layouts[layout].label}`, async ({ page, api }) => {
    await page.setViewportSize(layouts[layout].viewport);
    const newStore = { ...readmoo, id: 'newStore', displayName: '新書店' };
    api.bookstores = [newStore, kobo];
    const { id, results } = api.addRecord('小王子');
    results[0].books = [{ ...booksByStore[readmoo.id][0], title: '測試書新' }];
    // An image without a source is the white square.
    const emptyImages = page.locator('img:not([src])');
    const genericIcon = (place: ReturnType<typeof page.locator>) =>
      place.locator('svg').first().locator('path[d^="M4 13v8h16"]');

    await page.goto(`/searches/${id}`);
    await expect(bookTitles(page)).toHaveCount(3);
    const seller = page.getByRole('tabpanel').getByText('新書店', { exact: true }).locator('..');
    await expect(genericIcon(seller)).toBeVisible();
    if (layout !== 'desktop') await bookstoreSwitcher(page).click();
    await expect(genericIcon(page.getByRole('tab', { name: '新書店' }))).toBeVisible();
    await expect(emptyImages).toHaveCount(0);

    await page.goto('/');
    await page.getByRole('button', { name: '查看支援書店' }).click();
    await expect(genericIcon(page.getByRole('link', { name: '新書店' }))).toBeVisible();
    await expect(emptyImages).toHaveCount(0);
    await page.keyboard.press('Escape');
    await homeFilterButton(page).click();
    await expect(genericIcon(page.getByRole('checkbox', { name: '新書店' }))).toBeVisible();
    await expect(emptyImages).toHaveCount(0);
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
