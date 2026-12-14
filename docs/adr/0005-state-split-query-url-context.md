---
status: accepted
---

# 狀態分工：TanStack Query 管 server state，URL 管關鍵字篩選排序，Context 只管其餘 UI 狀態

現況用 Recoil 0.4 存 `booksOrderBy`、`bookstoreKeyword`、`bookstoresFilter`、`searchResults`，資料請求用 react-query 3。搜尋結果同時存在 react-query 與 Recoil 兩處。

決定：

- **Server state**：react-query 3 升到 TanStack Query 5，`searchResults` 只放 Query cache。
- **關鍵字、篩選、排序**：放在 URL search params，由路由的 schema 驗證（見 ADR 0006）。
- **其他 UI 狀態**：用 React 原生 Context，只放 URL 以外的 UI 狀態。
- **Recoil**：淘汰。

## Considered Options

- **繼續用 Recoil**：決定淘汰，改用 React 原生 Context。
- **`searchResults` 留在 Recoil**：與 Query cache 重複，兩邊要保持同步。
- **關鍵字、篩選、排序放 Context**：最初的決定。改用 TanStack Router 後改放 URL，Context 要管的東西更少，分享連結也能還原同樣的結果。

## Consequences

- 分享或重新整理搜尋結果頁時，關鍵字、篩選、排序都能從網址還原。
- 路由 loader 透過 TanStack Query 取資料，快取由 Query 管，不用 Router 自帶的 loader 快取。
