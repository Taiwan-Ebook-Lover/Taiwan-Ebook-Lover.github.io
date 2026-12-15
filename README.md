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

## E2E 測試

用 [Playwright](https://playwright.dev/) 測試使用者看得到的行為。第一次執行前先安裝瀏覽器：

```bash
npx playwright install chromium
```

預設測試線上網站：

```bash
yarn e2e
```

測試本機建置時，用 `E2E_BASE_URL` 指定網址。只有呼叫真實 API 的測試需要在建置時設定 `VITE_API_BASE_URL`：

```bash
yarn build
yarn preview --port 4173
E2E_BASE_URL=http://localhost:4173 yarn e2e
```

其他測試都使用假的 API 回應，真實 API 的測試在 `e2e/real-api.spec.ts`。

---

感謝使用「台灣電子書搜尋」的你們，

如果你喜歡這個服務，歡迎在 [Twitter 上跟隨我們](https://twitter.com/TaiwanEBook)！❤

[![SonarCloud](https://sonarcloud.io/images/project_badges/sonarcloud-white.svg)](https://sonarcloud.io/summary/new_code?id=Taiwan-Ebook-Lover_Taiwan-Ebook-Lover.github.io)
