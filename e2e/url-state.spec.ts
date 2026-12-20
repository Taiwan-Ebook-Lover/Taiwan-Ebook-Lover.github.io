import { Page } from '@playwright/test';
import { booksByStore, failing, kobo, offline, pubu, readmoo } from './support/mockApi';
import {
  bookTitles,
  changeOrder,
  confirmButton,
  confirmFilter,
  expect,
  expectFocusBackOnFilter,
  expectHomePage,
  homeOrderButton,
  keywordInput,
  searchFor,
  test,
} from './support/test';

const defaultOrder = ['測試書甲', '測試書乙', '測試書丙', '測試書丁', '測試書戊'];
const cheapestFirst = ['測試書丙', '測試書戊', '測試書甲', '測試書丁', '測試書乙'];

const expectAddress = (page: Page, path: string) =>
  expect(page).toHaveURL((url) => url.pathname + url.search === path);

const orderSelect = (page: Page) => page.getByRole('combobox', { name: '結果排序' });

/** Opens the filter, checks which bookstores are selected, and closes it again. */
const expectSelected = async (page: Page, selected: Array<{ displayName: string }>) => {
  await page.getByRole('button', { name: '篩選書店' }).click();
  for (const store of [readmoo, kobo, pubu, failing]) {
    await expect(page.getByRole('checkbox', { name: store.displayName })).toBeChecked({
      checked: selected.includes(store),
    });
  }
  await page.keyboard.press('Escape');
  await expectFocusBackOnFilter(page);
};

test.describe('搜尋後的網址', () => {
  test('只帶紀錄的 id 與排序，重新整理與分享都還原全部設定', async ({ page, api, newVisitor }) => {
    await page.goto(
      `/searches?q=${encodeURIComponent('小王子')}&bookstores=${readmoo.id}&bookstores=${kobo.id}&order=priceAsc`,
    );
    await expectAddress(page, '/searches/e2eRecord1?order=priceAsc');

    const expectRestored = async (restored: Page) => {
      await expect(keywordInput(restored)).toHaveValue('小王子');
      await expect(orderSelect(restored)).toHaveText('價格由低至高');
      await expect(bookTitles(restored)).toHaveText([
        '測試書丙',
        '測試書甲',
        '測試書丁',
        '測試書乙',
      ]);
      await expectSelected(restored, [readmoo, kobo]);
    };
    await expectRestored(page);

    await page.reload();
    await expectRestored(page);

    const visitor = await newVisitor();
    await visitor.goto(page.url());
    await expectRestored(visitor);
    expect(api.receivedSearches).toEqual([
      { keyword: '小王子', bookstoreIds: [readmoo.id, kobo.id] },
    ]);
  });

  test('綜合排序不寫進網址', async ({ page, api }) => {
    const { id } = api.addRecord('小王子');
    await page.goto(`/searches/${id}`);

    await changeOrder(page, '綜合排序', '價格由低至高');
    await expectAddress(page, `/searches/${id}?order=priceAsc`);
    await changeOrder(page, '價格由低至高', '綜合排序');
    await expectAddress(page, `/searches/${id}`);
  });

  test('不另存在瀏覽器裡：再開首頁是預設值', async ({ page, api }) => {
    const { id } = api.addRecord('小王子', [kobo.id]);
    await page.goto(`/searches/${id}?order=priceDesc`);
    await expect(bookTitles(page)).toHaveText(['測試書丁', '測試書丙']);

    await page.goto('/');
    await expectHomePage(page);
    await expect(keywordInput(page)).toHaveValue('');
    await expect(homeOrderButton(page)).toHaveText('綜合排序');
    await expectSelected(page, [readmoo, kobo, pubu, failing]);
  });
});

test.describe('在結果頁再次搜尋', () => {
  test('換關鍵字，沿用書店篩選與排序', async ({ page, api }) => {
    const { id } = api.addRecord('小王子', [readmoo.id, kobo.id]);
    await page.goto(`/searches/${id}?order=priceDesc`);
    await expect(bookTitles(page)).toHaveCount(4);
    await searchFor(page, '哈利波特');

    await expectAddress(page, '/searches/e2eRecord2?order=priceDesc');
    await expect(bookTitles(page)).toHaveText(['測試書乙', '測試書丁', '測試書甲', '測試書丙']);
    expect(api.receivedSearches).toEqual([
      { keyword: '哈利波特', bookstoreIds: [readmoo.id, kobo.id] },
    ]);
  });

  test('改書店篩選，沿用關鍵字與排序', async ({ page, api }) => {
    const { id } = api.addRecord('小王子', [readmoo.id, kobo.id]);
    await page.goto(`/searches/${id}?order=priceDesc`);
    await page.getByRole('button', { name: '篩選書店' }).click();
    await page.getByRole('checkbox', { name: readmoo.displayName }).uncheck();
    await confirmButton(page).click();

    await expectAddress(page, '/searches/e2eRecord2?order=priceDesc');
    await expect(bookTitles(page)).toHaveText(['測試書丁', '測試書丙']);
    expect(api.receivedSearches).toEqual([{ keyword: '小王子', bookstoreIds: [kobo.id] }]);
  });

  test('搜尋過全部書店的紀錄，再次搜尋仍是全部書店', async ({ page, api }) => {
    const { id } = api.addRecord('小王子');
    await page.goto(`/searches/${id}`);
    await expectSelected(page, [readmoo, kobo, pubu, failing]);
    await searchFor(page, '哈利波特');

    await expect(page).toHaveURL(/e2eRecord2$/);
    expect(api.receivedSearches).toEqual([{ keyword: '哈利波特', bookstoreIds: [] }]);
  });

  for (const action of ['在搜尋框按 Enter', '在書店篩選按確認']) {
    test(`沒有修改時${action}，留在原本的紀錄`, async ({ page, api }) => {
      const { id } = api.addRecord('小王子', [readmoo.id, kobo.id]);
      await page.goto(`/searches/${id}?order=priceDesc`);
      await expect(bookTitles(page)).toHaveCount(4);
      const historyLength = await page.evaluate(() => history.length);

      if (action === '在搜尋框按 Enter') {
        await keywordInput(page).press('Enter');
      } else {
        await page.getByRole('button', { name: '篩選書店' }).click();
        // Undoing a change leaves nothing to search either.
        await page.getByRole('checkbox', { name: kobo.displayName }).uncheck();
        await page.getByRole('checkbox', { name: kobo.displayName }).check();
        await confirmFilter(page);
        await expect(page.getByRole('dialog')).toBeHidden();
      }

      // A search that did start would be the first one the API receives.
      await searchFor(page, '哈利波特');
      await expectAddress(page, '/searches/e2eRecord2?order=priceDesc');
      expect(api.receivedSearches.map(({ keyword }) => keyword)).toEqual(['哈利波特']);
      expect(await page.evaluate(() => history.length)).toBe(historyLength + 1);
    });
  }

  test('只有空白的關鍵字不搜尋', async ({ page, api }) => {
    const { id } = api.addRecord('小王子');
    await page.goto(`/searches/${id}`);
    await expect(bookTitles(page)).toHaveCount(5);
    await searchFor(page, '  ');
    await searchFor(page, '哈利波特');

    await expectAddress(page, '/searches/e2eRecord2');
    expect(api.receivedSearches.map(({ keyword }) => keyword)).toEqual(['哈利波特']);
  });

  test('搜尋失敗後改排序不重新搜尋，按 Enter 才重試', async ({ page, api }) => {
    const failed = page.getByText('oops！搜尋出了點問題，請稍後再試。');
    api.isSearchDown = true;
    await page.goto('/searches?q=123');
    await expect(failed).toBeVisible();
    const attempts = api.receivedSearches.length;

    await changeOrder(page, '綜合排序', '價格由低至高');
    await changeOrder(page, '價格由低至高', '價格由高至低');
    await expectAddress(page, '/searches?q=123&order=priceDesc');
    await expect(failed).toBeVisible();
    expect(api.receivedSearches).toHaveLength(attempts);

    api.isSearchDown = false;
    await keywordInput(page).press('Enter');
    await expectAddress(page, '/searches/e2eRecord1?order=priceDesc');
    expect(api.receivedSearches).toHaveLength(attempts + 1);
  });

  test('搜尋失敗後保留全部設定', async ({ page, api }) => {
    const { id } = api.addRecord('小王子', [kobo.id]);
    await page.goto(`/searches/${id}?order=priceDesc`);
    await expect(bookTitles(page)).toHaveCount(2);
    api.isSearchDown = true;
    await searchFor(page, '哈利波特');
    await expect(page.getByText('oops！搜尋出了點問題，請稍後再試。')).toBeVisible();

    await expect(keywordInput(page)).toHaveValue('哈利波特');
    await expect(orderSelect(page)).toHaveText('價格由高至低');
    await expectSelected(page, [kobo]);
  });
});

test('上一頁與下一頁切換關鍵字、書店與排序', async ({ page }) => {
  await page.goto('/');
  await searchFor(page, '小王子');
  await expect(bookTitles(page)).toHaveText(defaultOrder);
  await changeOrder(page, '綜合排序', '價格由低至高');
  await expect(bookTitles(page)).toHaveText(cheapestFirst);
  await page.getByRole('button', { name: '篩選書店' }).click();
  await page.getByRole('checkbox', { name: '全選' }).uncheck();
  await page.getByRole('checkbox', { name: kobo.displayName }).check();
  await confirmFilter(page);
  await expect(bookTitles(page)).toHaveText(['測試書丙', '測試書丁']);
  await searchFor(page, '哈利波特');
  await expect(page).toHaveURL(/e2eRecord3\?order=priceAsc$/);

  const all = [readmoo, kobo, pubu, failing];
  const steps = [
    { keyword: '小王子', order: '綜合排序', titles: defaultOrder, selected: all },
    { keyword: '小王子', order: '價格由低至高', titles: cheapestFirst, selected: all },
    {
      keyword: '小王子',
      order: '價格由低至高',
      titles: ['測試書丙', '測試書丁'],
      selected: [kobo],
    },
    {
      keyword: '哈利波特',
      order: '價格由低至高',
      titles: ['測試書丙', '測試書丁'],
      selected: [kobo],
    },
  ];
  const expectStep = async ({ keyword, order, titles, selected }: (typeof steps)[number]) => {
    await expect(keywordInput(page)).toHaveValue(keyword);
    await expect(orderSelect(page)).toHaveText(order);
    await expect(bookTitles(page)).toHaveText(titles);
    await expectSelected(page, selected);
  };

  await expectStep(steps[3]);
  for (const step of steps.slice(0, 3).reverse()) {
    await page.goBack();
    await expectStep(step);
  }
  for (const step of steps.slice(1)) {
    await page.goForward();
    await expectStep(step);
  }
  for (let count = 0; count < steps.length; count++) await page.goBack();
  await expectHomePage(page);
});

test.describe('不合法的參數回到預設', () => {
  for (const query of ['order=cheapest', 'order=', 'order=priceAsc&order=priceDesc']) {
    test(`紀錄網址帶 ?${query}`, async ({ page, api }) => {
      const { id } = api.addRecord('小王子');
      await page.goto(`/searches/${id}?${query}`);

      await expect(bookTitles(page)).toHaveText(defaultOrder);
      await expect(orderSelect(page)).toHaveText('綜合排序');
    });
  }

  for (const query of ['bookstores=&order=default', 'bookstores=doesNotExist&order=1']) {
    test(`/searches?q= 帶 &${query}`, async ({ page }) => {
      await page.goto(`/searches?q=123&${query}`);

      await expectAddress(page, '/searches/e2eRecord1');
      await expect(keywordInput(page)).toHaveValue('123');
      await expect(bookTitles(page)).toHaveText(defaultOrder);
      await expectSelected(page, [readmoo, kobo, pubu, failing]);
    });
  }

  for (const query of ['q=', 'q=%20%20', 'q=a&q=b', 'bookstores=kobo&order=priceAsc']) {
    test(`沒有可用的關鍵字時回首頁：/searches?${query}`, async ({ page }) => {
      await page.goto(`/searches?${query}`);

      await expectHomePage(page);
    });
  }
});

test.describe('舊版分享的連結', () => {
  const query = `q=${encodeURIComponent('小王子')}&bookstores[]=${readmoo.id},${kobo.id}&order=priceDesc`;

  for (const path of [`/searches?${query}`, `/search?${query}`]) {
    test(`${path.split('?')[0]} 還原關鍵字、書店與排序`, async ({ page, api }) => {
      await page.goto(path);

      await expectAddress(page, '/searches/e2eRecord1?order=priceDesc');
      await expect(keywordInput(page)).toHaveValue('小王子');
      await expect(bookTitles(page)).toHaveText([
        '測試書乙',
        '測試書丁',
        '測試書甲',
        '測試書丙',
      ]);
      await expectSelected(page, [readmoo, kobo]);
      expect(api.receivedSearches).toEqual([
        { keyword: '小王子', bookstoreIds: [readmoo.id, kobo.id] },
      ]);
    });
  }
});

test('沒有價格的書，價格升冪與降冪都排在最後', async ({ page, api }) => {
  const { id, results } = api.addRecord('小王子', [readmoo.id]);
  const [book] = booksByStore[readmoo.id];
  const prices = { 甲: -1, 乙: 300, 丙: undefined, 丁: 0, 戊: 90 };
  results[0].books = Object.entries(prices).map(([name, price]) => ({
    ...book,
    title: `測試書${name}`,
    price,
  }));

  await page.goto(`/searches/${id}?order=priceAsc`);
  await expect(bookTitles(page)).toHaveText([
    '測試書丁',
    '測試書戊',
    '測試書乙',
    '測試書甲',
    '測試書丙',
  ]);

  await changeOrder(page, '價格由低至高', '價格由高至低');
  await expect(bookTitles(page)).toHaveText([
    '測試書乙',
    '測試書戊',
    '測試書丁',
    '測試書甲',
    '測試書丙',
  ]);
});

test('等待結果時改排序，不重複搜尋，結果用新的排序', async ({ page, api }) => {
  let answer = () => {};
  const answered = new Promise<void>((resolve) => (answer = resolve));
  await page.route('**/v1/searches?*', async (route) => {
    await answered;
    await route.fallback();
  });
  await page.goto('/');
  await searchFor(page, '小王子');
  await expect(page.getByText('搜尋中')).toBeVisible();
  await changeOrder(page, '綜合排序', '價格由低至高');
  answer();

  await expect(bookTitles(page)).toHaveText(cheapestFirst);
  expect(api.receivedSearches).toHaveLength(1);
  await page.goBack();
  await expectHomePage(page);
});

test('網址裡的書店都已下線時，等待結果時的篩選是全部書店', async ({ page }) => {
  // Never answered, because the record of the search would replace the bookstores of the URL.
  await page.route('**/v1/searches?*', () => {});
  await page.goto(`/searches?q=123&bookstores=${offline.id}`);
  await expect(page.getByText('搜尋中')).toBeVisible();

  await expectSelected(page, [readmoo, kobo, pubu, failing]);
  await page.getByRole('button', { name: '篩選書店' }).click();
  await expect(page.getByRole('checkbox', { name: '全選' })).toBeChecked();
});

test.describe('手機的搜尋面板', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('按確認或點面板外面關閉：有修改才重新搜尋', async ({ page, api }) => {
    const { id } = api.addRecord('小王子');
    await page.goto(`/searches/${id}`);
    const openPanel = page.getByRole('button', { name: '打開搜尋面板' });
    const closePanel = async () => {
      await page.mouse.click(385, 400);
      await expect(page.getByRole('dialog')).toBeHidden();
    };

    await openPanel.click();
    await expect(keywordInput(page)).toHaveValue('小王子');
    await closePanel();
    await expectAddress(page, `/searches/${id}`);
    expect(api.receivedSearches).toEqual([]);

    await openPanel.click();
    await confirmButton(page).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expectAddress(page, `/searches/${id}`);
    expect(api.receivedSearches).toEqual([]);

    await openPanel.click();
    await page.getByRole('checkbox', { name: readmoo.displayName }).uncheck();
    await closePanel();
    await expect(page).toHaveURL(/e2eRecord2$/);
    expect(api.receivedSearches).toEqual([
      { keyword: '小王子', bookstoreIds: [kobo.id, pubu.id, failing.id] },
    ]);
  });
});
