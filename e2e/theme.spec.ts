import type { Page } from '@playwright/test';
import { readmoo } from './support/mockApi';
import {
  confirmFilter,
  expect,
  expectHomePage,
  keywordInput,
  searchFor,
  test,
} from './support/test';

/**
 * Reads how bright the page looks in a screenshot: what a visitor really sees. The home page shows
 * a photo of a bookshelf in both themes, darker or lighter, so this takes the mean of the whole
 * window rather than one pixel.
 */
const backgroundTone = async (page: Page) => {
  const screenshot = await page.screenshot();
  const brightness = await page.evaluate(async (png) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('The browser has no canvas.');
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    let sum = 0;
    for (let index = 0; index < data.length; index += 4) {
      sum += data[index] + data[index + 1] + data[index + 2];
    }
    return sum / (data.length / 4) / 3;
  }, screenshot.toString('base64'));
  // The dark bookshelf is about 85 and the light one about 140; the other pages are near 0 or 255.
  if (brightness < 110) return 'dark';
  return brightness > 120 ? 'light' : 'unclear';
};

const expectTone = (page: Page, tone: 'dark' | 'light') =>
  expect.poll(() => backgroundTone(page)).toBe(tone);

/** The menu of the home page. */
const appearanceButton = (page: Page) => page.getByRole('button', { name: '外觀' });

/** The select of the results page, which keeps the look of phase one until #192. */
const themeSelect = (page: Page) => page.getByRole('combobox', { name: '外觀' });

const appearanceOption = (page: Page, name: string) => page.getByRole('radio', { name });

const chooseTheme = async (page: Page, name: string) => {
  await appearanceButton(page).click();
  await appearanceOption(page, name).click();
  await expect(page.getByRole('radio')).toHaveCount(0);
};

/** Opens the menu of the home page to read the chosen option, and closes it again. */
const expectPreference = async (page: Page, name: string) => {
  await appearanceButton(page).click();
  await expect(page.getByRole('radio', { checked: true })).toHaveAccessibleName(name);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('radio')).toHaveCount(0);
};

for (const system of ['light', 'dark'] as const) {
  const other = system === 'light' ? 'dark' : 'light';
  const otherName = system === 'light' ? '深色' : '淺色';

  test.describe(`系統設定是 ${system}`, () => {
    test.use({ colorScheme: system });

    test('預設跟隨系統，系統改變時跟著變', async ({ page }) => {
      await page.goto('/');
      await expectHomePage(page);
      await expectTone(page, system);

      await page.emulateMedia({ colorScheme: other });
      await expectTone(page, other);
    });

    test('手動選擇後，重新整理與重新開啟都維持', async ({ page, context }) => {
      await page.goto('/');
      await chooseTheme(page, otherName);
      await expectTone(page, other);

      await page.reload();
      await expectPreference(page, otherName);
      await expectTone(page, other);

      await page.close();
      const reopened = await context.newPage();
      await reopened.goto('/searches?q=小王子');
      await expect(themeSelect(reopened)).toHaveText(otherName);
      await expectTone(reopened, other);
    });

    test('手動選擇後，第一個畫面就是選的顏色', async ({ page }) => {
      await page.goto('/');
      await chooseTheme(page, otherName);

      // Without the app's code, the page stays at what a visitor sees before React renders.
      await page.route('**/*.js', (route) => route.abort());
      await page.reload();
      await expect(appearanceButton(page)).toHaveCount(0);
      expect(await backgroundTone(page)).toBe(other);
    });
  });
}

test.describe('系統設定是深色時，首次載入', () => {
  test.use({ colorScheme: 'dark' });

  test('第一個畫面就是深色', async ({ page }) => {
    await page.route('**/*.js', (route) => route.abort());
    await page.goto('/');

    await expect(appearanceButton(page)).toHaveCount(0);
    expect(await backgroundTone(page)).toBe('dark');
  });

  test('深層連結轉址前的畫面也是深色', async ({ page, request }) => {
    // Without the script that redirects, 404.html stays on the screen.
    const original = await (await request.get('/404.html')).text();
    const body = original.replace(/<script type="text\/javascript">.*?<\/script>/s, '');
    expect(original).toContain('l.replace(');
    expect(body).not.toContain('l.replace(');
    await page.route('**/searches?q=*', (route) =>
      route.fulfill({ status: 404, contentType: 'text/html', body }),
    );
    await page.goto('/searches?q=小王子');

    expect(await backgroundTone(page)).toBe('dark');
  });
});

test('在另一個分頁改選，這個分頁跟著變', async ({ page, context }) => {
  await page.goto('/');
  await expectTone(page, 'light');

  const otherTab = await context.newPage();
  await otherTab.goto('/');
  await chooseTheme(otherTab, '深色');

  await expectTone(page, 'dark');
  await expectPreference(page, '深色');
});

test.describe('讀不到有效的選擇時，跟隨系統且不報錯', () => {
  test.use({ colorScheme: 'dark' });

  const cases = {
    存了無效的值: () => localStorage.setItem('theme', 'purple'),
    瀏覽器擋住儲存空間: () =>
      Object.defineProperty(window, 'localStorage', {
        get: () => {
          throw new DOMException('Access is denied.', 'SecurityError');
        },
      }),
  };

  for (const [name, prepare] of Object.entries(cases)) {
    test(name, async ({ page }) => {
      const errors: Error[] = [];
      page.on('pageerror', (error) => errors.push(error));
      await page.addInitScript(prepare);
      await page.goto('/');

      await expectPreference(page, '跟隨系統');
      await expectTone(page, 'dark');

      await chooseTheme(page, '淺色');
      await expectTone(page, 'light');
      expect(errors).toEqual([]);
    });
  }
});

test('改回跟隨系統', async ({ page }) => {
  await page.goto('/');
  await chooseTheme(page, '深色');
  await expectTone(page, 'dark');

  await chooseTheme(page, '跟隨系統');
  await expectTone(page, 'light');
});

test('只用鍵盤打開外觀選單、選取，關閉後焦點回到按鈕', async ({ page }) => {
  await page.goto('/');
  await expectHomePage(page);
  await page.keyboard.press('Tab');
  await expect(appearanceButton(page)).toBeFocused();
  await expect(appearanceButton(page)).toHaveAttribute('aria-expanded', 'false');

  // The focus starts on the chosen option, and Escape closes without a choice.
  await page.keyboard.press('Enter');
  await expect(appearanceOption(page, '跟隨系統')).toBeFocused();
  await expect(appearanceOption(page, '跟隨系統')).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('radio')).toHaveCount(0);
  await expect(appearanceButton(page)).toBeFocused();

  // The arrow keys only move the focus; Enter or Space chooses.
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowLeft');
  await expect(appearanceOption(page, '深色')).toBeFocused();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.keyboard.press('Enter');

  await expect(page.getByRole('radio')).toHaveCount(0);
  await expect(appearanceButton(page)).toBeFocused();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expectTone(page, 'dark');

  await page.keyboard.press('Enter');
  await expect(appearanceOption(page, '深色')).toBeFocused();
  await expect(appearanceOption(page, '深色')).toBeChecked();
  await page.keyboard.press('ArrowRight');
  await expect(appearanceOption(page, '跟隨系統')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(appearanceOption(page, '淺色')).toBeFocused();
  await page.keyboard.press('Space');
  await expect(appearanceButton(page)).toBeFocused();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('選跟隨系統後，系統改色時畫面即時跟著變，按鈕仍是跟隨系統', async ({ page }) => {
  await page.goto('/');
  await chooseTheme(page, '深色');
  await chooseTheme(page, '跟隨系統');
  await expectTone(page, 'light');

  await page.emulateMedia({ colorScheme: 'dark' });
  await expectTone(page, 'dark');
  await expectPreference(page, '跟隨系統');

  await page.emulateMedia({ colorScheme: 'light' });
  await expectTone(page, 'light');
});

for (const [name, tone] of [
  ['深色', 'dark'],
  ['淺色', 'light'],
] as const) {
  test(`手動選${name}後，系統改色時不跟著變`, async ({ page }) => {
    await page.goto('/');
    await chooseTheme(page, name);
    await expectTone(page, tone);

    for (const colorScheme of ['dark', 'light'] as const) {
      await page.emulateMedia({ colorScheme });
      await expect(page.locator('html')).toHaveAttribute('data-theme', tone);
    }
    await expectTone(page, tone);
    await expectPreference(page, name);
  });
}

test('改外觀不搜尋，不清掉輸入中的字，也不改書店選取', async ({ page, api }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '篩選書店' }).click();
  await page.getByRole('checkbox', { name: readmoo.displayName }).uncheck();
  await confirmFilter(page);
  await keywordInput(page).fill('小王子');

  await chooseTheme(page, '深色');
  await chooseTheme(page, '跟隨系統');
  await chooseTheme(page, '淺色');

  await expect(keywordInput(page)).toHaveValue('小王子');
  await expectHomePage(page);
  expect(api.receivedSearches).toEqual([]);

  await searchFor(page, '小王子');
  await expect.poll(() => api.receivedSearches).toHaveLength(1);
  expect(api.receivedSearches[0].bookstoreIds).not.toContain(readmoo.id);
  expect(api.receivedSearches[0].bookstoreIds.length).toBeGreaterThan(0);
});

test('手機上選單在按鈕下方，往左收進視窗內', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  // The open menu hides the rest of the page from the accessibility tree.
  const button = await appearanceButton(page).boundingBox();
  await appearanceButton(page).click();

  const menu = page.getByRole('dialog', { name: '外觀' });
  await expect(menu).toBeInViewport({ ratio: 1 });
  const box = await menu.boundingBox();
  expect(button && box && box.y >= button.y + button.height).toBe(true);
  expect(box && box.x + box.width).toBeLessThanOrEqual(390 - 16);
});

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

for (const tone of ['light', 'dark'] as const) {
  for (const [width, getApp] of [
    [1280, ['App Store', 'Google Play Store']],
    [390, ['Get App']],
  ] as const) {
    test(`結果頁頁首同時有 Get App 與切換鈕（${tone}，寬 ${width}）`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ colorScheme: tone });
      await page.goto('/searches?q=小王子');
      await expectTone(page, tone);

      const header = page.getByRole('banner');
      const items = [
        header.getByRole('link', { name: '回首頁' }),
        header.getByRole('combobox', { name: '外觀' }),
        ...getApp.map((name) => header.getByRole(width > 390 ? 'link' : 'button', { name })),
      ];
      const boxes: Box[] = [];
      for (const item of items) {
        await expect(item).toBeInViewport({ ratio: 1 });
        const box = await item.boundingBox();
        if (box) boxes.push(box);
      }
      expect(boxes).toHaveLength(items.length);
      boxes.forEach((box, index) =>
        boxes.slice(index + 1).forEach((other) => expect(overlaps(box, other)).toBe(false)),
      );
    });
  }
}
