import type { Page } from '@playwright/test';
import { readmoo } from './mockApi';
import { bookTitles, expect, expectHomePage, searchFor } from './test';

export interface PageState {
  name: string;
  /** Defaults to the viewport of the Playwright config. */
  viewport?: { width: number; height: number };
  /** Brings a new page into this state, and fails when it cannot. */
  open: (page: Page) => Promise<void>;
}

const phone = { width: 390, height: 844 };

const openHome = async (page: Page) => {
  await page.goto('/');
  await expectHomePage(page);
};

const openResults = async (page: Page) => {
  await openHome(page);
  await searchFor(page, '小王子');
  await expect(bookTitles(page).first()).toBeVisible();
};

/** The states that the accessibility checks cover. Add a state here to have it checked. */
export const pageStates: PageState[] = [
  { name: '首頁', open: openHome },
  {
    name: '首頁：篩選書店打開',
    open: async (page) => {
      await openHome(page);
      await page.getByRole('button', { name: '篩選書店' }).click();
      await expect(page.getByRole('checkbox', { name: readmoo.displayName })).toBeVisible();
    },
  },
  {
    name: '首頁：排序選單打開',
    open: async (page) => {
      await openHome(page);
      await page.getByText('綜合排序', { exact: true }).filter({ visible: true }).click();
      await expect(page.getByText('價格由低至高', { exact: true })).toBeVisible();
    },
  },
  {
    name: '首頁：支援書店列表打開',
    open: async (page) => {
      await openHome(page);
      await page.getByText(/哪 \d+ 間台灣線上電子書店/).click();
      await expect(page.getByRole('link', { name: readmoo.displayName })).toBeVisible();
    },
  },
  { name: '首頁（手機寬度）', viewport: phone, open: openHome },
  {
    name: '首頁（手機寬度）：Get App 對話框打開',
    viewport: phone,
    open: async (page) => {
      await openHome(page);
      await page.getByRole('button', { name: 'Get App' }).click();
      await expect(page.getByRole('dialog', { name: 'Get App' })).toBeVisible();
    },
  },
  { name: '結果頁', open: openResults },
  {
    name: '結果頁：篩選書店打開',
    open: async (page) => {
      await openResults(page);
      await page.getByRole('button', { name: '篩選書店' }).click();
      await expect(page.getByRole('checkbox', { name: readmoo.displayName })).toBeVisible();
    },
  },
  {
    name: '結果頁（手機寬度）：搜尋面板打開',
    viewport: phone,
    open: async (page) => {
      await openResults(page);
      await page.getByRole('button', { name: '打開搜尋面板' }).click();
      await expect(page.getByRole('dialog', { name: '搜尋' })).toBeVisible();
    },
  },
  {
    name: '結果頁：分享視窗打開',
    open: async (page) => {
      await page.addInitScript(() => {
        Object.defineProperty(Navigator.prototype, 'share', { value: undefined });
      });
      await openResults(page);
      await page.getByRole('button', { name: '分享' }).click();
      await expect(page.getByRole('dialog', { name: '分享' })).toBeVisible();
    },
  },
];
