import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { type Look, layouts, looks, pageStates, setLook, stopMotion } from './support/pageStates';
import { test } from './support/test';

const resultsDir = 'quality-results/axe';

const findViolations = async (page: Page, look: Look) => {
  await setLook(page, look);
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return violations.map(({ id, help, helpUrl, nodes }) => ({
    id,
    help,
    helpUrl,
    elements: nodes.map(({ target, any, all, none }) => ({
      selector: target.join(' '),
      reason: [...any, ...all, ...none][0]?.message,
    })),
  }));
};

// Violations never fail these tests (ADR 0010). They are written to files, and
// quality/report.mjs puts them in the pull request comment. A test fails only when the
// page cannot be brought into its state.
pageStates.forEach(({ name, layout, open }, index) => {
  test(`axe：${name}`, async ({ page, api }) => {
    const results: Partial<Record<Look, unknown>> = {};
    const save = async () => {
      await mkdir(resultsDir, { recursive: true });
      await writeFile(`${resultsDir}/${index}.json`, JSON.stringify({ name, results }));
    };
    // A look without a result stays in the report as not checked.
    await save();

    await page.setViewportSize(layouts[layout].viewport);
    await open(page, api);
    await stopMotion(page);
    for (const look of looks) {
      results[look] = await findViolations(page, look);
      await save();
    }
  });
});
