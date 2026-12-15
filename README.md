<h1 align="center" style="border-bottom: none;">台灣電子書搜尋</h1>
<h3 align="center">台灣電子書搜尋服務，一次搜齊 9 間台灣線上書店 🔍</h3>
<p align="center">
  <a href="https://github.com/semantic-release/semantic-release">
    <img alt="semantic-release: angular" src="https://img.shields.io/badge/semantic--release-angular-e10079?logo=semantic-release">
  </a>
  <br />
  <a href="https://sonarcloud.io/summary/new_code?id=Taiwan-Ebook-Lover_Taiwan-Ebook-Lover.github.io">
    <img alt="Lines of Code" src="https://sonarcloud.io/api/project_badges/measure?project=Taiwan-Ebook-Lover_Taiwan-Ebook-Lover.github.io&metric=ncloc"/>
  </a>
  
  <a href="https://sonarcloud.io/summary/new_code?id=Taiwan-Ebook-Lover_Taiwan-Ebook-Lover.github.io">
    <img alt="Maintainability Rating" src="https://sonarcloud.io/api/project_badges/measure?project=Taiwan-Ebook-Lover_Taiwan-Ebook-Lover.github.io&metric=sqale_rating"/>
  </a>
  
  <a href="https://sonarcloud.io/summary/new_code?id=Taiwan-Ebook-Lover_Taiwan-Ebook-Lover.github.io">
    <img alt="Reliability Rating" src="https://sonarcloud.io/api/project_badges/measure?project=Taiwan-Ebook-Lover_Taiwan-Ebook-Lover.github.io&metric=reliability_rating"/>
  </a>
  
  <a href="https://sonarcloud.io/summary/new_code?id=Taiwan-Ebook-Lover_Taiwan-Ebook-Lover.github.io">
    <img alt="Security Rating" src="https://sonarcloud.io/api/project_badges/measure?project=Taiwan-Ebook-Lover_Taiwan-Ebook-Lover.github.io&metric=security_rating"/>
  </a>
</p>

## 目前支援書店

- [Readmoo 讀墨](https://readmoo.com/)
- [Taaze 讀冊生活](https://www.taaze.tw/)
- [BOOKWALKER](https://www.bookwalker.com.tw/)
- [樂天 kobo](https://www.kobo.com/)
- [Pubu 電子商城](https://www.pubu.com.tw/)
- [HyRead 電子書](https://ebook.hyread.com.tw/)
- [Amazon Kindle](https://www.amazon.com/Kindle-eBooks/)
- [Google Play 圖書](https://play.google.com/store/books)
- [博客來](https://www.books.com.tw/)
- [3ook.com](https://3ook.com/)

---

## 開發

需要 [`.nvmrc`](.nvmrc) 指定的 Node.js 與 [pnpm](https://pnpm.io/)（版本寫在 `package.json` 的 `packageManager`）。Node.js 26 不再附 corepack，用 `npm install --global pnpm` 安裝 pnpm；要繼續用 corepack，先更新到 0.37 以上。

```bash
pnpm install
pnpm start
```

環境變數列在 `.env.example`。送出 PR 前執行：

```bash
pnpm lint
pnpm typecheck
pnpm build
```

### Lint 規則

`pnpm lint` 除了各套件的推薦規則，還會擋下違反 ADR 的寫法，例如直接使用 `useEffect`、寫死顏色、引入已移除的套件。錯誤訊息會寫明原因與該改用什麼。

這些規則定義在 [`lint/guardrails.mjs`](lint/guardrails.mjs)，每條都有違規樣本，`pnpm lint` 會先確認樣本仍然被擋下。例外寫成規則的放行路徑，不用 `eslint-disable`。新增或放寬規則的做法見 [ADR 0012](docs/adr/0012-lint-guardrails.md)。

## E2E 測試

用 [Playwright](https://playwright.dev/) 測試使用者看得到的行為。第一次執行前先安裝瀏覽器：

```bash
pnpm exec playwright install chromium
```

預設測試線上網站：

```bash
pnpm e2e
```

測試本機建置時，用 `E2E_BASE_URL` 指定網址：

```bash
pnpm build
pnpm preview --port 4173
E2E_BASE_URL=http://localhost:4173 pnpm e2e --project mock-api
```

測試分成兩個 Playwright project：

- `mock-api`：使用假的 API 回應，不會連到後端。
- `real-api`：`e2e/real-api.spec.ts`，呼叫真實 API，建置時要設定 `VITE_API_BASE_URL`。CI 不執行。

`e2e/sentry.spec.ts` 只在建置有 Sentry 時執行，其他情況會略過。送往 Sentry 的資料由測試攔截，不會真的送出。建置與執行測試時都要設定同樣的變數：

```bash
export VITE_API_BASE_URL=https://api.invalid VITE_SENTRY_DSN=https://public@sentry.invalid/1 VITE_SENTRY_RELEASE=ebook@0.0.0
```

### v3 重寫期間的 CI 範圍

[`e2e/pending.txt`](e2e/pending.txt) 依 issue 列出新版還沒通過的測試。CI 執行 `mock-api` 裡不在清單上的所有測試，所以新增的測試預設就會在 CI 執行。

| 指令 | 執行的測試 |
|---|---|
| `pnpm e2e:ci` | CI 的範圍：清單以外的測試 |
| `pnpm e2e:pending` | 只有清單上的測試，用來找出已經可以移出清單的測試 |

完成一張 issue 時，把通過的測試從清單刪掉。清單清空後（#151），刪除這個檔案與 `package.json` 裡用到它的選項，CI 就會執行整套 `mock-api`。

## 錯誤監控

網站用 Sentry 記錄錯誤（見 [ADR 0007](docs/adr/0007-sentry-replaces-logrocket.md)）。建置時沒有 `VITE_SENTRY_DSN`，就不會包含 Sentry。

`pnpm start` 不會載入 Sentry，就算 `.env.local` 寫了 DSN 也一樣。但是 `pnpm build` 會讀 `.env.local`，所以用真的 DSN 建置後，`pnpm preview` 會把事件送到真的 Sentry。本機建置請不要設定 DSN，或使用上面測試用的假 DSN。

Release 與 Redeploy 的 workflow 使用這些設定：

| 名稱 | GitHub 的位置 | 用途 |
|---|---|---|
| `VITE_SENTRY_DSN` | variable | 網站送資料的位址，會公開在網站的程式裡 |
| `SENTRY_ORG`、`SENTRY_PROJECT` | variable | source map 上傳到哪個專案 |
| `SENTRY_AUTH_TOKEN` | secret | 上傳 source map 的權限 |

四個都有才會上傳 source map。`pnpm check:source-maps` 檢查 `build` 裡沒有 source map。

## 品質量測

每個 PR 會有一則 CI 維護的留言，列出 LCP 與無障礙檢查的結果，每次 push 更新同一則。結果只提供資訊，不擋 CI 與部署（見 [ADR 0010](docs/adr/0010-quality-gates-measured-on-pr.md)）。來自 fork 的 PR 沒有留言權限，結果寫在 `Quality comment` job 的 summary。

在本機跑同樣的量測，並印出同樣的內容：

```bash
pnpm quality
```

- LCP：設定在 [`quality/lighthouserc.cjs`](quality/lighthouserc.cjs)，用 Lighthouse CI 對 `vite preview` 量 5 次取中位數。
- 無障礙：[`e2e/axe.spec.ts`](e2e/axe.spec.ts) 檢查 [`e2e/support/pageStates.ts`](e2e/support/pageStates.ts) 列出的每個頁面狀態，所以也會跟著 E2E 測試執行。有違規時測試仍然通過；頁面無法進入某個狀態時，測試才會失敗。新增對話框、選單或頁面時，把它的狀態加進這份清單。

---

感謝使用「台灣電子書搜尋」的你們，

如果你喜歡這個服務，歡迎在 [Twitter 上跟隨我們](https://twitter.com/TaiwanEBook)！❤

[![SonarCloud](https://sonarcloud.io/images/project_badges/sonarcloud-white.svg)](https://sonarcloud.io/summary/new_code?id=Taiwan-Ebook-Lover_Taiwan-Ebook-Lover.github.io)
