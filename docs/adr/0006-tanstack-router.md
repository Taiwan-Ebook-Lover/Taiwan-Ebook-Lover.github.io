---
status: accepted
---

# 路由改用 TanStack Router，搜尋參數由 schema 驗證

現況用 react-router-dom 6.0，搭 `history` 與 `query-string`。路由只有首頁、`/searches`、`/searches/:searchId` 三條，搜尋頁用 `query-string` 自己組出 `/searches?...` 網址並解析。

決定改用 TanStack Router：

- 關鍵字、篩選、排序放在 URL search params，以 schema 驗證，取得有型別的物件。
- 路由 loader 呼叫 TanStack Query 取資料。
- `history`、`query-string` 移除。

## Considered Options

- **React Router 7**：從 v6 升級的遷移成本小，資料也最多；但在 SPA（data mode）下沒有路由型別生成，`useSearchParams` 拿到的是字串，要自己解析與驗證。

## Consequences

- 路徑與 params 自動推出型別，連結寫錯在編譯時就會報錯。
- 三條路由要改寫成 TanStack Router 的定義方式；以目前的規模，遷移成本不高。
- GitHub Pages 的 404 導向仍然需要（見 ADR 0009）。
