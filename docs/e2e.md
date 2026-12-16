# E2E 測試

用 [Playwright](https://playwright.dev/) 測試使用者看得到的行為。

## 測試本機的改動

沒有設 `E2E_BASE_URL` 時，測試會打到線上的網站，測不到你的改動。測試本機的改動要先建置、再起 preview：

```bash
export VITE_API_BASE_URL=https://api.invalid VITE_SENTRY_DSN=https://public@sentry.invalid/1 VITE_SENTRY_RELEASE=ebook@0.0.0
pnpm build
pnpm preview --port 4173 --strictPort &
E2E_BASE_URL=http://localhost:4173 pnpm e2e:ci
```

- 第一次執行前先安裝瀏覽器：`pnpm exec playwright install chromium`。
- 改了 `src` 之後要重新建置，preview 只提供 `build` 裡的檔案。
- 用到 4173 以外的 port 時，`E2E_BASE_URL` 要一起改。結束後停掉自己起的 preview。
- 瀏覽器一律用無頭模式：不要加 `--headed` 或 `--ui`，也不要開任何有視窗的瀏覽器。

## Playwright project

測試分成兩個 Playwright project：

- `mock-api`：使用假的 API 回應，不會連到後端。
- `real-api`：`e2e/real-api.spec.ts`，呼叫真實 API，建置時要設定 `VITE_API_BASE_URL`。CI 不執行。

`e2e/sentry.spec.ts` 只在建置有 Sentry 時執行，其他情況會略過。送往 Sentry 的資料由測試攔截，不會真的送出。建置與執行測試時都要設定同樣的變數，也就是上面 `export` 的那一行。

## v3 重寫期間的 CI 範圍

[`e2e/pending.txt`](../e2e/pending.txt) 依 issue 列出新版還沒通過的測試。CI 執行 `mock-api` 裡不在清單上的所有測試，所以新增的測試預設就會在 CI 執行。

| 指令 | 執行的測試 |
|---|---|
| `pnpm e2e:ci` | CI 的範圍：清單以外的測試 |
| `pnpm e2e:pending` | 只有清單上的測試，用來找出已經可以移出清單的測試 |

完成一張 issue 時，把通過的測試從清單刪掉。清單清空後（#151），刪除這個檔案與 `package.json` 裡用到它的選項，CI 就會執行整套 `mock-api`。
