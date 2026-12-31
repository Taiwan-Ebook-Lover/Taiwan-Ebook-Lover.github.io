import { Page } from '@playwright/test';
import type { MockApi } from './support/mockApi';
import { expect, expectHomePage, keywordInput, searchFor, test } from './support/test';

const homeUrl = 'https://taiwan-ebook-lover.github.io/';

/** The tags of a page as a crawler that does not run JavaScript reads them. */
const staticTags = async (page: Page, path: string) => {
  const response = await page.request.get(path);
  return page.evaluate(
    (html) => {
      const parsed = new DOMParser().parseFromString(html, 'text/html');
      const tags = [...parsed.querySelectorAll('meta[name], meta[property]')];
      return {
        title: parsed.title,
        meta: Object.fromEntries(
          tags.map((tag) => [
            tag.getAttribute('name') ?? tag.getAttribute('property'),
            tag.getAttribute('content') ?? '',
          ]),
        ) as Record<string, string>,
        hasCanonical: !!parsed.querySelector('link[rel="canonical"]'),
        scripts: [...parsed.scripts].map((script) => ({
          type: script.type,
          src: script.getAttribute('src') ?? '',
          text: script.text,
        })),
      };
    },
    await response.text(),
  );
};

test.describe('不執行 JS 的爬蟲', () => {
  test('首頁有標題、說明、網址與分享預覽', async ({ page }) => {
    const { title, meta, hasCanonical } = await staticTags(page, '/');

    expect(title).toBe('台灣電子書搜尋');
    expect(meta.description).toBe('台灣電子書搜尋服務，一次搜齊各大台灣線上書店，輕鬆比價。');
    expect(meta).toMatchObject({
      'og:title': title,
      'og:description': meta.description,
      'og:url': homeUrl,
      'og:type': 'website',
      'twitter:card': 'summary_large_image',
      'twitter:title': title,
      'twitter:description': meta.description,
      'twitter:image': meta['og:image'],
    });
    expect(meta).not.toHaveProperty('robots');
    // The results pages share this HTML, so a canonical link would contradict their noindex.
    expect(hasCanonical).toBe(false);
  });

  test('分享預覽圖由網站提供，尺寸與宣告相符', async ({ page, request }) => {
    const { meta } = await staticTags(page, '/');
    const imageUrl = new URL(meta['og:image']);
    expect(imageUrl.origin).toBe(new URL(homeUrl).origin);

    const response = await request.get(imageUrl.pathname);
    expect(response.headers()['content-type']).toBe('image/png');
    // A PNG file stores its width and height at bytes 16 and 20.
    const image = await response.body();
    expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1200, 630]);
    expect([meta['og:image:width'], meta['og:image:height']]).toEqual(['1200', '630']);
  });

  test('JSON-LD 只有網站名稱與網址', async ({ page }) => {
    const { scripts } = await staticTags(page, '/');
    const blocks = scripts.filter(({ type }) => type === 'application/ld+json');

    expect(blocks.map(({ text }) => JSON.parse(text) as unknown)).toEqual([
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: '台灣電子書搜尋',
        url: homeUrl,
      },
    ]);
  });

  test('深層連結的 404 頁與首頁有相同的分享預覽', async ({ page }) => {
    const sharePreview = async (path: string) => {
      const { title, meta, hasCanonical } = await staticTags(page, path);
      const tags = Object.entries(meta).filter(([name]) =>
        /^(description$|og:|twitter:)/.test(name),
      );
      return { title, tags, hasCanonical };
    };

    expect(await sharePreview('/404.html')).toEqual(await sharePreview('/'));
  });

  test('robots.txt 全開放並指向 sitemap', async ({ request }) => {
    const lines = (await (await request.get('/robots.txt')).text())
      .split('\n')
      .filter((line) => line && !line.startsWith('#'));

    expect(lines).toEqual(['User-agent: *', 'Disallow:', `Sitemap: ${homeUrl}sitemap.xml`]);
  });

  test('sitemap 只列首頁', async ({ request }) => {
    const sitemap = await (await request.get('/sitemap.xml')).text();

    expect([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url)).toEqual([homeUrl]);
  });
});

test('GA 只用有效的評估 ID 載入', async ({ page }) => {
  const { scripts } = await staticTags(page, '/');

  // A build without an ID, such as the one in CI, must not contain the tag at all.
  for (const { src, text } of scripts) {
    if (src.includes('/gtag/js')) expect(src).toMatch(/\?id=G-[A-Z0-9]+$/);
    expect(text).not.toMatch(/gtag\('config', '(undefined)?'\)/);
  }
});

test.describe('搜尋結果頁不給搜尋引擎索引', () => {
  test('進結果頁加上 noindex，回首頁後移除', async ({ page }) => {
    const robots = page.locator('head > meta[name="robots"]');
    await page.goto('/');
    await expectHomePage(page);
    await expect(robots).toHaveCount(0);

    await searchFor(page, '小王子');
    await expect(page).toHaveURL((url) => url.pathname.startsWith('/searches'));
    await expect(robots).toHaveAttribute('content', 'noindex');

    await page.getByRole('link', { name: '回首頁' }).click();
    await expectHomePage(page);
    await expect(robots).toHaveCount(0);
  });

  test('直接開啟深層連結，還原網址並加上 noindex', async ({ page, api }) => {
    const robots = page.locator('head > meta[name="robots"]');
    const { id } = api.addRecord('小王子');
    await page.goto(`/searches/${id}`);
    await expect(page).toHaveURL((url) => url.pathname === `/searches/${id}`);
    await expect(robots).toHaveAttribute('content', 'noindex');

    await page.goto(`/searches?q=${encodeURIComponent('王子 & 公主')}`);
    await expect(page).toHaveURL((url) => url.pathname.startsWith('/searches'));
    await expect(keywordInput(page)).toHaveValue('王子 & 公主');
    await expect(robots).toHaveAttribute('content', 'noindex');
  });
});

test.describe('搜尋紀錄頁的每個狀態都加上 noindex', () => {
  const states: Array<{
    name: string;
    open: (page: Page, api: MockApi) => Promise<void>;
  }> = [
    {
      name: '載入中',
      open: async (page, api) => {
        const { id } = api.addRecord('小王子');
        await page.route(`**/v1/searches/${id}`, () => new Promise(() => {}));
        await page.goto(`/searches/${id}`);
        await expect(page.getByText('正在開啟搜尋結果')).toBeVisible();
      },
    },
    {
      name: '查無結果',
      open: async (page, api) => {
        const { id, results } = api.addRecord('小王子');
        for (const result of results) result.books = [];
        await page.goto(`/searches/${id}`);
        await expect(page.getByText('查無搜尋結果')).toBeVisible();
      },
    },
    {
      name: '搜尋出錯',
      open: async (page, api) => {
        const { id } = api.addRecord('小王子');
        await page.route(`**/v1/searches/${id}`, (route) => route.fulfill({ status: 500 }));
        await page.goto(`/searches/${id}`);
        await expect(page.getByText('暫時無法取得搜尋結果，請稍後再試。')).toBeVisible();
      },
    },
    {
      name: '找不到紀錄',
      open: async (page) => {
        await page.goto('/searches/doesNotExist');
        await expect(page.getByText('分享連結可能已失效，請重新搜尋。')).toBeVisible();
      },
    },
  ];

  for (const { name, open } of states) {
    test(name, async ({ page, api }) => {
      await open(page, api);
      await expect(page.locator('head > meta[name="robots"]')).toHaveAttribute(
        'content',
        'noindex',
      );
    });
  }
});
