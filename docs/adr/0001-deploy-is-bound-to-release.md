---
status: accepted
---

# Deploy 綁定 Release，版本只認 git tag

PR 以 merge commit 併入 main 後，只有在 semantic-release 產生新 Release 時才建置並 Deploy；沒有新 Release 就不 Deploy。Release 流程只建立 tag 與 GitHub Release，不推任何 commit 回 main，因此可以使用 workflow 內建的短期 token，不需要個人存取權杖，也不受 main 的保護規則限制。

## Considered Options

- **Deploy 與 Release 各自判斷**：需要維護兩套規則，一旦不一致，線上內容就可能沒有對應的 Release。
- **Release 時把版本號與 changelog commit 回 main**：需要能繞過保護規則的長期憑證（個人權杖或 GitHub App）。
- **Squash merge，以 PR 標題決定 Release**：本機的 commit 訊息檢查會變成不影響結果的輔助，與「commit 當下就驗證」的目標不符。

## Consequences

- `package.json` 的版本是佔位值，repo 內沒有 changelog 檔；版本與發布說明只存在於 git tag 與 GitHub Releases。
- 「會不會上線」完全由 commit type 決定。凡是會改變網站產出的 type 都產生 Release：除了 `feat`、`fix`、`perf`，還包括 `refactor`、`build`、`revert`，以及 `chore(deps)` 與 `chore(deps-dev)`。開發工具的套件更新因此也會產生版本號，這是刻意的：每次套件更新各自上線、各自可追溯。
- `ci`、`docs`、`test`、`style` 與其他 `chore` 不產生 Release，合併後不會 Deploy。
- 沒有新 Release 卻需要重新上線時（例如建置時寫入的設定值改變），使用 Redeploy，它只會重新部署最新的 Release。
- PR 內每個 commit 的標題都必須符合規範，外部貢獻者的 PR 也一樣。
