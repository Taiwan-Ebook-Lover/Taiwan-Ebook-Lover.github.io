# 錯誤監控

網站用 Sentry 記錄錯誤（見 [ADR 0007](adr/0007-sentry-replaces-logrocket.md)）。建置時沒有 `VITE_SENTRY_DSN`，就不會包含 Sentry。

`pnpm start` 不會載入 Sentry，就算 `.env.local` 寫了 DSN 也一樣。但是 `pnpm build` 會讀 `.env.local`，所以用真的 DSN 建置後，`pnpm preview` 會把事件送到真的 Sentry。本機建置請不要設定 DSN，或使用 [E2E 測試](e2e.md)用的假 DSN。

Release 與 Redeploy 的 workflow 使用這些設定：

| 名稱 | GitHub 的位置 | 用途 |
|---|---|---|
| `VITE_SENTRY_DSN` | variable | 網站送資料的位址，會公開在網站的程式裡 |
| `SENTRY_ORG`、`SENTRY_PROJECT` | variable | source map 上傳到哪個專案 |
| `SENTRY_AUTH_TOKEN` | secret | 上傳 source map 的權限 |

四個都有才會上傳 source map。`pnpm check:source-maps` 檢查 `build` 裡沒有 source map。
