# 品質量測

每個 PR 會有一則 CI 維護的留言，列出 LCP 與無障礙檢查的結果，每次 push 更新同一則。結果只提供資訊，不擋 CI 與部署（見 [ADR 0010](adr/0010-quality-gates-measured-on-pr.md)）。來自 fork 的 PR 沒有留言權限，結果寫在 `Quality comment` job 的 summary。

在本機跑同樣的量測，並印出同樣的內容：

```bash
pnpm quality
```

- LCP：設定在 [`quality/lighthouserc.cjs`](../quality/lighthouserc.cjs)，用 Lighthouse CI 對 `vite preview` 量 5 次取中位數。
- 無障礙：[`e2e/axe.spec.ts`](../e2e/axe.spec.ts) 檢查 [`e2e/support/pageStates.ts`](../e2e/support/pageStates.ts) 列出的每個頁面狀態，所以也會跟著 E2E 測試執行。每個狀態量四次：淺色、深色，各在預設外觀與「提高對比」下。預設外觀照原型的顏色，它的 `color-contrast` 列為已知；WCAG AA 以提高對比的兩欄為準（[ADR 0014](adr/0014-liquid-glass-phase-two.md#色票)）。焦點的檢查（`e2e/focus.spec.ts`）也一樣，只有提高對比看不見焦點時才讓測試失敗。有違規時測試仍然通過；頁面無法進入某個狀態時，測試才會失敗。新增對話框、選單或頁面時，把它的狀態加進這份清單。
