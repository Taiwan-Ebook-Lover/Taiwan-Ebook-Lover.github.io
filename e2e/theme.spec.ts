import type { Page } from '@playwright/test';
import { expect, expectHomePage, test } from './support/test';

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

const themeSelect = (page: Page) => page.getByRole('combobox', { name: '外觀' });

const chooseTheme = async (page: Page, name: string) => {
  await themeSelect(page).click();
  await page.getByRole('option', { name }).click();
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
      await expect(themeSelect(page)).toHaveText(otherName);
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
      await expect(themeSelect(page)).toHaveCount(0);
      expect(await backgroundTone(page)).toBe(other);
    });
  });
}

test.describe('系統設定是深色時，首次載入', () => {
  test.use({ colorScheme: 'dark' });

  test('第一個畫面就是深色', async ({ page }) => {
    await page.route('**/*.js', (route) => route.abort());
    await page.goto('/');

    await expect(themeSelect(page)).toHaveCount(0);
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
  await expect(themeSelect(page)).toHaveText('深色');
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

      await expect(themeSelect(page)).toHaveText('跟隨系統');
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

test('只用鍵盤切換', async ({ page }) => {
  await page.goto('/');
  await expectHomePage(page);
  await page.keyboard.press('Tab');
  await expect(themeSelect(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('option', { name: '跟隨系統' })).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByRole('option', { name: '深色' })).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(themeSelect(page)).toHaveText('深色');
  await expect(themeSelect(page)).toBeFocused();
  await expectTone(page, 'dark');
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
