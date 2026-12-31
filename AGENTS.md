# 給 AI agent 的說明

這裡只寫 lint 檢查不到的事。lint 失敗時，照錯誤訊息修改；要新增或放寬規則，見 [ADR 0012](docs/adr/0012-lint-guardrails.md)。

- **名詞**：Release、Deploy、Redeploy 等用語的定義在 [`CONTEXT.md`](CONTEXT.md)，文件、issue 與 PR 都照這份寫。
- **決定**：動手前先讀 [`docs/adr/`](docs/adr/) 裡相關的 ADR。
- **Branch**：建立分支時命名為 `<type>/<簡短描述>`，type 與 commit 相同；規則見 [`docs/development.md`](docs/development.md#分支)。
- **Commit**：每個 commit 的標題都要符合 Conventional Commits，type 決定會不會產生 Release（[ADR 0001](docs/adr/0001-deploy-is-bound-to-release.md)）。不要用 `--no-verify` 跳過 hook。
- **樣式**：Tailwind 的 class 照官方文件使用，有三處不同。預設顏色已移除，只能用 `src/index.css` 的語意色票（lint 會檢查）。基準字級是 14px，所以以 rem 計算的尺寸比文件寫的小，例如 `text-sm` 約 12px。`rounded-sm`、`text-base`、`text-lg` 與斷點的值由 `src/index.css` 自訂，以維持舊版外觀。第二階段（liquid glass）的色票、霧面玻璃（`glass-*`）與書架背景（`shelf-backdrop`）在 `src/index.css` 的 Phase two 段落，按鈕的共用 class 在 `src/components/glass.ts`；不要在元件裡另寫 `backdrop-filter`。預設外觀照原型的顏色；為了 WCAG AA 調整的值放在 `src/index.css` 最後的「提高對比」區段（`data-contrast="more"`，ADR 0014），新增顏色時兩種狀態都要顧到。
- **環境**：Node.js 用 [`.nvmrc`](.nvmrc) 的版本，pnpm 用 `package.json` 裡 `packageManager` 的版本。執行 `git commit` 時也要在這個環境。

- **E2E**：沒有設 `E2E_BASE_URL` 時，測試會打到線上的網站，測不到你的改動。執行前先讀 [`docs/e2e.md`](docs/e2e.md)。瀏覽器一律用無頭模式。

## 依工作讀的文件

只在做到對應的工作時才讀。

| 工作 | 文件 |
|---|---|
| 安裝環境、啟動網站、分支命名、送 PR 前的檢查、lint 規則 | [`docs/development.md`](docs/development.md) |
| 執行或新增 E2E 測試 | [`docs/e2e.md`](docs/e2e.md) |
| 動到 Sentry、source map 或 Release 的設定 | [`docs/error-monitoring.md`](docs/error-monitoring.md) |
| 看懂 PR 的品質留言，新增對話框、選單或頁面 | [`docs/quality.md`](docs/quality.md) |
| 第二階段改版（liquid glass 的首頁與結果頁）：版面、操作、狀態機與驗收路徑 | [`docs/redesign-spec.md`](docs/redesign-spec.md)，決定見 [ADR 0014](docs/adr/0014-liquid-glass-phase-two.md) |
