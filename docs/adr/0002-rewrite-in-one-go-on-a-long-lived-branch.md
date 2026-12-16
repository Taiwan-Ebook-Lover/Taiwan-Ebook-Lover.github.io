---
status: accepted
---

# 一次重寫，在長期分支完成後以 v3.0.0 一次合併

現有網站建立在 React 17、antd 4、Recoil 0.4、react-query 3、Vite 2 等版本上，幾乎每個核心套件都落後一個以上的 major 版本。系統規模不大，但各套件的版本跳動過大，逐一升級會一直卡在彼此相依的中間狀態。

因此決定一次重寫，不逐頁替換。新版在長期分支開發；重寫期間 main 照常產生 Release 與 Deploy。新版完成並通過 E2E 後一次合併回 main，產生 major Release `v3.0.0`。

重寫分階段進行：

| 階段 | 範圍 | 樣式 |
|---|---|---|
| 第一階段 | 維持舊版全部功能，換上新的基礎設施（見 ADR 0003 到 0007），接上 Sentry | 維持舊版樣式（蒂芬妮綠） |
| 第二階段起 | 逐步改樣式與進階功能 | 改為 liquid glass |

## Considered Options

- **逐頁替換**：新舊套件要長期並存（例如 antd 與 Radix、Recoil 與 Context），每一頁都要處理兩套寫法的銜接；以這個規模，銜接成本高過直接重寫。

## Consequences

- 第一階段畫面與行為都不變，所以 E2E 可以先對線上舊版寫，作為重寫的驗收基準（見 ADR 0008）。例外有兩個：深淺色切換是第一階段新增的功能（見 ADR 0004）；結果頁的手機搜尋面板，書店清單由兩欄改成一欄，因為在窄螢幕上書店名稱會被切掉（#150）。首頁的書店篩選維持兩欄，改成一欄會讓視窗變高而蓋住搜尋框。
- 長期分支內至少要有一個 commit 帶 `BREAKING CHANGE`，semantic-release 才會產生 major Release（見 ADR 0001 與 `release.config.js`）。PR 以 merge commit 併入，預設的合併訊息不符合 commit 規範，不能靠它觸發。
- 重寫期間 main 上的修正不會自動出現在長期分支，需要另外帶過去。
- Liquid glass 不在第一階段範圍。它在手機上 `backdrop-filter` 的效能、文字對比度與無障礙仍待決定，第二階段實作時再量測並另寫 ADR。
