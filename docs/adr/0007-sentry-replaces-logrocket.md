---
status: accepted
---

# 錯誤監控改用 Sentry，取代 LogRocket

現況用 LogRocket 3 記錄錯誤與操作。LogRocket 免費方案每月 1,000 個 session，過去常在月底前就用完額度。第一階段就要接上新的錯誤監控。

決定改用 Sentry 免費方案，設定如下：

- **取樣率**：錯誤 100%；tracing 10%；Replay 一般 session 0%、發生錯誤的 session 100%。開 Spike protection，用 `ignoreErrors` / `denyUrls` 濾掉瀏覽器外掛造成的錯誤。tracing 同時記錄 LCP、CLS 與 INP。
- **載入時機**：SDK 壓縮後約 92 KB，頁面載入 3 秒後才下載；先發生錯誤就立刻下載。下載前的錯誤與搜尋 API 的內容會先保留，載入後補送。開發模式（`pnpm start`）不載入。
- **個人資料**：SDK 11 預設會收集 IP 與 cookie，用 `dataCollection` 關掉這兩項。
- **Replay 遮罩**：網站是公開搜尋，沒有登入或個資，關掉文字遮罩（`maskAllText: false`），輸入框與圖片維持 Sentry 預設。
- **網路記錄**：只對搜尋 API 開 Replay 的 `networkDetailAllowUrls`，Replay 看得到 request 與 response body。搜尋條件在網址的參數裡，所以 request 沒有 body。body 超過 15 萬字元的部分會被 Sentry 截掉。
- **書店失敗回報**：單一書店回傳 `isOkay: false` 時不會拋 JS error，因此主動送一筆 Sentry 訊息，帶書店名稱與 status。只在搜尋完成時送，重新開啟搜尋紀錄不會再送。同一頁連續兩筆相同的訊息，SDK 只送第一筆。這種訊息不會觸發 Replay，不佔 Replay 的額度。等級是 warning：失敗的是後端的爬蟲或書店，不是網站本身。warning 開的新 issue 是中優先，不會觸發高優先 issue 的通知；事件突然暴增時 Sentry 會自動調高優先。warning 跟 error 一樣佔錯誤額度。
- **Source map**：用 `@sentry/bundler-plugins` 的 Vite plugin，在 Release 與 Redeploy 的 workflow 建置時上傳；`SENTRY_AUTH_TOKEN` 放在 GitHub secret。有上傳權限時，plugin 自己產生 hidden source map，上傳後不留在輸出目錄，所以不會放上 GitHub Pages；workflow 在部署前再檢查一次。上傳失敗只會在建置紀錄留下錯誤，不擋 Deploy。
- **Release 名稱**：`ebook@X.Y.Z`，`X.Y.Z` 是 semantic-release 的版號。Sentry 要有套件名稱才會當成語意化版本排序。建置早於 Release，所以 workflow 先用 `semantic-release --dry-run` 取得版號。

Sentry 免費方案的額度（2026-12 依官網定價頁）：

| 項目 | 額度 |
|---|---|
| 錯誤 | 每月 5,000 筆 |
| Session replay | 每月 50 個（新帳號前 3 個月 5,000 個） |
| Tracing | 500 萬 spans |
| 使用者 | 1 人 |
| 保留 | 30 天 |
| 限制 | 不含 GitHub、Slack 等第三方整合 |

## Considered Options

- **繼續用 LogRocket**：免費額度常在月底前用完。
- **Sentry Replay 錄所有 session**：Replay 只有每月 50 個，全錄很快就會用完；只錄出錯的 session，額度都花在有問題的過程上。
- **把搜尋關鍵字記成 Sentry tag**：不需要。新版的關鍵字已在 URL 上，Sentry 會隨錯誤記下 URL；真正要看的是 API 的 payload 與 response，由網路記錄處理。

## Consequences

- Replay 會在記憶體保留出錯前的畫面，只有發生錯誤才上傳，沒出錯的 session 不佔額度。
- 線上的 source map 不公開，錯誤堆疊仍能在 Sentry 對回原始碼。
- Release 與 Redeploy 的 workflow 需要 `VITE_SENTRY_DSN`、`SENTRY_ORG`、`SENTRY_PROJECT` 三個 variable 與 `SENTRY_AUTH_TOKEN` secret。
- 線上真實使用者的 LCP 由 Sentry SDK 內建的 web vitals 記錄，只涵蓋 tracing 抽中的 10%（見 ADR 0010）。
- 頁面開啟後 3 秒內就離開、也沒有出錯的造訪，不會有 tracing。
