import { BrowserContext, expect, Locator, Page, test as base } from '@playwright/test';
import { MockApi } from './mockApi';
import { SentryInbox } from './sentryInbox';

interface Options {
  /** Sends API requests to the real backend instead of the mock. */
  useRealApi: boolean;
}

interface Fixtures {
  api: MockApi;
  /** What the site sent to Sentry. It stays empty in a build without VITE_SENTRY_DSN. */
  sentry: SentryInbox;
  /** Opens a page in a separate browser profile, like a person who received a link. */
  newVisitor: () => Promise<Page>;
}

const isApiRequest = (url: URL) => /\/v1\/(bookstores|searches)(\/|$)/.test(url.pathname);

const isSentryRequest = (url: URL) => /^\/api\/\d+\/envelope\/$/.test(url.pathname);

const controlNetwork = async (
  context: BrowserContext,
  origin: string,
  api: MockApi,
  sentry: SentryInbox,
  useRealApi: boolean,
) => {
  await context.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());

    if (isApiRequest(url)) {
      if (useRealApi) return route.continue();
      return route.fulfill({
        ...api.respond(request.method(), url),
        headers: { 'access-control-allow-origin': '*' },
      });
    }

    if (isSentryRequest(url)) {
      const envelope = request.postDataBuffer();
      if (envelope) sentry.receive(envelope);
      return route.fulfill({ json: {}, headers: { 'access-control-allow-origin': '*' } });
    }

    if (url.origin === origin) {
      if (!request.isNavigationRequest() || url.pathname === '/') return route.continue();
      // GitHub Pages answers a deep link with 404.html. A local preview server answers
      // with index.html instead, so give it the behavior of the real host.
      const response = await route.fetch();
      if (response.status() === 404) return route.fulfill({ response });
      const notFoundPage = await context.request.get(`${origin}/404.html`);
      return route.fulfill({ response: notFoundPage, status: 404 });
    }

    // Other sites are never contacted: tests must not add traffic to the site's analytics,
    // and only the address of an outgoing link matters.
    if (request.isNavigationRequest()) {
      return route.fulfill({ contentType: 'text/html', body: '<title>external</title>' });
    }
    return route.abort();
  });
};

export const test = base.extend<Options & Fixtures>({
  useRealApi: [false, { option: true }],

  api: async ({}, use) => use(new MockApi()),

  sentry: async ({}, use) => use(new SentryInbox()),

  context: async ({ context, baseURL, api, sentry, useRealApi }, use) => {
    await controlNetwork(context, new URL(baseURL as string).origin, api, sentry, useRealApi);
    await use(context);
  },

  newVisitor: async ({ browser, baseURL, locale, viewport, api, sentry, useRealApi }, use) => {
    const contexts: BrowserContext[] = [];
    await use(async () => {
      const context = await browser.newContext({ locale, viewport });
      contexts.push(context);
      await controlNetwork(context, new URL(baseURL as string).origin, api, sentry, useRealApi);
      return context.newPage();
    });
    await Promise.all(contexts.map((context) => context.close()));
  },
});

export { expect };

/** The search field of the home page, or the one of the results page (搜尋書名或 ISBN). */
export const keywordInput = (page: Page) =>
  page
    .getByRole('textbox', { name: /^(輸入書名、關鍵字或 ISBN|搜尋書名或 ISBN)$/ })
    .filter({ visible: true });

/** 篩選與排序 of the results page. Its name goes on with what is applied: 篩選與排序：已選 3 間. */
export const filterSortButton = (page: Page) => page.getByRole('button', { name: /^篩選與排序/ });

/** Checks the name of 篩選與排序, such as `價格由低至高 | 已選 3 間`, or nothing when nothing is applied. */
export const expectApplied = (page: Page, applied = '') =>
  expect(filterSortButton(page)).toHaveAccessibleName(
    applied ? `篩選與排序：${applied}` : '篩選與排序',
  );

/** On the results page, opens 篩選書店 or 排序方式 through the menu. */
const openFromMenu = async (page: Page, name: '篩選書店' | '排序方式') => {
  await filterSortButton(page).click();
  await page
    .getByRole('dialog', { name: '篩選與排序' })
    .getByRole('button', { name: new RegExp(`^${name}`) })
    .click();
  const dialog = page.getByRole('dialog', { name });
  await expect(dialog).toBeVisible();
  return dialog;
};
export const openFilter = (page: Page) => openFromMenu(page, '篩選書店');
export const openSort = (page: Page) => openFromMenu(page, '排序方式');

/** ⋯ of the results page. */
export const moreButton = (page: Page) => page.getByRole('button', { name: '更多操作' });

/** On the results page, opens the menu of ⋯: 分享搜尋結果, 下載 App and 外觀. */
export const openMore = async (page: Page) => {
  await moreButton(page).click();
  const menu = page.getByRole('dialog', { name: '更多操作' });
  await expect(menu).toBeVisible();
  return menu;
};

const openFromMore = async (page: Page, name: '分享搜尋結果' | '下載 App') => {
  await (await openMore(page)).getByRole('button', { name }).click();
  const dialog = page.getByRole('dialog', { name });
  await expect(dialog).toBeVisible();
  return dialog;
};
export const openShare = (page: Page) => openFromMore(page, '分享搜尋結果');
export const openApp = (page: Page) => openFromMore(page, '下載 App');

/**
 * Applies the open filter of the results page, and waits until it gives the focus back. Radix does
 * this a moment later, and takes the focus from a field that a test uses before that.
 */
export const applyFilter = async (page: Page) => {
  await page.getByRole('button', { name: '套用篩選' }).click();
  await expect(filterSortButton(page)).toBeFocused();
};

/** On the results page, applies an order by its name, such as 價格由低至高. */
export const applyOrder = async (page: Page, order: string) => {
  const dialog = await openSort(page);
  await dialog.getByRole('radio', { name: order }).check();
  await dialog.getByRole('button', { name: '套用排序' }).click();
  await expect(dialog).toBeHidden();
  await expect(filterSortButton(page)).toBeFocused();
};

/**
 * The buttons below the search field of the home page. Their names start with what they set, and
 * go on with the applied setting, such as 排序方式：價格由低至高.
 */
export const homeFilterButton = (page: Page) => page.getByRole('button', { name: /^篩選書店/ });
export const homeOrderButton = (page: Page) => page.getByRole('button', { name: /^排序方式/ });

/** On the home page, applies a filter of only these bookstores, or of all of them. */
export const applyHomeFilter = async (page: Page, names: string[] | 'all') => {
  await homeFilterButton(page).click();
  const dialog = page.getByRole('dialog', { name: '篩選書店' });
  await dialog.getByRole('button', { name: names === 'all' ? '全選' : '取消全選', exact: true }).click();
  if (names !== 'all') {
    for (const name of names) await dialog.getByRole('checkbox', { name }).check();
  }
  await dialog.getByRole('button', { name: '套用篩選' }).click();
  await expect(homeFilterButton(page)).toBeFocused();
};

/** On the home page, applies an order by its name, such as 價格由低至高. */
export const applyHomeOrder = async (page: Page, order: string) => {
  await homeOrderButton(page).click();
  const dialog = page.getByRole('dialog', { name: '排序方式' });
  await dialog.getByRole('radio', { name: order }).check();
  await dialog.getByRole('button', { name: '套用排序' }).click();
  await expect(homeOrderButton(page)).toBeFocused();
};

export const bookTitles = (page: Page) => page.getByRole('heading', { name: /^測試書/ });

export const searchFor = async (page: Page, keyword: string) => {
  await keywordInput(page).fill(keyword);
  await keywordInput(page).press('Enter');
};

export const expectHomePage = async (page: Page) => {
  await expect(page.getByRole('heading', { name: '台灣電子書搜尋' })).toBeVisible();
  await expect(page).toHaveURL((url) => url.pathname === '/' && url.search === '');
};

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The tabs of the bookstores, in order, with their numbers of books: the sidebar of the wide
 * layout, or the switcher of a narrower one once it is open. A bookstore that failed has a warning
 * instead of a number, which is an image with a name, and not text.
 */
export const expectBookstoreTabs = (page: Page, names: string[]) =>
  expect(page.getByRole('tab')).toHaveText(
    names.map((name) =>
      name === '全部' ? /^全部(書店|結果) \d+ 筆$/ : new RegExp(`^${escape(name)}( \\d+ 筆)?\\s*$`),
    ),
  );

/**
 * The name of the current bookstore in the toolbar or the header, which opens 切換書店: on a tablet
 * and a phone, and on the wide layout once its sidebar is hidden.
 */
export const bookstoreSwitcher = (page: Page) =>
  page.getByRole('button', { name: /^切換書店：/ });

/** Chooses a bookstore in 切換書店, which closes then. */
export const switchBookstore = async (page: Page, name: string) => {
  await bookstoreSwitcher(page).click();
  await page.getByRole('dialog', { name: '切換書店' }).getByRole('tab', { name }).click();
  await expect(page.getByRole('dialog', { name: '切換書店' })).toBeHidden();
};

/**
 * The menus of a phone are usable: their code loads after the results paint, and until then the
 * buttons are disabled, out of the order of the Tab key.
 */
export const expectToolsReady = (page: Page) =>
  expect(page.getByRole('button', { name: /^(更多操作|篩選與排序)$/, disabled: true })).toHaveCount(0);

/**
 * The results are on the page: the search has ended, and the heading of the current bookstore
 * shows in every layout.
 */
export const expectResultsPage = async (page: Page) => {
  await expect(page.locator('[data-loading-art]')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible();
  await expect(page).toHaveURL((url) => /^\/searches(\/|$)/.test(url.pathname));
  await expectToolsReady(page);
};

/**
 * Clicks outside of the open dialog until it closes. Radix starts to listen for a press outside a
 * moment after a dialog opens, so a press in that first moment does nothing.
 */
export const clickOutsideDialog = (page: Page) =>
  expect(async () => {
    await page.mouse.click(5, 5);
    await expect(page.getByRole('dialog')).toBeHidden({ timeout: 500 });
  }).toPass();

/** Holds the answers of the search API until a test releases them, one by one. */
export const holdSearches = async (page: Page) => {
  const answers: Array<() => void> = [];
  let received = 0;
  await page.route('**/v1/searches?*', async (route) => {
    received += 1;
    await new Promise<void>((resolve) => answers.push(resolve));
    await route.fallback();
  });
  return {
    /** How many searches the page sent since the hold began. */
    count: () => received,
    /** Answers the oldest search that waits, or a later one: 1 is the second oldest. */
    release: async (index = 0) => {
      await expect.poll(() => answers.length).toBeGreaterThan(index);
      const answered = page.waitForResponse('**/v1/searches?*');
      answers.splice(index, 1)[0]();
      await answered;
    },
  };
};

/** The address of a bookstore with the UTM parameters that say the visitor came from this site. */
export const referred = (address: string, campaign: 'search_results' | 'supported_bookstores') =>
  `${address}?utm_source=taiwan-ebook-lover&utm_medium=referral&utm_campaign=${campaign}`;

/** Clicks something that opens another site, and returns the address it opened. */
export const openedAddress = async (page: Page, target: Locator) => {
  const [opened] = await Promise.all([page.context().waitForEvent('page'), target.click()]);
  await opened.waitForURL((url) => url.protocol.startsWith('http'));
  const address = new URL(opened.url());
  await opened.close();
  return address;
};
