---
status: accepted
---

# 測試只做 Playwright E2E，先對舊版寫成驗收基準

現況沒有任何測試。重寫的第一階段要維持舊版全部功能（見 ADR 0002），需要一套能證明「功能沒有掉」的驗收方式。

決定：

- 只寫 E2E，不寫 unit test。
- 工具用 Playwright。
- 先對線上舊版寫 E2E，作為重寫的驗收基準，再開發新版；新版跑過同一套測試才合併。

## Considered Options

- **Unit test**：不寫。第一階段的目標是對外行為不變，E2E 直接驗證這一點。

## Consequences

- E2E 要在新版動工前完成，第一階段的開發排在它之後。
- 無障礙檢查與部分手動檢查也接在 Playwright 裡（見 ADR 0010）。
