# 開發環境與送 PR 前的檢查

需要 [`.nvmrc`](../.nvmrc) 指定的 Node.js 與 [pnpm](https://pnpm.io/)（版本寫在 `package.json` 的 `packageManager`）。Node.js 26 不再附 corepack，用 `npm install --global pnpm` 安裝 pnpm；要繼續用 corepack，先更新到 0.37 以上。

```bash
pnpm install
pnpm start
```

環境變數列在 `.env.example`。送出 PR 前執行：

```bash
pnpm lint
pnpm typecheck
pnpm build
```

## Lint 規則

`pnpm lint` 除了各套件的推薦規則（TypeScript 檔包含會讀型別的規則），還會擋下違反 ADR 的寫法，例如直接使用 `useEffect`、寫死顏色、引入已移除的套件。錯誤訊息會寫明原因與該改用什麼。

這些規則定義在 [`lint/guardrails.mjs`](../lint/guardrails.mjs)，每條都有違規樣本，`pnpm lint` 會先確認樣本仍然被擋下。例外寫成規則的放行路徑，不用 `eslint-disable`。新增或放寬規則的做法見 [ADR 0012](adr/0012-lint-guardrails.md)。
