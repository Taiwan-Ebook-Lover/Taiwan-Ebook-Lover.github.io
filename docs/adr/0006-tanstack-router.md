---
status: accepted
---

# 路由改用 TanStack Router，搜尋參數由 schema 驗證

現況用 react-router-dom 6.0，搭 `history` 與 `query-string`。頁面路由有首頁、`/searches`、`/searches/:searchId` 三條，另有兩條導向：舊網址 `/search/*` 導向 `/searches`，其他未知路徑導回首頁。搜尋頁用 `query-string` 自己組出 `/searches?...` 網址並解析。

決定改用 TanStack Router：

- 關鍵字、篩選、排序放在 URL search params，以 schema 驗證，取得有型別的物件。搜尋後的 `/searches/:id` 例外，schema 只有排序；關鍵字與篩選由紀錄還原，原因見 ADR 0005。
- 不合法的值由 schema 換成預設值，不顯示錯誤：全部書店、綜合排序；沒有關鍵字時回首頁。
- 路由 loader 呼叫 TanStack Query 取資料。
- `history`、`query-string` 移除。
- 舊網址 `/search/*` 的導向與未知路徑導回首頁都保留。舊版分享的 `/searches?q=&bookstores[]=a,b` 也由同一個 schema 讀取。

## Considered Options

- **React Router 7**：從 v6 升級的遷移成本小，資料也最多；但 `useSearchParams` 拿到的是字串，要自己解析與驗證。TanStack Router 能把 query string 納入 schema 驗證，符合關鍵字、篩選、排序都放在 URL 的需求。

## Consequences

- 路徑與 params 自動推出型別，連結寫錯在編譯時就會報錯。
- 三條頁面路由與兩條導向要改寫成 TanStack Router 的定義方式；以目前的規模，遷移成本不高。
- 舊網址 `/search/*` 的導向先保留，之後依流量數據確認是否還有人使用，沒有人用再淘汰。
- GitHub Pages 的 404 導向仍然需要（見 ADR 0009）。
