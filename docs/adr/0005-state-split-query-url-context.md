---
status: accepted
---

# 狀態分工：TanStack Query 管 server state，URL 管關鍵字篩選排序，Context 只管其餘 UI 狀態

現況用 Recoil 0.4 存 `booksOrderBy`、`bookstoreKeyword`、`bookstoresFilter`、`searchResults`，資料請求用 react-query 3。搜尋結果同時存在 react-query 與 Recoil 兩處。

決定：

- **Server state**：react-query 3 升到 TanStack Query 5，`searchResults` 只放 Query cache。
- **關鍵字、篩選、排序**：放在 URL search params，由路由的 schema 驗證（見 ADR 0006）。例外是搜尋後的 `/searches/:id`：關鍵字與書店篩選由搜尋紀錄還原，網址只另外帶排序（`?order=`）。
- **其他 UI 狀態**：用 React 原生 Context，只放 URL 以外的 UI 狀態。
- **Recoil**：淘汰。

### 例外：`/searches/:id` 由紀錄還原關鍵字與篩選

`GET /v1/searches/:id` 的回應已經有關鍵字（`keywords`）與當時搜尋的書店（`results[].bookstore`）。網址再帶一次，同一項設定就有兩個來源，有人改了網址時會與畫面上的結果不一致。排序只存在前端，紀錄裡沒有，所以留在網址。

| 網址 | 關鍵字、書店篩選 | 排序 |
|---|---|---|
| `/searches?q=&bookstores=&order=`（搜尋前） | 網址 | 網址 |
| `/searches/:id?order=`（搜尋後） | 紀錄 | 網址 |

這些狀態不存進 Context、localStorage 或 sessionStorage。使用者還沒送出的輸入與勾選，是表單元件自己的 state。

例外是最近搜尋（#29）：訪客送出過的關鍵字存在 localStorage（`src/lib/recentSearches.ts`），只留在這個瀏覽器。它是過去輸入的清單，不是目前的搜尋設定，所以不會成為網址以外的第二個來源；書店與排序不存。

## Considered Options

- **繼續用 Recoil**：決定淘汰，改用 React 原生 Context。
- **`searchResults` 留在 Recoil**：與 Query cache 重複，兩邊要保持同步。
- **關鍵字、篩選、排序放 Context**：最初的決定。改用 TanStack Router 後改放 URL，Context 要管的東西更少，分享連結也能還原同樣的結果。
- **`/searches/:id` 也帶關鍵字與篩選**：與紀錄重複，網址也變長，不採用。

## Consequences

- 分享或重新整理搜尋結果頁時，關鍵字、篩選、排序都能還原：排序來自網址，關鍵字與篩選來自網址指到的紀錄。
- 紀錄讀不到時（不存在或後端出錯），關鍵字與篩選無法還原，只剩排序。
- 路由 loader 透過 TanStack Query 取資料，快取由 Query 管，不用 Router 自帶的 loader 快取。
