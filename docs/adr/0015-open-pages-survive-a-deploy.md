---
status: accepted
---

# 先前開啟的頁面不依賴 Deploy 會刪除的檔案

Deploy 會移除上一個 Release 的檔案。結果頁、寬版與平板直向的版面、選單等程式原本用到時才下載，所以 Deploy 之前就開著的頁面，之後才去讀舊檔名，得到 404。結果頁的程式由路由載入，讀不到時會重新載入整頁；用 `React.lazy` 載入的版面與選單沒有這個機制，會直接出錯。

決定：頁面 `load` 後 3 秒，在背景載入其餘所有程式。瀏覽器會保留頁面載入過的模組，直到頁面關閉，所以之後的 Deploy 不影響它。3 秒與 Sentry SDK 相同（ADR 0007），不和第一次顯示的內容競爭。

- 分開載入的程式一律寫成 `sitePart(() => import(...))`（[`src/lib/siteParts.ts`](../../src/lib/siteParts.ts)），寫了就會自動提早載入，沒有另外的清單要維護。`guardrails/no-late-part` 擋下沒有包的 `import()`。
- Sentry SDK 有自己的載入時機，不在此列。
- 背景載入失敗時不回報，因為還沒有影響訪客；真的用到時會再讀一次，那次失敗照常送到 Sentry。

## Considered Options

- **在 Sentry 的 `ignoreErrors` 忽略「動態載入失敗」**：訪客的問題還在，而且 Release 真的少了檔案時也看不到。
- **Deploy 保留上一個 Release 的檔案**：也涵蓋下面列出的剩餘情況，但是要改 Release 與 Redeploy 的 workflow，並決定保留幾版、怎麼取得舊檔。剩餘情況如果仍常發生再做。
- **全部併進主程式**：不必背景載入，但是首頁要先下載用不到的程式，拖慢 LCP。

## Consequences

- 每次造訪停留超過 3 秒時，多下載約 38 KB（壓縮後），手機也會下載寬版的程式。
- 仍可能讀不到檔案的情況：開啟頁面後 3 秒內剛好 Deploy，或瀏覽器用快取裡的舊 HTML 開啟頁面。這時行為與之前相同，錯誤會送到 Sentry。
- 背景圖不是程式，不在此列。Deploy 之後在舊頁面換外觀或轉向，可能讀不到書架背景圖。
