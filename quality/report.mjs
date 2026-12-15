// Prints the Markdown report of the measurements in quality-results.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';

const LCP_TARGET_SECONDS = 3;
// GitHub rejects a comment of more than 65,536 characters.
const MAX_ELEMENTS_PER_REASON = 20;
const lighthouseDir = 'quality-results/lighthouse';
const axeDir = 'quality-results/axe';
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

const axeReport = () => {
  const files = existsSync(axeDir) ? readdirSync(axeDir) : [];
  if (!files.length) return '⚠️ 這次沒有執行 axe 檢查，原因見執行紀錄。';

  const states = files
    .toSorted((a, b) => parseInt(a) - parseInt(b))
    .map((file) => readJson(`${axeDir}/${file}`));
  const rows = states.map(({ name, violations }) => {
    if (!violations) return `| ${name} | ⚠️ 沒有檢查到 | 頁面沒有進入這個狀態，見 E2E 的執行紀錄 |`;
    if (!violations.length) return `| ${name} | ✅ 0 | |`;
    const ids = violations.map(({ id, elements }) => `\`${id}\`（${elements.length} 個元素）`);
    return `| ${name} | ⚠️ ${violations.length} | ${ids.join('、')} |`;
  });

  // The same element usually breaks the same rule in several states, so each rule lists its
  // reasons, each reason its elements, and each element the states it was found in.
  const rules = {};
  for (const { name, violations } of states) {
    for (const { id, help, helpUrl, elements } of violations ?? []) {
      const { reasons } = (rules[id] ??= { help, helpUrl, reasons: {} });
      for (const { selector, reason } of elements) {
        ((reasons[reason] ??= {})[selector] ??= []).push(name);
      }
    }
  }
  const details = Object.entries(rules).flatMap(([id, { help, helpUrl, reasons }]) => [
    `- [\`${id}\`](${helpUrl})：\`${help}\``,
    ...Object.entries(reasons).flatMap(([reason, selectors]) => {
      const places = Object.entries(selectors).map(
        ([selector, names]) => `    - \`${selector}\`（${names.join('、')}）`,
      );
      const hidden = places.length - MAX_ELEMENTS_PER_REASON;
      return [
        `  - \`${reason}\``,
        ...places.slice(0, MAX_ELEMENTS_PER_REASON),
        ...(hidden > 0 ? [`    - 另外 ${hidden} 個元素`] : []),
      ];
    }),
  ]);
  return [
    '| 頁面狀態 | 違規規則數 | 規則 |',
    '|---|---|---|',
    ...rows,
    ...(details.length
      ? ['', '<details>', '<summary>違規明細</summary>', '', ...details, '', '</details>']
      : []),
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

axe 規則：\`wcag2a\`、\`wcag2aa\`、\`wcag21aa\`、\`wcag22aa\`。axe 只找得到部分問題，0 個違規不等於符合 WCAG AA。`);
