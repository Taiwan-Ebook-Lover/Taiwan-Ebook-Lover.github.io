---
status: accepted
---

# 周邊套件改原生或升級，Font Awesome 更新，流量分析保留 GA4 gtag

除了 ADR 0003 到 0007 涵蓋的核心套件，現況還有一批周邊套件與追蹤碼：Font Awesome（svg-core 1.2、icons 5.15、react-fontawesome 0.1）、react-lazyload、smoothscroll-polyfill、web-vitals 1、react-gh-corner、react-share 4、lodash-es，以及在 `index.html` 直接嵌入的 GA4 gtag。

決定：

| 套件 | 決定 |
|---|---|
| Font Awesome | 更新到最新版 |
| react-lazyload | 改用瀏覽器原生功能 |
| smoothscroll-polyfill | 改用瀏覽器原生功能 |
| web-vitals | 升級 |
| react-share | 升級 |
| react-gh-corner | 移除，自己做 |
| lodash-es | 不再使用 |
| query-string | 隨 TanStack Router 移除（見 ADR 0006） |
| GA4 | 保留，繼續直接嵌 gtag |

## Considered Options

- **改用 GTM（Google Tag Manager）**：適合要掛多個追蹤碼，或想不改程式碼就調整追蹤；目前只有 GA 一個追蹤碼，多一層容器要維護卻用不到。

## Consequences

- 換頁追蹤靠 GA4 加強型評估的「頁面根據瀏覽器記錄事件而變更」，程式不另外送 page view。已於 2026-12-15 在 GA 後台確認這個選項已開啟。（[ADR 0013](0013-analytics-events-from-code.md) 取代這一點：page view 改由程式送，這個選項要關閉。）
- web-vitals 升級後的數據送進 Sentry（見 ADR 0010）。
- 相依套件變少，Dependabot 要追的更新也跟著變少。
