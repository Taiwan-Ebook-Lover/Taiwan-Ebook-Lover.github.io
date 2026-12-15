# 給 AI agent 的說明

這裡只寫 lint 檢查不到的事。lint 失敗時，照錯誤訊息修改；要新增或放寬規則，見 [ADR 0012](docs/adr/0012-lint-guardrails.md)。

- **名詞**：Release、Deploy、Redeploy 等用語的定義在 [`CONTEXT.md`](CONTEXT.md)，文件、issue 與 PR 都照這份寫。
- **決定**：動手前先讀 [`docs/adr/`](docs/adr/) 裡相關的 ADR。
- **分支**：v3 的 PR 開向長期分支 `v3`，不是 `main`（[ADR 0002](docs/adr/0002-rewrite-in-one-go-on-a-long-lived-branch.md)）。
- **Commit**：每個 commit 的標題都要符合 Conventional Commits，type 決定會不會產生 Release（[ADR 0001](docs/adr/0001-deploy-is-bound-to-release.md)）。不要用 `--no-verify` 跳過 hook。
- **樣式**：Tailwind 的 class 照官方文件使用，有三處不同。預設顏色已移除，只能用 `src/index.css` 的語意色票（lint 會檢查）。基準字級是 14px，所以以 rem 計算的尺寸比文件寫的小，例如 `text-sm` 約 12px。`rounded-sm`、`text-base`、`text-lg` 與斷點的值由 `src/index.css` 自訂，以維持舊版外觀。
- **環境**：Node.js 用 [`.nvmrc`](.nvmrc) 的版本，pnpm 用 `package.json` 裡 `packageManager` 的版本。執行 `git commit` 時也要在這個環境。

## E2E

沒有設 `E2E_BASE_URL` 時，測試會打到線上的網站，測不到你的改動。測試本機的改動要先建置、再起 preview：

```bash
export VITE_API_BASE_URL=https://api.invalid VITE_SENTRY_DSN=https://public@sentry.invalid/1 VITE_SENTRY_RELEASE=ebook@0.0.0
pnpm build
pnpm preview --port 4173 --strictPort &
E2E_BASE_URL=http://localhost:4173 pnpm e2e:ci
```

- 改了 `src` 之後要重新建置，preview 只提供 `build` 裡的檔案。
- 用到 4173 以外的 port 時，`E2E_BASE_URL` 要一起改。結束後停掉自己起的 preview。
- 瀏覽器一律用無頭模式：不要加 `--headed` 或 `--ui`，也不要開任何有視窗的瀏覽器。
