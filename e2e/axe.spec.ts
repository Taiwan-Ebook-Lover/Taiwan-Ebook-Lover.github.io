import AxeBuilder from '@axe-core/playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { pageStates } from './support/pageStates';
import { test } from './support/test';

const resultsDir = 'quality-results/axe';

// Violations never fail these tests (ADR 0010). They are written to files, and
// quality/report.mjs puts them in the pull request comment. A test fails only when the
// page cannot be brought into its state.
pageStates.forEach(({ name, viewport, open }, index) => {
  test(`axe：${name}`, async ({ page }) => {
    const save = async (violations: unknown) => {
      await mkdir(resultsDir, { recursive: true });
      await writeFile(`${resultsDir}/${index}.json`, JSON.stringify({ name, violations }));
    };
    // Stays in place when the test fails, so that the report shows the state as not checked.
    await save(null);

    if (viewport) await page.setViewportSize(viewport);
    await open(page);
    // Ends running transitions at once. Otherwise axe reads a color between two states.
    await page.addStyleTag({
      content: '*, ::before, ::after { transition: none !important; animation: none !important; }',
    });
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();

    await save(
      violations.map(({ id, help, helpUrl, nodes }) => ({
        id,
        help,
        helpUrl,
        elements: nodes.map(({ target, any, all, none }) => ({
          selector: target.join(' '),
          reason: [...any, ...all, ...none][0]?.message,
        })),
      })),
    );
  });
});
