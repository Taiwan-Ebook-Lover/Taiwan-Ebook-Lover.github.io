import type { Page } from '@playwright/test';
import { booksByStore, failing, kobo, manyBookstores, type MockApi, readmoo } from './mockApi';
import {
  applyHomeFilter,
  applyHomeOrder,
  bookstoreSwitcher,
  bookTitles,
  expect,
  expectApplied,
  expectHomePage,
  expectResultsPage,
  expectToolsReady,
  keywordInput,
  openFilter as openResultsFilter,
  openSort,
  searchFor,
  openApp,
  openShare,
} from './test';

/**
 * The results page has a wide layout from 992 pixels, with a sidebar and a table, a tablet layout
 * from 768 pixels, and a phone layout below that. The home page changes below 768 pixels.
 */
export const layouts = {
  desktop: { label: '', viewport: { width: 1280, height: 720 } },
  tablet: { label: '（平板直向）', viewport: { width: 834, height: 1194 } },
  phone: { label: '（手機寬度）', viewport: { width: 390, height: 844 } },
};

export type Layout = keyof typeof layouts;

export const colorSchemes = ['light', 'dark'] as const;

export type ColorScheme = (typeof colorSchemes)[number];

/**
 * The quality checks look at each color scheme twice: with the colors of the prototype, and with
 * 提高對比, which is the one that has to reach WCAG AA (ADR 0014).
 */
export const looks = ['light', 'dark', 'light-more', 'dark-more'] as const;

export type Look = (typeof looks)[number];

/** The looks that WCAG AA is measured on. */
export const isHigherContrast = (look: Look) => look.endsWith('-more');

interface StateDefinition {
  page: '首頁' | '結果頁';
  /** What is different from the page as it opens. */
  detail?: string;
  /**
   * The desktop and the phone by default. Leave out a layout that cannot show the state, or where everything
   * around it is the same as in another state, because each state takes a few seconds of CI time.
   * The phone layout is also the one that is checked at 320 pixels.
   */
  layouts?: Layout[];
  /** Brings a new page into this state, and fails when it cannot. */
  open: (page: Page, api: MockApi) => Promise<void>;
}

export interface PageState extends Pick<StateDefinition, 'open'> {
  name: string;
  layout: Layout;
}

const openHome = async (page: Page) => {
  await page.goto('/');
  await expectHomePage(page);
};

const openResults = async (page: Page) => {
  await openHome(page);
  await searchFor(page, '小王子');
  await expect(bookTitles(page).first()).toBeVisible();
  await expectToolsReady(page);
};

/** Edits the keyword and empties the field, which lists the search of `openResults`. */
const openRecentSearches = async (page: Page) => {
  await openResults(page);
  await keywordInput(page).click();
  await keywordInput(page).fill('');
  await expect(page.getByRole('region', { name: '最近搜尋' })).toBeVisible();
};

/** Opens the results of a search in one bookstore that found these books. */
const openBooks = async (
  page: Page,
  api: MockApi,
  books: Array<{ title?: string; about?: string; price?: number }>,
  keyword = '小王子',
) => {
  const { id, results } = api.addRecord(keyword, [readmoo.id]);
  const [book] = booksByStore[readmoo.id];
  results[0].books = books.map((changes) => ({ ...book, ...changes }));
  await page.goto(`/searches/${id}`);
  await expectResultsPage(page);
  await expect(bookTitles(page)).toHaveCount(books.length);
};

/** Waits for the message of a failed request, without the seconds between its retries. */
const expectFailure = (page: Page, message: string) =>
  expect(async () => {
    await page.clock.fastForward(5000);
    await expect(page.getByText(message)).toBeVisible({ timeout: 100 });
  }).toPass();

/** Looks at one bookstore: in the sidebar of the wide layout, or in 切換書店 of the others. */
const chooseBookstore = async (page: Page, name: string) => {
  if (!(await page.getByRole('tab', { name }).isVisible())) await bookstoreSwitcher(page).click();
  await page.getByRole('tab', { name }).click();
  await expect(page.getByRole('dialog', { name: '切換書店' })).toBeHidden();
};

const openDialog = async (page: Page, button: string, dialog = button) => {
  await page.getByRole('button', { name: button }).click();
  await expect(page.getByRole('dialog', { name: dialog })).toBeVisible();
};

const openFilter = async (page: Page) => {
  await openDialog(page, '篩選書店');
  await expect(page.getByRole('checkbox', { name: readmoo.displayName })).toBeVisible();
};

const openSupportedBookstores = async (page: Page) => {
  await openHome(page);
  await page.getByRole('button', { name: '查看支援書店' }).click();
  await expect(page.getByRole('link', { name: readmoo.displayName })).toBeVisible();
};

const openAppearanceMenu = async (page: Page) => {
  await page.getByRole('button', { name: '外觀' }).click();
  await expect(page.getByRole('radio')).toHaveCount(3);
};

/**
 * The states that the accessibility checks cover. A state that is added here is checked by axe,
 * for a visible focus and, when the phone layout has it, for reflow at 320 pixels.
 */
const definitions: StateDefinition[] = [
  { page: '首頁', open: openHome },
  {
    page: '首頁',
    detail: '篩選書店打開',
    open: async (page) => {
      await openHome(page);
      await openFilter(page);
    },
  },
  {
    page: '首頁',
    detail: '篩選很多書店',
    layouts: ['phone'],
    open: async (page, api) => {
      api.bookstores = manyBookstores;
      await openHome(page);
      await openFilter(page);
    },
  },
  {
    page: '首頁',
    detail: '排序方式打開',
    open: async (page) => {
      await openHome(page);
      await openDialog(page, '排序方式');
      await expect(page.getByRole('radio', { name: '綜合排序' })).toBeChecked();
    },
  },
  {
    page: '首頁',
    detail: '已套用篩選與排序',
    open: async (page) => {
      await openHome(page);
      await applyHomeFilter(page, [readmoo.displayName, kobo.displayName]);
      await applyHomeOrder(page, '價格由低至高');
      await expect(page.getByRole('button', { name: /已選 2 間/ })).toBeVisible();
    },
  },
  {
    page: '首頁',
    detail: '外觀選單打開',
    open: async (page) => {
      await openHome(page);
      await openAppearanceMenu(page);
    },
  },
  {
    page: '首頁',
    detail: '支援書店列表打開',
    open: openSupportedBookstores,
  },
  {
    page: '首頁',
    detail: '篩選書店等待書店列表',
    layouts: ['phone'],
    open: async (page) => {
      await page.route('**/v1/bookstores', () => {}); // Never answered.
      await openHome(page);
      await openDialog(page, '篩選書店');
      await expect(page.getByText('正在取得書店列表')).toBeVisible();
    },
  },
  {
    page: '首頁',
    detail: '支援書店讀不到書店列表',
    open: async (page, api) => {
      api.isBookstoreListDown = true;
      await openHome(page);
      await openDialog(page, '查看支援書店', '支援書店');
      await expect(page.getByRole('button', { name: '重試' })).toBeVisible();
    },
  },
  {
    page: '首頁',
    detail: '支援很多書店',
    layouts: ['phone'],
    open: async (page, api) => {
      api.bookstores = manyBookstores;
      await openSupportedBookstores(page);
    },
  },

  { page: '結果頁', layouts: ['desktop', 'tablet', 'phone'], open: openResults },
  {
    page: '結果頁',
    detail: '捲動後',
    layouts: ['desktop', 'tablet', 'phone'],
    open: async (page, api) => {
      await openBooks(
        page,
        api,
        Array.from({ length: 20 }, (_, index) => ({ title: `測試書 ${index}` })),
      );
      await page.evaluate(() => window.scrollTo(0, 600));
      await expect(page.getByRole('button', { name: '回到頁首' })).toBeVisible();
    },
  },
  {
    page: '結果頁',
    detail: '編輯關鍵字',
    layouts: ['desktop', 'tablet', 'phone'],
    open: async (page) => {
      await openResults(page);
      await keywordInput(page).click();
      await expect(page.getByRole('button', { name: '取消' })).toBeVisible();
    },
  },
  {
    page: '結果頁',
    detail: '最近搜尋',
    layouts: ['desktop', 'tablet', 'phone'],
    open: openRecentSearches,
  },
  {
    page: '結果頁',
    detail: '清除最近搜尋的確認',
    layouts: ['desktop', 'phone'],
    open: async (page) => {
      await openRecentSearches(page);
      await openDialog(page, '清除最近搜尋', '清除最近搜尋？');
    },
  },
  {
    page: '結果頁',
    detail: '側欄收合',
    layouts: ['desktop'],
    open: async (page) => {
      await openResults(page);
      await page.getByRole('button', { name: '書店側欄' }).click();
      await expect(page.getByRole('tablist')).toBeHidden();
    },
  },
  {
    page: '結果頁',
    detail: '切換書店打開',
    layouts: ['desktop'],
    open: async (page) => {
      await openResults(page);
      await page.getByRole('button', { name: '書店側欄' }).click();
      await openDialog(page, '切換書店');
      await expect(page.getByRole('tab', { selected: true })).toBeFocused();
    },
  },
  {
    page: '結果頁',
    detail: '切換書店打開',
    layouts: ['tablet', 'phone'],
    open: async (page) => {
      await openResults(page);
      await bookstoreSwitcher(page).click();
      await expect(page.getByRole('dialog', { name: '切換書店' })).toBeVisible();
      await expect(page.getByRole('tab').first()).toBeFocused();
    },
  },
  {
    page: '結果頁',
    detail: '載入中',
    layouts: ['desktop', 'tablet', 'phone'],
    open: async (page) => {
      await page.route('**/v1/searches?*', () => {}); // Never answered.
      await openHome(page);
      await searchFor(page, '小王子');
      await expect(page.getByText('正在查詢各書店的電子書與價格。')).toBeVisible();
      await expect(page.getByRole('banner')).toBeVisible();
      await expectToolsReady(page);
    },
  },
  {
    page: '結果頁',
    detail: '查無結果',
    layouts: ['desktop', 'tablet', 'phone'],
    open: async (page, api) => {
      await openBooks(page, api, []);
      await expect(page.getByText('試著縮短關鍵字，或改用 ISBN 搜尋。')).toBeVisible();
    },
  },
  {
    page: '結果頁',
    detail: '單店無結果',
    layouts: ['desktop', 'phone'],
    open: async (page, api) => {
      const { id, results } = api.addRecord('小王子', [readmoo.id, kobo.id]);
      results[1].books = [];
      await page.goto(`/searches/${id}`);
      await expect(bookTitles(page).first()).toBeVisible();
      await expectToolsReady(page);
      await chooseBookstore(page, kobo.displayName);
      await expect(page.getByText('其他書店共有 2 筆搜尋結果。')).toBeVisible();
    },
  },
  {
    page: '結果頁',
    detail: '單店失敗',
    layouts: ['desktop', 'tablet', 'phone'],
    open: async (page) => {
      await openResults(page);
      await chooseBookstore(page, failing.displayName);
      await expect(page.getByText('無法取得這間書店的資料，請稍後重試。')).toBeVisible();
    },
  },
  {
    page: '結果頁',
    detail: '重試失敗的書店中',
    layouts: ['desktop', 'phone'],
    open: async (page) => {
      await openResults(page);
      await page.route('**/v1/searches?*', () => {}); // Never answered.
      await page.getByRole('button', { name: '重試' }).click();
      await expect(page.getByText(/^正在重新查詢 1 間書店/)).toBeVisible();
    },
  },
  {
    page: '結果頁',
    detail: '單店重試後無結果',
    layouts: ['phone'],
    open: async (page, api) => {
      await openResults(page);
      await chooseBookstore(page, failing.displayName);
      api.answers[failing.id] = [];
      await page.getByRole('button', { name: '重試' }).click();
      await expect(page.getByText('查詢完成，沒有符合的書籍')).toBeVisible();
    },
  },
  {
    page: '結果頁',
    detail: '全部書店失敗',
    layouts: ['desktop', 'tablet', 'phone'],
    open: async (page, api) => {
      const { id, results } = api.addRecord('小王子', [readmoo.id, kobo.id]);
      for (const result of results) Object.assign(result, { isOkay: false, books: [] });
      await page.goto(`/searches/${id}`);
      await expect(page.getByText('暫時無法取得搜尋結果，請稍後再試。')).toBeVisible();
      await expectToolsReady(page);
    },
  },
  {
    page: '結果頁',
    detail: '搜尋失敗',
    layouts: ['phone'],
    open: async (page, api) => {
      api.isSearchDown = true;
      await page.clock.install();
      await openHome(page);
      await searchFor(page, '小王子');
      await expectFailure(page, '暫時無法取得搜尋結果，請稍後再試。');
      await expectToolsReady(page);
    },
  },
  {
    page: '結果頁',
    detail: '分享連結失效',
    layouts: ['desktop', 'tablet', 'phone'],
    open: async (page) => {
      await page.clock.install();
      await page.goto('/searches/unknown');
      await expectFailure(page, '分享連結可能已失效，請重新搜尋。');
      await expectToolsReady(page);
    },
  },
  {
    page: '結果頁',
    detail: '價格未提供',
    layouts: ['phone'],
    open: async (page, api) => {
      await openBooks(page, api, [{ price: -1 }]);
      await expect(page.getByText('至書店查價')).toBeVisible();
    },
  },
  {
    page: '結果頁',
    detail: '書名與關鍵字很長',
    layouts: ['phone'],
    open: (page, api) =>
      openBooks(
        page,
        api,
        [
          { title: `測試書${'很長的書名'.repeat(30)}`, about: '很長的簡介。'.repeat(60) },
          // Without spaces, so that there is no place to break the line.
          { title: `測試書${'Supercalifragilistic'.repeat(10)}`, about: 'abcdefghij'.repeat(40) },
        ],
        `很長的關鍵字${'Supercalifragilistic'.repeat(10)}`,
      ),
  },
  {
    page: '結果頁',
    detail: '篩選書店打開',
    layouts: ['desktop', 'phone'],
    open: async (page) => {
      await openResults(page);
      await openResultsFilter(page);
      await expect(page.getByRole('checkbox', { name: readmoo.displayName })).toBeFocused();
    },
  },
  {
    page: '結果頁',
    detail: '篩選書店讀不到書店列表',
    open: async (page, api) => {
      api.isBookstoreListDown = true;
      await openResults(page);
      await openResultsFilter(page);
      await expect(page.getByRole('dialog').getByRole('button', { name: '重試' })).toBeVisible();
    },
  },
  {
    page: '結果頁',
    detail: '排序方式打開',
    layouts: ['desktop', 'phone'],
    open: async (page) => {
      await openResults(page);
      await openSort(page);
      await expect(page.getByRole('radio', { name: '綜合排序' })).toBeFocused();
    },
  },
  {
    page: '結果頁',
    detail: '已套用篩選與排序',
    layouts: ['desktop', 'tablet', 'phone'],
    open: async (page, api) => {
      const { id } = api.addRecord('小王子', [readmoo.id, kobo.id]);
      await page.goto(`/searches/${id}?order=priceAsc`);
      await expectResultsPage(page);
      await expectApplied(page, '價格由低至高 | 已選 2 間');
    },
  },
  {
    page: '結果頁',
    detail: '更多操作打開',
    layouts: ['desktop', 'tablet', 'phone'],
    open: async (page) => {
      await openResults(page);
      await openDialog(page, '更多操作');
      await expect(page.getByRole('radio', { name: '淺色' })).toBeVisible();
    },
  },
  {
    page: '結果頁',
    detail: '篩選與排序打開',
    layouts: ['desktop', 'tablet', 'phone'],
    open: async (page) => {
      await openResults(page);
      await openDialog(page, '篩選與排序');
    },
  },
  {
    page: '結果頁',
    detail: '篩選很多書店',
    layouts: ['phone'],
    open: async (page, api) => {
      api.bookstores = manyBookstores;
      await openResults(page);
      await openResultsFilter(page);
    },
  },
  {
    page: '結果頁',
    detail: '下載 App 打開',
    open: async (page) => {
      await openResults(page);
      await openApp(page);
    },
  },
  {
    page: '結果頁',
    detail: '分享搜尋結果打開',
    layouts: ['desktop', 'tablet', 'phone'],
    open: async (page) => {
      await openResults(page);
      await openShare(page);
    },
  },
  {
    page: '結果頁',
    detail: '複製連結失敗',
    open: async (page) => {
      await openResults(page);
      await openShare(page);
      await page.evaluate(() => {
        navigator.clipboard.writeText = () => Promise.reject(new Error('denied'));
      });
      await page.getByRole('button', { name: '複製連結' }).click();
      await expect(page.getByRole('alert')).toHaveText('複製失敗，請手動複製上方連結');
    },
  },
];

const defaultLayouts: Layout[] = ['desktop', 'phone'];

export const pageStates: PageState[] = definitions.flatMap(
  ({ page, detail, layouts: shownIn = defaultLayouts, open }) =>
    shownIn.map((layout) => ({
      name: `${page}${layouts[layout].label}${detail ? `：${detail}` : ''}`,
      layout,
      open,
    })),
);

/** What a visitor can use now: the menu or dialog that is open, or else the whole page. */
export const findOpenLayer = (page: Page) =>
  page.evaluateHandle(() => {
    const layers = document.querySelectorAll('[role=dialog], [role=listbox]');
    return [...layers].at(-1) ?? document.body;
  });

/** Switches the color scheme of the system, and waits until the page follows it. */
export const setColorScheme = async (page: Page, colorScheme: ColorScheme) => {
  await page.emulateMedia({ colorScheme });
  await page.locator(`html[data-theme=${colorScheme}]`).waitFor({ state: 'attached' });
};

/**
 * Switches the color scheme and the contrast of the system, and waits until the page follows them.
 * The visitor has not chosen a contrast, so the page follows the system.
 */
export const setLook = async (page: Page, look: Look) => {
  const more = isHigherContrast(look);
  const colorScheme = more ? look.replace('-more', '') : look;
  await page.emulateMedia({ colorScheme: colorScheme as ColorScheme, contrast: more ? 'more' : 'no-preference' });
  await page
    .locator(`html[data-theme=${colorScheme}][data-contrast=${more ? 'more' : 'normal'}]`)
    .waitFor({ state: 'attached' });
};

/** Ends running animations at once, so that two looks at the same state are the same. */
export const stopMotion = (page: Page) =>
  page.addStyleTag({
    content: '*, ::before, ::after { transition: none !important; animation: none !important; }',
  });
