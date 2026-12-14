---
status: accepted
---

# 錯誤監控改用 Sentry，取代 LogRocket

現況用 LogRocket 3 記錄錯誤與操作。LogRocket 免費方案每月 1,000 個 session，過去常在月底前就用完額度。第一階段就要接上新的錯誤監控。

決定改用 Sentry 免費方案，設定如下：

- **取樣率**：錯誤 100%；tracing 10%；Replay 一般 session 0%、發生錯誤的 session 100%。開 Spike protection，用 `ignoreErrors` / `denyUrls` 濾掉瀏覽器外掛造成的錯誤。
- **Replay 遮罩**：網站是公開搜尋，沒有登入或個資，關掉文字遮罩（`maskAllText: false`），輸入框與圖片維持 Sentry 預設。
- **網路記錄**：對搜尋 API 開 Replay 的 `networkDetailAllowUrls`，Replay 看得到 request 與 response body。
- **書店失敗回報**：單一書店回傳 `isOkay: false` 時不會拋 JS error，因此主動送一筆 Sentry 訊息，帶書店名稱與 status。
- **Source map**：用 `@sentry/vite-plugin`，Vite 開 `sourcemap: 'hidden'`，在 release workflow 上傳；`SENTRY_AUTH_TOKEN` 放在 GitHub secret；上傳後刪除 `.map`，不放上 GitHub Pages。Sentry release 名稱對應 semantic-release 的版號。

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
- release workflow 需要新增上傳 source map 的步驟與 `SENTRY_AUTH_TOKEN` secret。
- 線上真實使用者的 LCP 由 web-vitals 送進 Sentry 追蹤（見 ADR 0010）。
