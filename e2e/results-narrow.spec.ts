import type { Locator, Page } from '@playwright/test';
import { booksByStore, failing, kobo, type MockApi, pubu, readmoo } from './support/mockApi';
import { layouts } from './support/pageStates';
import {
  applyHomeFilter,
  bookstoreSwitcher,
  bookTitles,
  applyOrder,
  clickOutsideDialog,
  expect,
  expectBookstoreTabs,
  expectHomePage,
  expectResultsPage,
  expectToolsReady,
  keywordInput,
  searchFor,
  switchBookstore,
  test,
  filterSortButton,
} from './support/test';

// The results page below `lg` (#193): the tablet and the phone.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

const switcher = (page: Page) => page.getByRole('dialog', { name: '切換書店' });
const tab = (page: Page, name: string) => page.getByRole('tab', { name });

/** Opens a search of these bookstores, as a record, so that the page sends no search. */
const openRecord = async (page: Page, api: MockApi, ids: string[], query = '') => {
  const record = api.addRecord('小王子', ids);
  await page.goto(`/searches/${record.id}${query}`);
  await expect(bookTitles(page).first()).toBeVisible();
  return record;
};

/** The boxes of the parts of the first book in the list. */
const measureFirstBook = (page: Page) =>
  page
    .getByRole('tabpanel')
    .getByRole('listitem')
    .first()
    .evaluate((item) => {
      const box = (element: Element | null | undefined) => {
        if (!element) throw new Error('The book misses a part.');
        const { left, right, top, bottom } = element.getBoundingClientRect();
        return { left, right, top, bottom };
      };
      // A cover that does not load leaves a placeholder of the same size in its place.
      const cover = item.firstElementChild;
      const logo = [...item.querySelectorAll('img')].at(-1);
      return {
        cover: box(cover),
        title: box(item.querySelector('h3')),
        author: box([...item.querySelectorAll('p')].find((p) => p.textContent?.includes('測試作者'))),
        seller: box(logo?.parentElement),
        price: box([...item.querySelectorAll('span')].find((span) => /NT\$/.test(span.textContent ?? ''))),
      };
    });

for (const layout of ['tablet', 'phone'] as const) {
  const { label, viewport } = layouts[layout];

  test.describe(label, () => {
    test.use({ viewport });

    test('切換書店只改正在看的結果：不搜尋、不改網址，排序與書店選取不變', async ({
      page,
      api,
    }) => {
      const { id } = await openRecord(page, api, [readmoo.id, kobo.id, pubu.id], '?order=priceAsc');
      await expect(bookstoreSwitcher(page)).toContainText(layout === 'phone' ? '低價優先 · 已選 3 間 · 5 筆' : '全部結果');
      await page.evaluate(() => window.scrollTo(0, 200));

      await switchBookstore(page, kobo.displayName);
      await expect(bookTitles(page)).toHaveText(['測試書丙', '測試書丁']);
      await expect(bookstoreSwitcher(page)).toContainText(kobo.displayName);
      await expect(bookstoreSwitcher(page)).toBeFocused();
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
      expect(new URL(page.url()).pathname).toBe(`/searches/${id}`);
      expect(new URL(page.url()).searchParams.get('order')).toBe('priceAsc');
      expect(api.receivedSearches).toEqual([]);

      // Every bookstore of the search, with its number of books.
      await bookstoreSwitcher(page).click();
      await expectBookstoreTabs(
        page,
        layout === 'phone'
          ? [readmoo.displayName, kobo.displayName, pubu.displayName]
          : ['全部', readmoo.displayName, kobo.displayName, pubu.displayName],
      );
      await expect(tab(page, kobo.displayName)).toHaveAttribute('aria-selected', 'true');
      await expect(tab(page, readmoo.displayName)).toContainText('2 筆');
      await expect(tab(page, failing.displayName)).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expect(switcher(page)).toBeHidden();
    });

    test('結果項目：封面在左，書名與作者、書店與價格', async ({ page, api }) => {
      await openRecord(page, api, [readmoo.id]);
      const { cover, title, author, seller, price } = await measureFirstBook(page);

      expect(cover.right).toBeLessThan(title.left);
      expect(author.top).toBeGreaterThanOrEqual(title.bottom - 1);
      expect(seller.top).toBeGreaterThanOrEqual(author.bottom - 1);
      expect(seller.left).toBeCloseTo(author.left, 0);
      if (layout === 'phone') {
        // The price is on the line of the bookstore, at the right end.
        expect(price.top).toBeGreaterThanOrEqual(author.bottom - 1);
        expect(price.left).toBeGreaterThan(seller.right);
        expect(price.right).toBeCloseTo(viewport.width - 17, 0);
      } else {
        // The price is in a column of its own, right of the title.
        expect(price.left).toBeGreaterThan(title.right);
        expect(price.right).toBeCloseTo(viewport.width - 26, 0);
        expect(price.top).toBeLessThan(seller.top);
      }
    });

    test('點 Logo 回首頁', async ({ page, api }) => {
      await openRecord(page, api, [readmoo.id]);
      await page.getByRole('link', { name: '回首頁' }).click();
      await expectHomePage(page);
    });

    test('在頁首或底部的搜尋欄換關鍵字再搜尋', async ({ page, api }) => {
      await openRecord(page, api, [readmoo.id]);
      await keywordInput(page).fill('哈利波特');
      await keywordInput(page).press('Enter');
      await expect.poll(() => api.receivedSearches.map(({ keyword }) => keyword)).toEqual(['哈利波特']);
      await expect(bookTitles(page)).toHaveCount(2);
    });
  });
}

test.describe('平板直向的切換書店', () => {
  test.use({ viewport: layouts.tablet.viewport });

  test('從頁首的書店名稱打開，在左上方，Esc 或點外面關閉', async ({ page, api }) => {
    await openRecord(page, api, [readmoo.id, kobo.id]);
    const name = bookstoreSwitcher(page);

    await name.click();
    await expect(tab(page, '全部')).toBeFocused();
    const box = await switcher(page).boundingBox();
    expect(box?.x).toBeCloseTo(56, 0);
    expect(box?.y).toBeCloseTo(73, 0);
    await page.keyboard.press('Escape');
    await expect(switcher(page)).toBeHidden();
    await expect(name).toBeFocused();

    await name.click();
    await expect(tab(page, '全部')).toBeFocused();
    await clickOutsideDialog(page);
  });
});

test.describe('手機的切換書店', () => {
  test.use({ viewport: layouts.phone.viewport });

  test('底部面板是對話框：焦點留在裡面，Esc、關閉或點外面關閉，焦點回到副標', async ({
    page,
    api,
  }) => {
    await openRecord(page, api, [readmoo.id, kobo.id, failing.id]);
    const subtitle = bookstoreSwitcher(page);

    for (const close of ['Esc', '關閉', '外面'] as const) {
      await subtitle.click();
      const sheet = switcher(page);
      await expect(sheet).toBeVisible();
      // The rest of the page is hidden from screen readers while the sheet is open.
      await expect(page.getByRole('link', { name: '回首頁' })).toHaveCount(0);
      // The search has three of the bookstores, as in `limited` of the prototype.
      await expect(sheet).toHaveAccessibleDescription('已選 3 間書店');
      // The bookstore with the most books gets the focus first.
      await expect(tab(page, readmoo.displayName)).toBeFocused();
      // At the bottom of the window, above its safe area.
      const box = await sheet.boundingBox();
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeCloseTo(844 - 14, 0);

      // The Tab key goes around in the sheet.
      const visited = new Set<string>();
      for (let presses = 0; presses < 4; presses++) {
        await page.keyboard.press('Tab');
        await expect(sheet.locator(':focus')).toHaveCount(1);
        visited.add(await page.evaluate(() => document.activeElement?.textContent ?? ''));
      }
      expect(visited).toEqual(new Set([readmoo.displayName + ' 2 筆', '查看全部結果', '']));

      if (close === 'Esc') await page.keyboard.press('Escape');
      if (close === '關閉') await sheet.getByRole('button', { name: '關閉' }).click();
      if (close === '外面') await clickOutsideDialog(page);
      await expect(sheet).toBeHidden();
      await expect(subtitle).toBeFocused();
    }
    expect(api.receivedSearches).toEqual([]);
  });

  test('查看全部結果回到這次範圍內的全部結果', async ({ page, api }) => {
    await openRecord(page, api, [readmoo.id, kobo.id]);
    await switchBookstore(page, readmoo.displayName);
    await expect(bookTitles(page)).toHaveText(booksByStore[readmoo.id].map(({ title }) => title));
    await expect(bookstoreSwitcher(page)).toContainText(`${readmoo.displayName} · 2 筆`);

    await bookstoreSwitcher(page).click();
    await expect(tab(page, readmoo.displayName)).toBeFocused();
    await switcher(page).getByRole('button', { name: '查看全部結果' }).click();
    await expect(switcher(page)).toBeHidden();
    await expect(bookTitles(page)).toHaveCount(4);
    await expect(bookstoreSwitcher(page)).toContainText('已選 2 間 · 4 筆');
    expect(api.receivedSearches).toEqual([]);
  });

  test('失敗的書店只顯示名稱，選了說明那家查詢失敗', async ({ page, api }) => {
    await openRecord(page, api, [readmoo.id, failing.id]);
    await switchBookstore(page, failing.displayName);
    await expect(bookstoreSwitcher(page)).toHaveText(`切換書店：${failing.displayName}`);
    await expect(page.getByRole('heading', { name: `${failing.displayName} 查詢失敗` })).toBeVisible();
  });
});

/** How far a press reaches the element, from its middle: its size to a finger, not to the eye. */
const pressSize = (target: Locator) =>
  target.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    const middle = { x: x + width / 2, y: y + height / 2 };
    const reach = (stepX: number, stepY: number) => {
      let steps = 0;
      while (
        element.contains(
          document.elementFromPoint(middle.x + stepX * (steps + 1), middle.y + stepY * (steps + 1)),
        )
      ) {
        steps++;
      }
      return steps;
    };
    return { width: reach(-1, 0) + reach(1, 0), height: reach(0, -1) + reach(0, 1) };
  });

// WCAG 2.2, 2.5.8.
const expectPressSize = async (target: Locator) => {
  const { width, height } = await pressSize(target);
  expect(width).toBeGreaterThanOrEqual(24);
  expect(height).toBeGreaterThanOrEqual(24);
};

test('手機的切換書店，可點範圍至少 24×24px，按在文字外緣也打得開', async ({ page, api }) => {
  await page.setViewportSize(layouts.phone.viewport);
  await openRecord(page, api, []);
  await expectPressSize(bookstoreSwitcher(page));
  const box = await bookstoreSwitcher(page).boundingBox();
  if (!box) throw new Error('The switcher is not on the page.');
  await page.mouse.click(box.x + 10, box.y + box.height + 3);
  await expect(switcher(page)).toBeVisible();
});

for (const { label, viewport } of Object.values(layouts)) {
  test(`搜尋欄的清除鈕，可點範圍至少 24×24px${label}`, async ({ page, api }) => {
    await page.setViewportSize(viewport);
    await openRecord(page, api, []);
    await keywordInput(page).click();
    await expectPressSize(page.getByRole('button', { name: '清除' }));
  });
}

test.describe('手機的底部工具列', () => {
  test.use({ viewport: layouts.phone.viewport });

  test('捲動後回到頁首在左下，右側保留搜尋與篩選；放大鏡打開搜尋欄', async ({ page, api }) => {
    const { id, results } = api.addRecord('小王子', [readmoo.id]);
    const [book] = booksByStore[readmoo.id];
    results[0].books = Array.from({ length: 30 }, (_, index) => ({ ...book, title: `測試書 ${index}` }));
    await page.goto(`/searches/${id}`);
    await expect(bookTitles(page)).toHaveCount(30);
    const backToTop = page.getByRole('button', { name: '回到頁首' });
    const options = filterSortButton(page);
    const magnifier = page.getByRole('button', { name: '搜尋', exact: true });
    await expect(backToTop).toBeHidden();
    await expect(keywordInput(page)).toBeVisible();

    await page.evaluate(() => window.scrollTo(0, 1500));
    await expect(backToTop).toBeVisible();
    await expect(keywordInput(page)).toBeHidden();
    const [top, search, filter] = await Promise.all(
      [backToTop, magnifier, options].map(async (button) => (await button.boundingBox()) ?? { x: 0, y: 0 }),
    );
    expect(top.x).toBeCloseTo(17, 0);
    expect(search.x).toBeGreaterThan(195);
    expect(filter.x).toBeGreaterThan(search.x);
    expect(top.y).toBeCloseTo(filter.y, 0);
    // The header stays at the top.
    await expect(page.getByRole('link', { name: '回首頁' })).toBeInViewport();

    await magnifier.click();
    await expect(keywordInput(page)).toBeFocused();
    await expect(keywordInput(page)).toHaveValue('小王子');
    await expect(backToTop).toBeHidden();
    await page.getByRole('button', { name: '取消' }).click();
    await expect(magnifier).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(1500);
    expect(api.receivedSearches).toEqual([]);
  });

  test('底部工具列與切換書店不被安全區遮住', async ({ page, api }) => {
    await openRecord(page, api, [readmoo.id, kobo.id]);
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 34 } });

    const options = filterSortButton(page);
    await expect
      .poll(async () => {
        const box = await options.boundingBox();
        return (box?.y ?? 0) + (box?.height ?? 0);
      })
      .toBeCloseTo(844 - 34 - 24, 0);

    await bookstoreSwitcher(page).click();
    const box = await switcher(page).boundingBox();
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeCloseTo(844 - 34 - 14, 0);
  });

  test('最後一本書捲得到工具列上方', async ({ page, api }) => {
    await openRecord(page, api, [readmoo.id, kobo.id]);
    // The button takes the place of its placeholder once the menus load.
    await expectToolsReady(page);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const last = await bookTitles(page).last().boundingBox();
    const bar = await filterSortButton(page).boundingBox();
    expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThan(bar?.y ?? 0);
  });
});

test('平板與手機的結果列與書架都不用霧面玻璃', async ({ page, api }) => {
  for (const { viewport } of [layouts.tablet, layouts.phone]) {
    await page.setViewportSize(viewport);
    await openRecord(page, api, [readmoo.id, kobo.id]);
    const blurred = await page.evaluate(
      () =>
        [...document.querySelectorAll('main, main *')].filter(
          (element) => getComputedStyle(element).backdropFilter !== 'none',
        ).length,
    );
    expect(blurred).toBe(0);
  }
});

test('手機的書架照片等結果畫出來後才下載', async ({ page, api }) => {
  await page.setViewportSize(layouts.phone.viewport);
  const requests: string[] = [];
  page.on('request', (request) => {
    if (/shelf-(dark|light)[^/]*\.(avif|webp)$/.test(request.url())) requests.push(request.url());
    if (/books\.example\.com/.test(request.url())) requests.push('cover');
  });
  await openRecord(page, api, [readmoo.id]);
  await expect.poll(() => requests.filter((url) => url !== 'cover')).toHaveLength(1);
  // The covers come with the results, before the photo.
  expect(requests.indexOf('cover')).toBeLessThan(requests.findIndex((url) => url !== 'cover'));
});

test.describe('手機的篩選鈕：不是看全部就是綠色（#210）', () => {
  test.use({
    viewport: layouts.phone.viewport,
    colorScheme: 'light',
    contextOptions: { reducedMotion: 'no-preference' },
  });

  /** The green of the prototype: #006757 in the light look. */
  const isGreen = (page: Page) =>
    filterSortButton(page).evaluate((button) =>
      getComputedStyle(button).backgroundImage.includes('rgb(0, 103, 87)'),
    );

  test('看單一書店是綠色，回到全部書店就不是', async ({ page, api }) => {
    await openRecord(page, api, []);
    await expectToolsReady(page);
    await expect.poll(() => isGreen(page)).toBe(false);

    await switchBookstore(page, pubu.displayName);
    await expect.poll(() => isGreen(page)).toBe(true);

    await bookstoreSwitcher(page).click();
    await switcher(page).getByRole('button', { name: '查看全部結果' }).click();
    await expect(switcher(page)).toBeHidden();
    await expect.poll(() => isGreen(page)).toBe(false);
  });

  test('排序不是綜合排序就是綠色，改回綜合排序就不是', async ({ page, api }) => {
    await openRecord(page, api, []);
    await expectToolsReady(page);

    await applyOrder(page, '價格由低至高');
    await expect.poll(() => isGreen(page)).toBe(true);

    await applyOrder(page, '綜合排序');
    await expect.poll(() => isGreen(page)).toBe(false);
  });

  test('首頁只選一家書店搜尋，到了結果頁仍是綠色；全選搜尋則不是', async ({ page }) => {
    await page.goto('/');
    await applyHomeFilter(page, [pubu.displayName]);
    await searchFor(page, '小王子');
    await expectResultsPage(page);
    await expect.poll(() => isGreen(page)).toBe(true);

    await page.getByRole('link', { name: '回首頁' }).click();
    await expectHomePage(page);
    await applyHomeFilter(page, 'all');
    await searchFor(page, '小王子');
    await expectResultsPage(page);
    await expect.poll(() => isGreen(page)).toBe(false);
  });
});

test('手機的玻璃和寬版用同一組值：搜尋欄如工具列，切換書店如浮層（#210）', async ({
  page,
  api,
}) => {
  const glassOf = (element: ReturnType<Page['getByRole']>) =>
    element.evaluate((node) => {
      const style = getComputedStyle(node);
      return {
        border: style.borderColor,
        borderTop: style.borderTopColor,
        shadow: style.boxShadow,
        blur: style.backdropFilter,
        fill: style.backgroundImage,
      };
    });

  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await openRecord(page, api, [readmoo.id, kobo.id]);
  const wideField = await glassOf(page.getByRole('search'));
  await page.getByRole('button', { name: '書店側欄' }).click();
  await bookstoreSwitcher(page).click();
  const widePopover = await glassOf(switcher(page));
  await page.keyboard.press('Escape');

  await page.setViewportSize(layouts.phone.viewport);
  await expect(bookstoreSwitcher(page)).toContainText('已選 2 間');
  const phoneField = await glassOf(page.getByRole('search'));
  await bookstoreSwitcher(page).click();
  const phoneSheet = await glassOf(switcher(page));

  expect(phoneField).toEqual(wideField);
  expect(phoneSheet).toEqual(widePopover);
});
