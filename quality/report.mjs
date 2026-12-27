// Prints the Markdown report of the measurements in quality-results.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';

const LCP_TARGET_SECONDS = 3;
// GitHub rejects a comment of more than 65,536 characters.
const MAX_ELEMENTS_PER_REASON = 20;
const lighthouseDir = 'quality-results/lighthouse';
const axeDir = 'quality-results/axe';
const focusDir = 'quality-results/focus';
const FOCUS_CONTRAST_TARGET = 3;
const { COMMIT_SHA, BASE_REF, RUN_URL } = process.env;

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const seconds = (ms) => (ms / 1000).toFixed(2);

const median = (values) => {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = sorted.length / 2;
  return (sorted[Math.ceil(middle) - 1] + sorted[Math.floor(middle)]) / 2;
};

const lcpTable = () => {
  const manifest = `${lighthouseDir}/manifest.json`;
  if (!existsSync(manifest)) return '⚠️ 這次沒有量到 LCP，原因見執行紀錄。';

  // The paths in the manifest are absolute, and the files may come from another machine.
  const runs = readJson(manifest).map(({ url, jsonPath }) => ({
    path: decodeURIComponent(url.replace(/^https?:\/\/[^/]+/, '')),
    lcp: readJson(`${lighthouseDir}/${basename(jsonPath)}`).audits['largest-contentful-paint']
      .numericValue,
  }));
  const rows = [...new Set(runs.map(({ path }) => path))].map((path) => {
    const all = runs.filter((run) => run.path === path).map(({ lcp }) => lcp);
    const measured = all.filter(Number.isFinite);
    const values = all.map((lcp) => (Number.isFinite(lcp) ? seconds(lcp) : '失敗')).join('、');
    if (!measured.length) return `| \`${path}\` | 失敗 | ⚠️ 沒有結果 | ${values} |`;
    const result = seconds(median(measured));
    const verdict = Number(result) <= LCP_TARGET_SECONDS ? '✅ 以內' : '⚠️ 超過';
    return `| \`${path}\` | **${result} 秒** | ${verdict} | ${values} |`;
  });
  return [
    `| 頁面 | LCP 中位數 | 對照 ${LCP_TARGET_SECONDS} 秒 | 各次（秒） |`,
    '|---|---|---|---|',
    ...rows,
  ].join('\n');
};

// What is known and left for later. The report still shows it, but apart from what is new.
const knownIssues = [
  {
    label: '已知，由 #162 追蹤',
    // The pairs of text and background in #162. Another pair is new, also in the light theme.
    matches: ({ look, id, reason }) =>
      look === 'light' &&
      id === 'color-contrast' &&
      [
        ['#8c8c8c', '#f5f5f5'],
        ['#8c8c8c', '#ffffff'],
        ['#37c2b0', '#f5f5f5'],
        ['#37c2b0', '#ffffff'],
        ['#05b39c', '#ffffff'],
        ['#ffffff', '#05b39c'],
      ].some(([text, background]) =>
        reason.includes(`foreground color: ${text}, background color: ${background},`),
      ),
  },
  {
    label: '已知，預設外觀照原型（#203）',
    // The default look keeps the colors of the prototype. WCAG AA is measured with 提高對比, the
    // two columns on the right, where a contrast violation is new (ADR 0014).
    matches: ({ look, id }) => !look.endsWith('-more') && id === 'color-contrast',
  },
  {
    label: '已知，來自 Radix Select',
    // An open menu hides the page from screen readers, but the page stays focusable.
    // e2e/keyboard.spec.ts checks that the focus cannot leave the menu.
    matches: ({ state, id }) => id === 'aria-hidden-focus' && state.includes('選單打開'),
  },
];

const looks = {
  light: '淺色',
  dark: '深色',
  'light-more': '淺色（提高對比）',
  'dark-more': '深色（提高對比）',
};

/** Filled from the results, because the link of a rule depends on the version of axe. */
const helpUrls = {};

const groupBy = (items, key) => Object.entries(Object.groupBy(items, key));

const axeCell = (results, violations) => {
  if (!results) return '⚠️ 沒有檢查到';
  if (!violations.length) return '✅ 0';
  const count = (items) =>
    groupBy(items, ({ id }) => id).map(([id, elements]) => `\`${id}\` ${elements.length}`);
  const added = violations.filter(({ known }) => !known);
  const known = violations.filter(({ known }) => known);
  return [
    ...(added.length ? [`⚠️ 新增：${count(added).join('、')}`] : []),
    ...(known.length ? [`已知：${count(known).join('、')}`] : []),
  ].join('<br>');
};

/** Lists the reasons, and for each reason the elements with the states they were found in. */
const axeDetails = (violations) =>
  groupBy(violations, ({ id, reason }) => `[\`${id}\`](${helpUrls[id]})：${reason}`).flatMap(
    ([reason, elements]) => {
      const places = groupBy(elements, ({ selector }) => selector).map(
        ([selector, found]) =>
          `  - \`${selector}\`（${found[0].state}${found.length > 1 ? `等 ${found.length} 處` : ''}）`,
      );
      const hidden = places.length - MAX_ELEMENTS_PER_REASON;
      return [
        `- ${reason}`,
        ...places.slice(0, MAX_ELEMENTS_PER_REASON),
        ...(hidden > 0 ? [`  - 另外 ${hidden} 個元素`] : []),
      ];
    },
  );

const axeReport = () => {
  const files = existsSync(axeDir) ? readdirSync(axeDir) : [];
  if (!files.length) return '⚠️ 這次沒有執行 axe 檢查，原因見執行紀錄。';

  const states = files
    .toSorted((a, b) => parseInt(a) - parseInt(b))
    .map((file) => readJson(`${axeDir}/${file}`));
  // One entry for each element that breaks a rule, in one state and one color scheme.
  const all = states.flatMap(({ name: state, results }) =>
    Object.entries(results).flatMap(([look, violations]) =>
      violations.flatMap(({ id, helpUrl, elements }) => {
        helpUrls[id] = helpUrl;
        return elements.map(({ selector, reason }) => {
          const violation = { state, look, id, selector, reason };
          const known = knownIssues.find(({ matches }) => matches(violation))?.label;
          return { ...violation, known };
        });
      }),
    ),
  );

  const rows = states.map(({ name, results }) => {
    const cells = Object.keys(looks).map((key) =>
      axeCell(
        results[key],
        all.filter(({ state, look }) => state === name && look === key),
      ),
    );
    return `| ${name} | ${cells.join(' | ')} |`;
  });
  const added = all.filter(({ known }) => !known);
  const groups = [
    ...(added.length ? [['新增的違規', added]] : []),
    ...groupBy(
      all.filter(({ known }) => known),
      ({ known }) => known,
    ),
  ];
  return [
    added.length ? `⚠️ 有 ${added.length} 處新增的違規。` : '✅ 沒有新增的違規。',
    '',
    `| 頁面狀態 | ${Object.values(looks).join(' | ')} |`,
    '|---|---|---|---|---|',
    ...rows,
    ...groups.flatMap(([title, violations]) => [
      '',
      `<details${violations === added ? ' open' : ''}>`,
      `<summary>${title}（${violations.length} 處）</summary>`,
      '',
      ...axeDetails(violations),
      '',
      '</details>',
    ]),
  ].join('\n');
};

const focusReport = () => {
  const files = existsSync(focusDir) ? readdirSync(focusDir) : [];
  if (!files.length) return '這次沒有量焦點的對比，它在 `e2e/focus.spec.ts`。';

  const lowest = {};
  const states = files.map((file) => readJson(`${focusDir}/${file}`));
  const missing = states.filter(({ measured }) => !measured).map(({ name }) => name);
  const note = missing.length ? [`⚠️ 沒有量到：${missing.join('、')}`, ''] : [];
  const keys = Object.keys(looks);
  for (const { element, contrasts } of states.flatMap(({ measured }) => measured ?? [])) {
    const known = (lowest[element] ??= contrasts);
    lowest[element] = Object.fromEntries(
      keys.map((key) => [key, Math.min(known[key] ?? Infinity, contrasts[key] ?? Infinity)]),
    );
  }
  const weak = Object.entries(lowest).filter(([, contrasts]) =>
    keys.some((key) => contrasts[key] < FOCUS_CONTRAST_TARGET),
  );
  if (!weak.length) {
    return [...note, `量到的元素，焦點對比都達到 ${FOCUS_CONTRAST_TARGET}:1。`].join('\n');
  }

  const cell = (contrast) =>
    Number.isFinite(contrast)
      ? `${contrast < FOCUS_CONTRAST_TARGET ? '⚠️ ' : ''}${contrast.toFixed(2)}`
      : '沒有量';
  // Elements with the same style have the same contrasts, such as all bookstores of the filter.
  const groups = groupBy(
    weak,
    ([, contrasts]) => `${keys.map((key) => cell(contrasts[key])).join(' | ')} |`,
  );
  const rows = groups.map(([contrasts, elements]) => {
    const names = elements.slice(0, 4).map(([element]) => element);
    const rest = elements.length - names.length;
    return `| ${names.join('、')}${rest ? ` 等 ${elements.length} 個` : ''} | ${contrasts}`;
  });
  return [
    ...note,
    `焦點對比低於 ${FOCUS_CONTRAST_TARGET}:1 的元素。數字是同一個位置聚焦前後的對比。提高對比的焦點看不見時，E2E 會失敗；預設外觀照原型的焦點色，只列出不擋。`,
    '',
    `| 元素 | ${Object.values(looks).join(' | ')} |`,
    '|---|---|---|---|---|',
    ...rows,
  ].join('\n');
};

const source = [
  COMMIT_SHA && `commit ${COMMIT_SHA}${BASE_REF ? `（併入 \`${BASE_REF}\` 後的結果）` : ''}`,
  RUN_URL && `[執行紀錄](${RUN_URL})`,
].filter(Boolean);

console.log(`## 品質量測

${[...source, '只提供資訊，不擋 CI 與部署'].join(' · ')}

### LCP

${lcpTable()}

用 Lighthouse 的手機模擬（慢速 4G）量 \`vite preview\`，API 是假資料，不載入外部網站。這裡只用來看這次改動有沒有讓 LCP 變差；${LCP_TARGET_SECONDS} 秒的目標以線上 web-vitals 的數值為準。

### 無障礙

${axeReport()}

預設外觀照原型的顏色，WCAG AA 以「提高對比」的兩欄為準（ADR 0014）。axe 規則：\`wcag2a\`、\`wcag2aa\`、\`wcag21aa\`、\`wcag22aa\`。axe 只找得到部分問題，0 個違規不等於符合 WCAG AA。

### 焦點

${focusReport()}`);
