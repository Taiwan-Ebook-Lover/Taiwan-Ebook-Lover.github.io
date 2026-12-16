# Taiwan Ebook Lover Web

台灣電子書搜尋的前端網站，以及它從變更到上線的交付流程。

## Language

### 交付

**Release**:
main 上一個帶版本號的發布點，對應一個 `vX.Y.Z` tag 與一則 GitHub Release。
_Avoid_: 發版、版本更新

**Deploy**:
把某個 Release 的建置結果放上線。每次 Deploy 都對應剛好一個 Release；線上內容永遠是某個 Release，不會是未發布的 main。
_Avoid_: 上線、發布

**Redeploy**:
對最新的 Release 再做一次 Deploy，不產生新的 Release。用在建置時寫入的設定值改變，或需要重現上一次部署的時候。
_Avoid_: 手動部署、強制部署

### 搜尋

**書店選取**:
一次搜尋要找哪些書店：全部、其中幾家，或一家都沒選。只包含營業中的書店；選滿就是全部，一家都沒選時不能搜尋。
_Avoid_: 書店過濾、已選書店
