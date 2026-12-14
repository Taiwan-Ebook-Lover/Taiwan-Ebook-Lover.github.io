---
status: accepted
---

# SEO 與索引：只索引首頁，meta 寫在靜態 index.html，不做 GEO 與預渲染

網站部署在 GitHub Pages，深層連結靠 404.html 導向回 SPA。目前只有基本的 description 與 OG meta。搜尋結果頁的內容隨關鍵字變動。

決定：

- **部署**：維持 GitHub Pages，404.html 導向保留。
- **OG 與 SEO meta**：優化，讓分享預覽看得出網站用途；寫在靜態 `index.html`，分享預覽的爬蟲不執行 JS 也讀得到。
- **索引**：只索引首頁，搜尋結果頁加 noindex。所有頁面共用同一份靜態 `index.html`，所以 noindex 不能寫在裡面，要由 JS 在進入搜尋結果頁時加上、離開時移除。
- **robots.txt**：全開放，並指向 sitemap。
- **sitemap.xml**：只列首頁。
- **JSON-LD**：只放 `WebSite` 的網站名稱與網址。
- **GEO 與預渲染**：不做。

## Considered Options

- **GEO（為 AI 搜尋最佳化），含首頁預渲染與 llms.txt**：決定不做。
- **在 robots.txt 用 Disallow 擋搜尋結果頁**：擋了爬蟲就讀不到頁面上的 noindex，反而可能被收錄。
- **JSON-LD 加 `SearchAction`（站內搜尋框）**：不放，只留網站名稱與網址。

## Consequences

- 搜尋結果頁不會出現在搜尋引擎裡，對外的入口只有首頁。
- 因為不做預渲染，不執行 JS 的爬蟲看得到 `index.html` 的 meta，但看不到頁面內容。
- GitHub Pages 對深層連結回的是 404.html，HTTP 狀態碼為 404。
