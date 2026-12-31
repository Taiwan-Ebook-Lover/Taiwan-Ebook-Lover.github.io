# 開發指南

## 環境

Node.js 用 [`.nvmrc`](../.nvmrc) 的版本，pnpm 用 `package.json` 裡 `packageManager` 的版本。Node.js 26 不再附 corepack，用 `npm install --global pnpm` 安裝 pnpm；要繼續用 corepack，先更新到 0.37 以上。

```bash
pnpm install
pnpm start
```

環境變數列在 `.env.example`。

## 分支

從 `main` 開分支，命名為 `<type>/<簡短描述>`：

- `type` 是這個分支主要 commit 的 type，可用的值列在 [`commitlint.config.js`](../commitlint.config.js)。
- 描述用小寫英文，以 `-` 連接，寫這個分支做的事，例如 `feat/results-sort-by-price`、`fix/reload-after-deploy`、`docs/readme-refresh`。
- 前綴只表示工作的類型。工具或 AI agent 預設產生的廠牌前綴，在第一次 push 前改成對應的 type。

## 送 PR 前的檢查

以下三個指令都成功，才算可以送 PR：

```bash
pnpm lint
pnpm typecheck
pnpm build
```

改到使用者看得到的行為時，再照 [`e2e.md`](e2e.md) 對本機的建置跑 E2E。

PR 以 merge commit 併入，所以 PR 內每個 commit 的標題都要符合 Conventional Commits，CI 會逐一檢查。PR 說明照 [`.github/pull_request_template.md`](../.github/pull_request_template.md) 的標題填寫。

## Lint 規則

`pnpm lint` 除了各套件的推薦規則（TypeScript 檔包含會讀型別的規則），還會擋下違反 ADR 的寫法，例如直接使用 `useEffect`、寫死顏色、引入已移除的套件。錯誤訊息會寫明原因與該改用什麼。

這些規則定義在 [`lint/guardrails.mjs`](../lint/guardrails.mjs)，每條都有違規樣本，`pnpm lint` 會先確認樣本仍然被擋下。例外寫成規則的放行路徑，不用 `eslint-disable`。新增或放寬規則的做法見 [ADR 0012](adr/0012-lint-guardrails.md)。
