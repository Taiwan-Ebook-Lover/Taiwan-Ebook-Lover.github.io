import { mkdir, writeFile } from 'node:fs/promises';
import {
  describeElement,
  isCoveredAfterScroll,
  measureFocusContrast,
  walkFocus,
} from './support/focus';
import {
  isHigherContrast,
  type Look,
  layouts,
  looks,
  pageStates,
  stopMotion,
} from './support/pageStates';
import { bookTitles, expect, expectToolsReady, test } from './support/test';

const resultsDir = 'quality-results/focus';

/**
 * WCAG 2.4.7 asks for a visible focus, but gives no number. The weakest style here that draws a
 * line around the element is the green border of the search field, with 1.57. A menu option that
 * turns from white to light gray has 1.09, and nobody sees that. quality/report.mjs lists what is
 * below the 3:1 of WCAG 1.4.11. Only 提高對比 has to pass: the default look keeps the focus color of
 * the prototype, which is hard to see on the light glass (ADR 0014).
 */
const visibleContrast = 1.5;

// Without motion, every scroll is complete at once.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

pageStates.forEach(({ name, layout, open }, index) => {
  test(`焦點看得見：${name}`, async ({ page, api }) => {
    // Each focused element is measured in four looks, two with 提高對比, which takes twice as long.
    test.slow();
    const measured: Array<{ element: string; contrasts: Record<Look, number> }> = [];
    const save = async (results: typeof measured | null) => {
      await mkdir(resultsDir, { recursive: true });
      await writeFile(`${resultsDir}/${index}.json`, JSON.stringify({ name, measured: results }));
    };
    // Stays in place when the test fails, so that the report shows the state as not measured.
    await save(null);

    await page.setViewportSize(layouts[layout].viewport);
    await open(page, api);
    await stopMotion(page);
    // An icon alone says nothing to a screen reader.
    for (const role of ['button', 'link', 'tab', 'radio', 'checkbox', 'switch', 'textbox'] as const) {
      await expect(page.getByRole(role, { name: /^\s*$/ }), `沒有名稱的 ${role}`).toHaveCount(0);
    }
    const unreached = await walkFocus(page, async (focused) => {
      const contrasts = await measureFocusContrast(page, focused);
      measured.push({ element: await describeElement(focused), contrasts });
    });

    await save(measured);

    expect(measured.length).toBeGreaterThan(0);
    expect(unreached, '鍵盤到不了的元素').toEqual([]);
    const invisible = measured.filter(({ contrasts }) =>
      looks.some((look) => isHigherContrast(look) && contrasts[look] < visibleContrast),
    );
    expect(invisible, '看不見焦點的元素').toEqual([]);
  });
});

for (const { label, viewport } of Object.values(layouts)) {
  test(`焦點不被黏住的書店分頁蓋住${label}`, async ({ page, api }) => {
    await page.setViewportSize(viewport);
    const { id } = api.addRecord('小王子');
    await page.goto(`/searches/${id}`);
    await expect(bookTitles(page)).toHaveCount(5);
    await expectToolsReady(page);

    const covered: string[] = [];
    const unreached = await walkFocus(page, async (focused) => {
      if (await isCoveredAfterScroll(page, focused)) covered.push(await describeElement(focused));
    });
    expect(unreached, '鍵盤到不了的元素').toEqual([]);
    expect(covered, '被蓋住的元素').toEqual([]);
  });
}
