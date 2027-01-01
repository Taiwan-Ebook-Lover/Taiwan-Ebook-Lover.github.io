import type { Page, Route } from '@playwright/test';
import { Linter } from 'eslint';
import { booksByStore, readmoo } from './support/mockApi';
import { bookTitles, expect, openedAddress, referred, test } from './support/test';

const mainScript = /\/assets\/index-[^/]*\.js$/;

/** Makes the check for class static blocks, the newest syntax of the app, throw this error. */
const failCheckWith = (page: Page, errorName: 'SyntaxError' | 'EvalError') =>
  page.addInitScript((errorName) => {
    window.Function = new Proxy(Function, {
      construct() {
        throw new window[errorName]('Function');
      },
    });
  }, errorName);

const syntaxErrors = (code: string, ecmaVersion: 5 | 2022) =>
  new Linter()
    .verify(code, {
      languageOptions: { ecmaVersion, sourceType: ecmaVersion === 5 ? 'script' : 'module' },
      linterOptions: { reportUnusedDisableDirectives: 'off' },
    })
    .filter(({ fatal }) => fatal);

const unreadable = (route: Route) =>
  route.fulfill({ contentType: 'text/javascript', body: 'class App { static @@ {} }' });

// Safari reports a script that it cannot read in the same way as a failed download.
const unreadableInSafari = (route: Route) => route.abort();

for (const { path, respond } of [
  { path: '/', respond: unreadable },
  { path: '/', respond: unreadableInSafari },
  { path: '/searches/abc?order=priceAsc', respond: unreadable },
]) {
  test(`舊瀏覽器開啟 ${path} 時，顯示請更新瀏覽器（${respond.name}）`, async ({ page }) => {
    await failCheckWith(page, 'SyntaxError');
    await page.route(mainScript, respond);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(path);

    const notice = page.getByRole('alert');
    await expect(notice.getByRole('heading', { name: '請更新瀏覽器' })).toBeVisible();
    await expect(notice).toContainText('Safari 16.4');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    // index.html sends these itself, because the app does not run.
    const events = await page.evaluate(() =>
      ((window as { dataLayer?: ArrayLike<unknown>[] }).dataLayer ?? [])
        .filter((command) => command[0] === 'event')
        .map((command) => command[1]),
    );
    expect(events).toEqual(['page_view', 'view_old_browser_notice']);
  });
}

test.describe('新瀏覽器載入主程式失敗時，不要求更新瀏覽器', () => {
  const openWithoutMainScript = async (page: Page) => {
    await page.route(mainScript, (route) => route.abort());
    const failure = page.waitForEvent('requestfailed', (request) => mainScript.test(request.url()));
    await page.goto('/');
    await failure;
  };

  test('一般情況', async ({ page }) => {
    await openWithoutMainScript(page);

    await expect(page.locator('#root')).toBeEmpty();
  });

  test('瀏覽器外掛禁止執行檢查', async ({ page }) => {
    await failCheckWith(page, 'EvalError');
    await openWithoutMainScript(page);

    await expect(page.locator('#root')).toBeEmpty();
  });
});

// Every browser got class static blocks after the rest of ES2022, so a browser that knows them can
// read the app. Newer syntax needs another check in index.html, or some browsers show an empty page.
test('主程式沒有比 ES2022 更新的語法', async ({ page }) => {
  const script = page.waitForResponse((response) => mainScript.test(response.url()));
  await page.goto('/');

  expect(syntaxErrors(await (await script).text(), 2022)).toEqual([]);
});

test('顯示提示的程式只用 ES5 語法', async ({ page }) => {
  await page.goto('/');
  const scripts = await page
    .locator('script:not([src])')
    .evaluateAll((all) => all.map((script) => script.textContent ?? ''));
  const noticeScripts = scripts.filter((script) => script.includes('showOldBrowserNotice'));

  expect(noticeScripts).toHaveLength(2);
  expect(noticeScripts.flatMap((script) => syntaxErrors(script, 5))).toEqual([]);
});

test('不執行 JS 的爬蟲讀不到提示', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');

  expect(await page.locator('body').innerText()).not.toContain('更新');
  await context.close();
});

// Chrome 111 to 125, Firefox before 126 and Safari before 18 do not have `URL.parse`. The build
// changes only the syntax for the supported browsers, so it does not add a missing function.
test.describe('支援的瀏覽器沒有 URL.parse 時', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => Reflect.deleteProperty(URL, 'parse'));
  });

  test('結果頁列出書，點書前往書店並算一次導流', async ({ page, api }) => {
    const [book] = booksByStore[readmoo.id];
    await page.goto(`/searches/${api.addRecord('小王子', [readmoo.id]).id}`);

    const address = await openedAddress(page, bookTitles(page).first());
    expect(address.href).toBe(referred(book.link, 'search_results'));
    const domains = await page.evaluate(() =>
      ((window as { dataLayer?: ArrayLike<unknown>[] }).dataLayer ?? [])
        .filter((command) => command[1] === 'click_book')
        .map((command) => (command[2] as { link_domain: string }).link_domain),
    );
    expect(domains).toEqual(['books.example.com']);
  });

  test('不是網址的連結維持原樣', async ({ page, api }) => {
    const [book] = booksByStore[readmoo.id];
    api.answers[readmoo.id] = [{ ...book, title: '不是網址', link: 'not an address' }];
    await page.goto(`/searches/${api.addRecord('小王子', [readmoo.id]).id}`);

    await expect(page.getByRole('link', { name: '不是網址' })).toHaveAttribute(
      'href',
      'not an address',
    );
  });

  test('首頁可以打開支援書店', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '查看支援書店' }).click();

    await expect(page.getByRole('dialog').getByRole('link').first()).toHaveAttribute(
      'href',
      /utm_campaign=supported_bookstores/,
    );
  });
});
