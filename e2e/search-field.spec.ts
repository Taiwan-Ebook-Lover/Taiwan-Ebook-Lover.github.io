import type { Page } from '@playwright/test';
import { booksByStore, failing, kobo, type MockApi, readmoo } from './support/mockApi';
import {
  bookTitles,
  expect,
  expectResultsPage,
  keywordInput,
  switchBookstore,
  test,
  filterSortButton,
} from './support/test';

// The search field of the results page (#195): editing the keyword, 取消 and Esc, and sending it,
// in the four sizes of the prototype (docs/redesign-spec.md 2.2, 4.1, and the paths B and F of 5).

const sizes = {
  desktop: { label: '桌面', viewport: { width: 1440, height: 900 } },
  landscape: { label: '平板橫向', viewport: { width: 1194, height: 834 } },
  tablet: { label: '平板直向', viewport: { width: 834, height: 1194 } },
  phone: { label: '手機', viewport: { width: 390, height: 844 } },
};

type Size = keyof typeof sizes;

const cancelButton = (page: Page) => page.getByRole('button', { name: '取消' });
const clearButton = (page: Page) => page.getByRole('button', { name: '清除' });
const magnifier = (page: Page) => page.getByRole('button', { name: '搜尋', exact: true });
const filterTool = (page: Page) =>
  filterSortButton(page);
const loadingMessage = (page: Page) => page.getByText('正在查詢各書店的電子書與價格。');
const scrollTop = (page: Page) => page.evaluate(() => window.scrollY);

/** A search of two bookstores, with enough books in 樂天 kobo to scroll. Sends no search. */
const openRecord = async (page: Page, api: MockApi) => {
  const { id, results } = api.addRecord('小王子', [readmoo.id, kobo.id]);
  const [book] = booksByStore[kobo.id];
  results[1].books = Array.from({ length: 30 }, (_, index) => ({
    ...book,
    title: `測試書 ${index}`,
  }));
  await page.goto(`/searches/${id}`);
  await expectResultsPage(page);
};

const lookAt = async (page: Page, size: Size, name: string) => {
  if (size === 'desktop' || size === 'landscape') {
    await page.getByRole('tab', { name: new RegExp(`^${name}`) }).click();
  } else {
    await switchBookstore(page, name);
  }
  await expect(bookTitles(page)).toHaveCount(30);
};

/** Lets the page handle what has happened, before a check that nothing changed. */
const nextFrames = (page: Page) =>
  page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );

/** Scrolls the page. A phone shows the magnifier in place of the field then. */
const scrollPage = async (page: Page, top: number) => {
  await page.evaluate((to) => window.scrollTo({ top: to, behavior: 'instant' }), top);
  await expect.poll(() => scrollTop(page)).toBe(top);
  if ((page.viewportSize()?.width ?? 0) < 768) await expect(magnifier(page)).toBeVisible();
};

/** `focus`: a press on the field, or on the magnifier of a phone that is scrolled. */
const startEditing = async (page: Page) => {
  if (await magnifier(page).isVisible()) await magnifier(page).click();
  else await keywordInput(page).click();
  await expect(cancelButton(page)).toBeVisible();
};

const expectSelected = (page: Page, keyword: string) =>
  expect
    .poll(() =>
      keywordInput(page).evaluate((input: HTMLInputElement) =>
        input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0),
      ),
    )
    .toBe(keyword);

/** What the page shows of the keyword that was sent: the field, or the header of a phone. */
const expectSentKeyword = async (page: Page, size: Size, keyword: string) => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`「${keyword}」的搜尋結果`);
  if (size === 'phone') {
    await expect(page.getByRole('banner')).toContainText(keyword);
    // Once the page is scrolled, the field is the magnifier.
    if (await keywordInput(page).count()) await expect(keywordInput(page)).toHaveValue('');
  } else {
    await expect(keywordInput(page)).toHaveValue(keyword);
  }
};

for (const [size, { label, viewport }] of Object.entries(sizes) as Array<
  [Size, (typeof sizes)[Size]]
>) {
  test.describe(label, () => {
    test.use({ viewport });

    test('點搜尋欄選取原詞；編輯時藏起其他工具，出現取消', async ({ page, api }) => {
      await openRecord(page, api);
      await expect(filterTool(page)).toBeVisible();

      await startEditing(page);
      await expect(keywordInput(page)).toBeFocused();
      await expect(keywordInput(page)).toHaveValue('小王子');
      await expectSelected(page, '小王子');
      await expect(clearButton(page)).toBeVisible();
      await expect(filterTool(page)).toBeHidden();
      await expect(page.getByRole('button', { name: '回到頁首' })).toBeHidden();
      if (size === 'phone') {
        // The guide takes the place of the page, and the field is at the bottom.
        await expect(page.getByRole('heading', { name: '搜尋', exact: true })).toBeVisible();
        await expect(page.getByText('輸入書名或 ISBN，按鍵盤的「搜尋」送出。')).toBeVisible();
        await expect(bookTitles(page).first()).toBeHidden();
      }
      expect(api.receivedSearches).toEqual([]);
    });

    for (const way of ['取消', 'Esc'] as const) {
      test(`捲動、編輯、清空、輸入後按${way}：不查詢，還原關鍵字、正在看的書店與捲動位置`, async ({
        page,
        api,
      }) => {
        await openRecord(page, api);
        await lookAt(page, size, kobo.displayName);
        await scrollPage(page, 1500);

        await startEditing(page);
        await clearButton(page).click();
        // `clear`: only the draft is empty, and the focus stays in the field.
        await expect(keywordInput(page)).toHaveValue('');
        await expect(keywordInput(page)).toBeFocused();
        await expect(clearButton(page)).toBeHidden();
        await expect(keywordInput(page)).toHaveAttribute('placeholder', '書名或 ISBN');
        await page.keyboard.type('哈利波特');
        await expect(keywordInput(page)).toHaveValue('哈利波特');

        if (way === '取消') await cancelButton(page).click();
        else await page.keyboard.press('Escape');

        await expect(cancelButton(page)).toBeHidden();
        await expectSentKeyword(page, size, '小王子');
        await expect(bookTitles(page)).toHaveCount(30);
        await expect(page.getByRole('heading', { level: 2 }).first()).toContainText(
          kobo.displayName,
        );
        await expect.poll(() => scrollTop(page)).toBe(1500);
        await expect(filterTool(page)).toBeVisible();
        if (size === 'phone') {
          await expect(magnifier(page)).toBeVisible();
        } else if (way === 'Esc') {
          // With a keyboard, the focus stays in the field, after the keyword, ready to edit it again.
          await expect(keywordInput(page)).toBeFocused();
          await page.keyboard.type('X');
          await expect(keywordInput(page)).toHaveValue('小王子X');
        } else {
          await expect(keywordInput(page)).not.toBeFocused();
        }
        expect(api.receivedSearches).toEqual([]);
      });
    }

    test('送出新的關鍵字：只查詢一次，收起編輯，新清單從頂端顯示', async ({ page, api }) => {
      await openRecord(page, api);
      await lookAt(page, size, kobo.displayName);
      await scrollPage(page, 1500);
      await startEditing(page);
      await page.keyboard.type('哈利波特');
      await page.keyboard.press('Enter');

      await expect
        .poll(() => api.receivedSearches.map(({ keyword }) => keyword))
        .toEqual(['哈利波特']);
      await expect(page).toHaveURL(/\/searches\/e2eRecord2$/);
      await expect(cancelButton(page)).toBeHidden();
      await expectSentKeyword(page, size, '哈利波特');
      // A new search shows all of its bookstores, from the top.
      await expect(page.getByRole('heading', { level: 2 }).first()).toContainText(
        size === 'phone' ? '已選 2 間' : '全部',
      );
      await expect.poll(() => scrollTop(page)).toBe(0);
      if (size === 'phone') await expect(keywordInput(page)).not.toBeFocused();
    });

    test('送出沒改的關鍵字不查詢，回到原本的位置；空白的不送出', async ({ page, api }) => {
      await openRecord(page, api);
      await lookAt(page, size, kobo.displayName);
      await scrollPage(page, 1500);

      await startEditing(page);
      await clearButton(page).click();
      await page.keyboard.type('   ');
      await page.keyboard.press('Enter');
      // Nothing to search: the field stays open.
      await expect(cancelButton(page)).toBeVisible();
      await expect(keywordInput(page)).toHaveValue('   ');

      await keywordInput(page).fill('小王子');
      await page.keyboard.press('Enter');
      await expect(cancelButton(page)).toBeHidden();
      await expect.poll(() => scrollTop(page)).toBe(1500);
      await expect(bookTitles(page)).toHaveCount(30);
      expect(api.receivedSearches).toEqual([]);
    });

    test('關鍵字只多了前後的空白時不查詢，搜尋欄回到送出的關鍵字；新的關鍵字去掉空白再送出', async ({
      page,
      api,
    }) => {
      await openRecord(page, api);
      await startEditing(page);
      await keywordInput(page).fill(' 小王子  ');
      await page.keyboard.press('Enter');
      await expect(cancelButton(page)).toBeHidden();
      await expect(bookTitles(page)).toHaveCount(32);
      expect(api.receivedSearches).toEqual([]);

      await startEditing(page);
      await expect(keywordInput(page)).toHaveValue('小王子');
      await keywordInput(page).fill('  哈利波特 ');
      await page.keyboard.press('Enter');
      await expect(bookTitles(page)).toHaveCount(4);
      expect(api.receivedSearches.map(({ keyword }) => keyword)).toEqual(['哈利波特']);
    });

    test('輸入法組字中按 Enter 不送出，組字結束後才送出', async ({ page, api }) => {
      await openRecord(page, api);
      await startEditing(page);
      const session = await page.context().newCDPSession(page);
      await session.send('Input.imeSetComposition', {
        text: 'ㄏㄚ',
        selectionStart: 2,
        selectionEnd: 2,
      });
      await page.keyboard.press('Enter');
      await nextFrames(page);
      await expect(cancelButton(page)).toBeVisible();

      await session.send('Input.insertText', { text: '哈' });
      await expect(keywordInput(page)).toHaveValue('哈');
      await page.keyboard.press('Enter');
      // The Enter during the composition sent nothing.
      await expect.poll(() => api.receivedSearches.map(({ keyword }) => keyword)).toEqual(['哈']);
    });

    test('送出 A 後馬上送出 B，A 較晚回來時只顯示 B', async ({ page, api }) => {
      const answers: Array<{ keyword: string; answer: () => void }> = [];
      await page.route('**/v1/searches?*', async (route) => {
        const keyword = new URL(route.request().url()).searchParams.get('q') ?? '';
        await new Promise<void>((resolve) => answers.push({ keyword, answer: resolve }));
        await route.fallback();
      });
      await openRecord(page, api);

      for (const keyword of ['哈利波特', '魔戒']) {
        await startEditing(page);
        await page.keyboard.type(keyword);
        await page.keyboard.press('Enter');
        await expect(loadingMessage(page)).toBeVisible();
      }
      await expect.poll(() => answers.map(({ keyword }) => keyword)).toEqual(['哈利波特', '魔戒']);
      answers[1].answer();
      await expectSentKeyword(page, size, '魔戒');
      await expect(bookTitles(page)).toHaveCount(4);
      const lateAnswer = page.waitForResponse(/\/v1\/searches\?q=%E5%93%88/);
      answers[0].answer();
      await lateAnswer;
      await nextFrames(page);
      await expectSentKeyword(page, size, '魔戒');
      await expect(page).toHaveURL(/\/searches\/e2eRecord2$/);
      await expect(bookTitles(page)).toHaveCount(4);
      await expect(loadingMessage(page)).toBeHidden();
    });

    test('查詢中也能編輯：取消不查詢、仍在等原本的搜尋；送出新詞只採用新詞', async ({ page }) => {
      const answers: Array<() => void> = [];
      await page.route('**/v1/searches?*', async (route) => {
        await new Promise<void>((resolve) => answers.push(resolve));
        await route.fallback();
      });
      await page.goto('/searches?q=小王子');
      await expect(loadingMessage(page)).toBeVisible();
      await expect.poll(() => answers.length).toBe(1);
      if (size === 'phone') {
        await expect(keywordInput(page)).toHaveAttribute('placeholder', '搜尋書名或 ISBN');
        await expect(keywordInput(page)).toHaveValue('');
      }

      await startEditing(page);
      await expect(keywordInput(page)).toHaveValue('小王子');
      await expectSelected(page, '小王子');
      await page.keyboard.type('哈利');
      await cancelButton(page).click();
      await expect(cancelButton(page)).toBeHidden();
      await expect(loadingMessage(page)).toBeVisible();
      await nextFrames(page);
      expect(answers).toHaveLength(1);
      if (size !== 'phone') await expect(keywordInput(page)).toHaveValue('小王子');

      await startEditing(page);
      await page.keyboard.type('哈利波特');
      await page.keyboard.press('Enter');
      await expect.poll(() => answers.length).toBe(2);
      answers[1]();
      await expectSentKeyword(page, size, '哈利波特');
      answers[0]();
      await expect(bookTitles(page).first()).toBeVisible();
      await nextFrames(page);
      await expectSentKeyword(page, size, '哈利波特');
      await expect(loadingMessage(page)).toBeHidden();
    });

    test('查無結果的「修改搜尋條件」進入編輯並選取原詞，取消後回到查無結果', async ({
      page,
      api,
    }) => {
      const { id, results } = api.addRecord('小王子', [readmoo.id, kobo.id]);
      for (const result of results) result.books = [];
      await page.goto(`/searches/${id}`);
      const message = page.getByRole('heading', { name: '查無搜尋結果' });
      await expect(message).toBeVisible();

      await page.getByRole('button', { name: '修改搜尋條件' }).click();
      await expect(cancelButton(page)).toBeVisible();
      await expect(keywordInput(page)).toBeFocused();
      await expect(keywordInput(page)).toHaveValue('小王子');
      await expectSelected(page, '小王子');
      await expect(filterTool(page)).toBeHidden();
      if (size === 'phone') await expect(message).toBeHidden();
      await page.keyboard.type('哈利');

      await cancelButton(page).click();
      await expect(cancelButton(page)).toBeHidden();
      await expect(message).toBeVisible();
      await expect(page.getByRole('button', { name: '修改搜尋條件' })).toBeVisible();
      await expectSentKeyword(page, size, '小王子');
      expect(api.receivedSearches).toEqual([]);
    });

    test('部分失敗時點搜尋：取消後結果與失敗的提示都在，不查詢', async ({ page, api }) => {
      const { id } = api.addRecord('小王子', [readmoo.id, failing.id]);
      await page.goto(`/searches/${id}`);
      await expectResultsPage(page);
      const notice = page.getByText('1 間書店查詢失敗，僅顯示已取得的結果。');
      await expect(notice).toBeVisible();

      await startEditing(page);
      await expectSelected(page, '小王子');
      await page.keyboard.type('哈利');
      await cancelButton(page).click();

      await expect(cancelButton(page)).toBeHidden();
      await expect(notice).toBeVisible();
      await expect(bookTitles(page)).toHaveCount(2);
      await expectSentKeyword(page, size, '小王子');
      expect(api.receivedSearches).toEqual([]);
    });

    test('⌘ K（Windows 是 Ctrl K）聚焦搜尋欄並選取原詞', async ({ page, api }) => {
      await openRecord(page, api);
      await page.evaluate(() => {
        document.querySelector('h1')?.focus({ preventScroll: true });
        window.scrollTo({ top: 1500, behavior: 'instant' });
      });

      await page.keyboard.press('ControlOrMeta+k');
      await expect(keywordInput(page)).toBeFocused();
      await expect(cancelButton(page)).toBeVisible();
      await expectSelected(page, '小王子');

      // Again while the field is edited: the keyword is selected again.
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ControlOrMeta+k');
      await expectSelected(page, '小王子');

      await page.keyboard.press('Escape');
      await expect(cancelButton(page)).toBeHidden();
      await expect.poll(() => scrollTop(page)).toBe(1500);
      expect(api.receivedSearches).toEqual([]);
    });
  });
}

test.describe('深色編輯中的搜尋欄', () => {
  test.use({ colorScheme: 'dark' });

  // The prototype: `.editing .field{border-color:#83e9d5;box-shadow:0 0 0 3px #20bfab45,…}` on the
  // wide and tablet toolbars; the field of a phone keeps its border.
  for (const size of ['desktop', 'landscape', 'tablet', 'phone'] as const) {
    test(`${sizes[size].label}${size === 'phone' ? '沒有' : '有'}青綠色的框`, async ({
      page,
      api,
    }) => {
      await page.setViewportSize(sizes[size].viewport);
      await openRecord(page, api);
      const look = () =>
        page.getByRole('search').evaluate((form) => {
          const style = getComputedStyle(form);
          return { border: style.borderTopColor, shadow: style.boxShadow };
        });
      const idle = await look();
      expect(idle.border).not.toBe('rgb(131, 233, 213)');

      await startEditing(page);
      const edited = await look();
      if (size === 'phone') {
        expect(edited.border).toBe(idle.border);
      } else {
        expect(edited.border).toBe('rgb(131, 233, 213)');
        expect(edited.shadow).toContain('rgba(32, 191, 171, 0.27) 0px 0px 0px 3px');
      }
    });
  }
});

test.describe('桌面的按鍵提示', () => {
  test.use({ viewport: sizes.desktop.viewport });

  test('平常顯示 ⌘ K，編輯時顯示 ↵，按 ↵ 送出', async ({ page, api }) => {
    await openRecord(page, api);
    const banner = page.getByRole('banner');
    await expect(banner.getByText(/^(⌘|Ctrl) K$/)).toBeVisible();
    await expect(keywordInput(page)).toHaveAttribute('aria-keyshortcuts', /^(Meta|Control)\+K$/);

    await startEditing(page);
    await expect(banner.getByText(/^(⌘|Ctrl) K$/)).toBeHidden();
    await page.keyboard.type('哈利波特');
    await page.getByRole('button', { name: '搜尋', exact: true }).click();
    await expect
      .poll(() => api.receivedSearches.map(({ keyword }) => keyword))
      .toEqual(['哈利波特']);
  });

  test('Tab 只把焦點移到搜尋欄，工具仍在；開始打字才進入編輯，點別處離開編輯但保留草稿', async ({
    page,
    api,
  }) => {
    await openRecord(page, api);
    await keywordInput(page).focus();
    await expect(filterTool(page)).toBeVisible();
    await expect(cancelButton(page)).toBeHidden();

    await page.keyboard.type('哈利');
    await expect(cancelButton(page)).toBeVisible();
    await expect(filterTool(page)).toBeHidden();

    await page.getByRole('tab', { name: /^全部/ }).click();
    await expect(cancelButton(page)).toBeHidden();
    await expect(filterTool(page)).toBeVisible();
    // The field focused by a script has the cursor after the keyword, where the typing goes.
    await expect(keywordInput(page)).toHaveValue('小王子哈利');
    expect(api.receivedSearches).toEqual([]);
  });

  test('編輯時結果變暗如原型；提高對比時不變暗，維持 WCAG AA', async ({ page, api }) => {
    const opacity = () => page.getByRole('main').evaluate((main) => getComputedStyle(main).opacity);
    await openRecord(page, api);
    await startEditing(page);
    expect(await opacity()).toBe('0.55');
    await page.emulateMedia({ contrast: 'more' });
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'more');
    expect(await opacity()).toBe('1');
  });

  test('平板直向不顯示按鍵提示', async ({ page, api }) => {
    await page.setViewportSize(sizes.tablet.viewport);
    await openRecord(page, api);
    await expect(page.getByText(/^(⌘|Ctrl) K$/)).toBeHidden();
    await startEditing(page);
    await expect(page.getByRole('button', { name: '搜尋', exact: true })).toHaveCount(0);
  });
});

test.describe('手機的搜尋欄', () => {
  test.use({ viewport: sizes.phone.viewport });

  test('平常顯示提示「搜尋書名或 ISBN」，關鍵字在頁首', async ({ page, api }) => {
    await openRecord(page, api);
    await expect(keywordInput(page)).toHaveValue('');
    await expect(keywordInput(page)).toHaveAttribute('placeholder', '搜尋書名或 ISBN');
    await expect(page.getByRole('banner')).toContainText('小王子');
  });

  test('分享連結失效時，底部欄也顯示「搜尋書名或 ISBN」', async ({ page }) => {
    await page.clock.install();
    await page.goto('/searches/unknown');
    await expect(async () => {
      await page.clock.fastForward(5000);
      await expect(page.getByText('找不到這筆搜尋紀錄')).toBeVisible({ timeout: 100 });
    }).toPass();
    await expect(keywordInput(page)).toHaveAttribute('placeholder', '搜尋書名或 ISBN');
    await expect(keywordInput(page)).toHaveValue('');
  });

  test('編輯時搜尋欄在系統鍵盤上方', async ({ page, api }) => {
    // The keyboard of the system shrinks the visual viewport; Chromium on a desktop has none.
    await page.addInitScript(() => {
      const viewport = new EventTarget();
      let height = window.innerHeight;
      Object.defineProperties(viewport, {
        height: { get: () => height },
        width: { get: () => window.innerWidth },
        offsetTop: { get: () => 0 },
        offsetLeft: { get: () => 0 },
        scale: { get: () => 1 },
      });
      Object.defineProperty(window, 'visualViewport', { value: viewport });
      Object.assign(window, {
        showKeyboard: (keyboard: number) => {
          height = window.innerHeight - keyboard;
          viewport.dispatchEvent(new Event('resize'));
        },
      });
    });
    await openRecord(page, api);
    await startEditing(page);
    await page.evaluate(() =>
      (Reflect.get(window, 'showKeyboard') as (keyboard: number) => void)(300),
    );

    const field = await page.getByRole('search').boundingBox();
    const cancel = await cancelButton(page).boundingBox();
    const keyboardTop = 844 - 300;
    expect((field?.y ?? 0) + (field?.height ?? 0)).toBeLessThanOrEqual(keyboardTop);
    expect((field?.y ?? 0) + (field?.height ?? 0)).toBeGreaterThan(keyboardTop - 40);
    expect((cancel?.y ?? 0) + (cancel?.height ?? 0)).toBeLessThanOrEqual(keyboardTop);
  });
});

test.describe('減少動態', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  for (const size of ['desktop', 'phone'] as const) {
    test(`${sizes[size].label}取消後回到原本的捲動位置`, async ({ page, api }) => {
      await page.setViewportSize(sizes[size].viewport);
      await openRecord(page, api);
      await scrollPage(page, 1200);
      await startEditing(page);
      await page.keyboard.type('哈利波特');
      await cancelButton(page).click();
      await expect.poll(() => scrollTop(page)).toBe(1200);
      await expectSentKeyword(page, size, '小王子');
      expect(api.receivedSearches).toEqual([]);
    });
  }
});
