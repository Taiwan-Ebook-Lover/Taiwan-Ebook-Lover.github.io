import type { Page } from '@playwright/test';
import { kobo, pubu } from './support/mockApi';
import {
  applyHomeFilter,
  expect,
  expectHomePage,
  expectResultsPage,
  keywordInput,
  openMore,
  searchFor,
  test,
} from './support/test';

const appearanceButton = (page: Page) => page.getByRole('button', { name: '外觀' });
const contrastSwitch = (page: Page) => page.getByRole('switch', { name: '提高對比' });
const root = (page: Page) => page.locator('html');

/** The start of the search button's gradient: #48b7a5 in the prototype, #2a9a88 for WCAG AA. */
const searchButtonStart = (page: Page) =>
  page
    .getByRole('button', { name: '搜尋' })
    .evaluate((button) => getComputedStyle(button).backgroundImage.match(/rgb\([^)]*\)/)?.[0]);

const expectContrast = async (page: Page, contrast: 'more' | 'normal') => {
  await expect(root(page)).toHaveAttribute('data-contrast', contrast);
  if ((await page.getByRole('button', { name: '搜尋' }).count()) === 1) {
    await expect
      .poll(() => searchButtonStart(page))
      .toBe(contrast === 'more' ? 'rgb(42, 154, 136)' : 'rgb(72, 183, 165)');
  }
};

/** Turns 提高對比 on or off in the menu of the home page, and closes the menu. */
const turnContrast = async (page: Page, on: boolean) => {
  await appearanceButton(page).click();
  await contrastSwitch(page).setChecked(on);
  await page.keyboard.press('Escape');
  await expect(contrastSwitch(page)).toHaveCount(0);
};

test('預設是原型的顏色，打開提高對比後換成 WCAG AA 的顏色', async ({ page }) => {
  await page.goto('/');
  await expectHomePage(page);
  await expectContrast(page, 'normal');

  await appearanceButton(page).click();
  await expect(contrastSwitch(page)).not.toBeChecked();
  await contrastSwitch(page).click();
  // The menu stays open, so that the visitor sees the change.
  await expect(contrastSwitch(page)).toBeChecked();
  await expectContrast(page, 'more');

  await contrastSwitch(page).click();
  await expect(contrastSwitch(page)).not.toBeChecked();
  await expectContrast(page, 'normal');
});

test('只用鍵盤切換提高對比，關閉後焦點回到外觀按鈕', async ({ page }) => {
  await page.goto('/');
  await expectHomePage(page);
  await page.keyboard.press('Tab');
  await expect(appearanceButton(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('radio', { name: '跟隨系統' })).toBeFocused();

  // The options are one stop of the Tab key, and the switch is the next.
  await page.keyboard.press('Tab');
  await expect(contrastSwitch(page)).toBeFocused();
  await page.keyboard.press('Space');
  await expect(contrastSwitch(page)).toBeChecked();
  await expectContrast(page, 'more');
  await page.keyboard.press('Enter');
  await expect(contrastSwitch(page)).not.toBeChecked();
  await page.keyboard.press('Space');
  await expect(contrastSwitch(page)).toBeChecked();

  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('radio', { name: '跟隨系統' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(contrastSwitch(page)).toHaveCount(0);
  await expect(appearanceButton(page)).toBeFocused();
  await expectContrast(page, 'more');
});

test('與淺色、深色、跟隨系統任意組合', async ({ page }) => {
  await page.goto('/');
  await expectHomePage(page);
  for (const [name, theme] of [
    ['深色', 'dark'],
    ['淺色', 'light'],
    ['跟隨系統', 'light'],
  ] as const) {
    for (const on of [true, false]) {
      await appearanceButton(page).click();
      await page.getByRole('radio', { name }).click();
      await turnContrast(page, on);
      await expect(root(page)).toHaveAttribute('data-theme', theme);
      await expectContrast(page, on ? 'more' : 'normal');
    }
  }

  // Choosing a theme keeps the contrast.
  await turnContrast(page, true);
  await appearanceButton(page).click();
  await page.getByRole('radio', { name: '深色' }).click();
  await expect(root(page)).toHaveAttribute('data-theme', 'dark');
  await expectContrast(page, 'more');
});

test('記住選擇：重新整理、換頁與重新開啟都維持，結果頁也能切換', async ({ page, context }) => {
  await page.goto('/');
  await turnContrast(page, true);

  await page.reload();
  await expectContrast(page, 'more');
  await appearanceButton(page).click();
  await expect(contrastSwitch(page)).toBeChecked();
  await page.keyboard.press('Escape');

  await searchFor(page, '小王子');
  await expect(root(page)).toHaveAttribute('data-contrast', 'more');

  await page.close();
  const reopened = await context.newPage();
  await reopened.goto('/searches?q=小王子');
  await expect(root(reopened)).toHaveAttribute('data-contrast', 'more');
  // The results page has the switch in 更多操作.
  await (await openMore(reopened)).getByRole('switch', { name: '提高對比' }).setChecked(false);
  await expect(root(reopened)).toHaveAttribute('data-contrast', 'normal');
  await reopened.goto('/');
  await expectContrast(reopened, 'normal');
});

test('在另一個分頁切換，這個分頁跟著變', async ({ page, context }) => {
  await page.goto('/');
  await expectContrast(page, 'normal');

  const otherTab = await context.newPage();
  await otherTab.goto('/');
  await turnContrast(otherTab, true);

  await expectContrast(page, 'more');
});

test.describe('系統要求提高對比', () => {
  test.use({ contrast: 'more' });

  test('沒有手動選擇時預設開啟，並隨系統即時改變', async ({ page }) => {
    await page.goto('/');
    await expectContrast(page, 'more');
    await appearanceButton(page).click();
    await expect(contrastSwitch(page)).toBeChecked();
    await page.keyboard.press('Escape');

    await page.emulateMedia({ contrast: 'no-preference' });
    await expectContrast(page, 'normal');
    await page.emulateMedia({ contrast: 'more' });
    await expectContrast(page, 'more');
  });

  test('手動關掉後，系統改變時不跟著變', async ({ page }) => {
    await page.goto('/');
    await turnContrast(page, false);
    await expectContrast(page, 'normal');

    for (const contrast of ['no-preference', 'more'] as const) {
      await page.emulateMedia({ contrast });
      await expect(root(page)).toHaveAttribute('data-contrast', 'normal');
    }
    await page.reload();
    await expectContrast(page, 'normal');
  });

  test('第一個畫面就是提高對比的顏色', async ({ page }) => {
    // Without the app's code, the page stays at what a visitor sees before React renders.
    await page.route('**/*.js', (route) => route.abort());
    await page.goto('/');
    await expect(appearanceButton(page)).toHaveCount(0);
    await expect(root(page)).toHaveAttribute('data-contrast', 'more');
  });
});

test('手動打開後，第一個畫面就是提高對比的顏色', async ({ page }) => {
  await page.goto('/');
  await turnContrast(page, true);

  await page.route('**/*.js', (route) => route.abort());
  await page.reload();
  await expect(appearanceButton(page)).toHaveCount(0);
  await expect(root(page)).toHaveAttribute('data-contrast', 'more');
  // The colors come from the style sheet, which needs no script.
  await expect(page.locator('body')).toHaveCSS('color', 'rgb(48, 35, 27)');
  expect(
    await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--color-focus').trim(),
    ),
  ).toBe('#006857');
});

test('讀不到儲存空間時，跟著系統而且不報錯', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('Access is denied.', 'SecurityError');
      },
    }),
  );
  await page.emulateMedia({ contrast: 'more' });
  await page.goto('/');
  await expectContrast(page, 'more');
  await turnContrast(page, false);
  await expectContrast(page, 'normal');
  expect(errors).toEqual([]);
});

test('切換提高對比不搜尋，不清掉輸入中的字，也不改書店選取', async ({ page, api }) => {
  await page.goto('/');
  await applyHomeFilter(page, [kobo.displayName, pubu.displayName]);
  await keywordInput(page).fill('小王子');

  await turnContrast(page, true);
  await turnContrast(page, false);

  await expect(keywordInput(page)).toHaveValue('小王子');
  await expectHomePage(page);
  expect(api.receivedSearches).toEqual([]);

  await searchFor(page, '小王子');
  await expect.poll(() => api.receivedSearches).toHaveLength(1);
  expect(api.receivedSearches[0].bookstoreIds).toEqual([kobo.id, pubu.id]);
});

/**
 * How well the track of the switch shows while it is off: the contrast between the same pixels
 * with and without the track, its knob hidden in both. Returns the contrast that 2% of the pixels
 * reach, which is about the edge of the track.
 */
const offTrackContrast = async (page: Page) => {
  const track = contrastSwitch(page);
  const box = await track.boundingBox();
  if (!box) throw new Error('The switch is not on the page.');
  const clip = { x: box.x - 4, y: box.y - 4, width: box.width + 8, height: box.height + 8 };
  const style = (value: string) =>
    track.evaluate((element, css) => {
      if (!(element instanceof HTMLElement)) return;
      element.style.cssText = css;
      element.querySelector('span')?.style.setProperty('visibility', 'hidden');
    }, value);

  await page.mouse.move(0, 0);
  await style('');
  const withTrack = (await page.screenshot({ clip })).toString('base64');
  await style('background: none; box-shadow: none;');
  const withoutTrack = (await page.screenshot({ clip })).toString('base64');
  await style('');
  await track.evaluate((element) => element.querySelector('span')?.style.removeProperty('visibility'));

  return page.evaluate(async (screenshots) => {
    const [first, second] = await Promise.all(
      screenshots.map(async (png) => {
        const image = new Image();
        image.src = `data:image/png;base64,${png}`;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('The browser has no canvas.');
        context.drawImage(image, 0, 0);
        return context.getImageData(0, 0, image.width, image.height).data;
      }),
    );
    const channel = (value: number) =>
      value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4;
    const luminance = (data: Uint8ClampedArray, index: number) =>
      0.2126 * channel(data[index]) + 0.7152 * channel(data[index + 1]) + 0.0722 * channel(data[index + 2]);
    const contrasts: number[] = [];
    for (let index = 0; index < first.length; index += 4) {
      const [a, b] = [luminance(first, index), luminance(second, index)];
      contrasts.push((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
    }
    contrasts.sort((a, b) => b - a);
    return contrasts[Math.floor(contrasts.length * 0.02)];
  }, [withTrack, withoutTrack]);
};

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`提高對比的開關（${colorScheme === 'light' ? '淺色' : '深色'}）`, () => {
    test.use({ colorScheme, contextOptions: { reducedMotion: 'no-preference' } });

    test('關閉時看得到軌道的邊，首頁與手機結果頁都是；打開時和選中的外觀同色', async ({
      page,
    }) => {
      await page.goto('/');
      await expectHomePage(page);
      await appearanceButton(page).click();
      await expect(contrastSwitch(page)).not.toBeChecked();
      expect(await offTrackContrast(page)).toBeGreaterThanOrEqual(3);

      await contrastSwitch(page).click();
      await expect(contrastSwitch(page)).toBeChecked();
      // The knob moves to the right end, and the track turns the green of the chosen option.
      const chosen = page.getByRole('radio', { checked: true });
      const background = (element: ReturnType<Page['getByRole']>) =>
        element.evaluate((node) => getComputedStyle(node).backgroundImage);
      await expect.poll(() => background(contrastSwitch(page))).toBe(await background(chosen));
      await contrastSwitch(page).click();
      await page.keyboard.press('Escape');

      await page.setViewportSize({ width: 390, height: 844 });
      await searchFor(page, '小王子');
      await expectResultsPage(page);
      await openMore(page);
      await expect(contrastSwitch(page)).not.toBeChecked();
      expect(await offTrackContrast(page)).toBeGreaterThanOrEqual(3);
    });
  });
}
