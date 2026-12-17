---
status: accepted
---

# 品質門檻 LCP 3 秒與 WCAG AA，在 PR 量測並留言，不擋 CI 與部署

現況沒有任何品質門檻。重寫後要求 LCP 在 3 秒內，無障礙符合 WCAG AA。

**共同原則**：在 PR 量測，結果寫進 PR 留言；每次 push 重新量測並更新同一則留言。量測結果不擋 CI，也不擋部署。

**LCP**：

- PR 上用 Lighthouse CI 對 `vite preview` 的建置結果跑數次，取中位數，看這次改動有沒有讓 LCP 變差。
- 線上真實使用者的 LCP 由 web-vitals 送進 Sentry 追蹤，3 秒的目標以這個為準。

**WCAG AA**，分三層：

- **開發時**：`eslint-plugin-jsx-a11y`。
- **PR**：`@axe-core/playwright` 接在 E2E 裡，檢查 `wcag2a`、`wcag2aa`、`wcag21aa`、`wcag22aa` 規則；涵蓋搜尋結果、深淺色，以及對話框與選單打開的狀態。
- **手動層改自動**：只用鍵盤走完搜尋流程、焦點可見、200% 縮放（以 320px 寬度檢查版面不破）都寫成 Playwright 測試自動跑。這些是一般的 E2E，失敗會擋 CI；焦點的對比是否達到 3:1 只寫進 PR 留言。只剩 VoiceOver 需要真人，在產生 major Release 或大改 UI 前，由維護者在 Mac 上走一遍搜尋流程，約 10 分鐘。

## Considered Options

- **自己用 web-vitals 搭 headless browser 量 LCP**：可行，但 Lighthouse CI 已包好多次量測、取中位數與報告。
- **量測結果擋 CI 或部署**：不採用，只把結果寫進 PR。
- **鍵盤、焦點、縮放列成產生 Release 前的手動清單**：專案沒有 QA，改寫成 Playwright 測試，只留沒辦法可靠自動化的 VoiceOver。

## Consequences

- PR 會多一則由 CI 維護的量測留言，不會每次 push 都新增一則。
- 量測不擋合併，是否接受退步由 review 判斷。
- axe 只抓得到部分無障礙問題，VoiceOver 的朗讀順序與內容仍要靠人檢查。
