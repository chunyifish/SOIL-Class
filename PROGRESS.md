# PROGRESS

## 2027-01-02　v0.7.8 修復既有 v0.7.x 一鍵部署略過 SQL 函式更新

- **根因與修復**：既有 `v0.7.x` 專案在 [deploy.ts](electron/deploy.ts) 中因資料表與函式名稱均已存在而被判為 `ready`，導致一鍵部署略過重跑 `plusUpgrade` SQL（`soil_control` 未更新 `set_correct`）。已改為一鍵部署一律重跑冪等 SQL，並於內建 `verifyClass` 連線驗證實測 `launch` ＋ `set_correct`。
- 同步修正 [cloudClass.ts](electron/cloudClass.ts) `postEdge` 錯誤物件補帶 HTTP `status`，確保未升級舊後端顯示明確升級引導。
- 驗證與打包：`typecheck`、`build`、`plus-verify`、`plus-polling`、`gemini-model` 全數通過。
  - [SOIL-Class-Plus-Portable-0.7.8.exe](outputs/SOIL-Class-Plus-Portable-0.7.8.exe)：`103,501,666 bytes`，SHA-256 `7b722dfc20b384021ca4ec59ced6b16e706242cd26535efbc0ef5d8142bd5d58`
  - [SOIL-Class-Plus-Teacher-Kit-0.7.8.zip](outputs/SOIL-Class-Plus-Teacher-Kit-0.7.8.zip)：`103,771,615 bytes`，SHA-256 `138eae896ea344dbbb6a052b8429414e195c772fd3f13a024290e8e9ba304bbb`

## 2027-01-02　v0.7.7 先送題、結果面板設定正解與升版發布

- **派題前不再預填正解**：調整 [gemini.ts](electron/gemini.ts) 與 [AiQuestionModal.tsx](src/components/overlay/AiQuestionModal.tsx)，Gemini 看圖出題、自動判讀原題及手動切換是非／單選／多選題型時，`correctIndices` 一律保持空白，讓老師先快速出題不卡流程。
- **結果面板「設定正解」**：於 [ResultsPanel.tsx](src/components/overlay/ResultsPanel.tsx) 新增「設定正解」按鈕（不顯示「改正解」，設完自動切換為「隱藏正解／顯示正解」），支援是非、單選、多選即時套用並顯示或僅儲存。
- **Supabase 與本機同步重算**：於 [20261215000100_soil_plus.sql](supabase/migrations/20261215000100_soil_plus.sql) 新增 `set_correct` 指令，同步更新 `soil_classes.active` 與 `soil_questions` 並立即重算全班答對 `+5` 分與下課 Excel／HTML 正確率；同步補齊 [cloudClass.ts](electron/cloudClass.ts)（含未升級舊後端友善提示）、[server.ts](electron/server.ts)、[main.ts](electron/main.ts)、[preload.ts](electron/preload.ts)。
- **驗證與打包**：`typecheck`、`build` 與 5 項自動化測試（`gemini-model`、`live-caption`、`transcript-recorder`、`plus-verify`、`plus-polling`）全數通過。
  - [SOIL-Class-Plus-Portable-0.7.7.exe](outputs/SOIL-Class-Plus-Portable-0.7.7.exe)：`103,503,814 bytes`，SHA-256 `5a131e3f64e0b9b9eb79d9889cd2dc3063e017a5930af611f57a8578c157cd2d`
  - [SOIL-Class-Plus-Teacher-Kit-0.7.7.zip](outputs/SOIL-Class-Plus-Teacher-Kit-0.7.7.zip)：`103,773,083 bytes`，SHA-256 `0d57ca10504ccc1e4a9230babb7c014fea72c2ef41e4b99a36ed4732ba817370`

## 2027-01-02　v0.7.6 移除 Gemini 4 Hydrogen 與升版打包

- 依使用者實測結果精簡 Gemini 模型選單，移除 `Gemini 4 Hydrogen`（[AiSettingsModal.tsx](src/components/AiSettingsModal.tsx)、[types.ts](src/shared/types.ts)、[settings.ts](electron/settings.ts)、[gemini.ts](electron/gemini.ts)），僅保留 **Gemini Helium（預設，`low`）** 與 **Gemini 3.5 Flash-Lite（極速，`minimal`）** 兩款模型。
- 舊版設定相容：既有用戶 `settings.json` 若儲存 `gemini-4-hydrogen`，載入時自動遷移為 `gemini-helium` 並保留 API Key 與其餘設定；原選擇 `gemini-3.5-flash-lite` 則維持不變。同步更新 [README.md](README.md)、[USER-GUIDE.md](docs/USER-GUIDE.md)、[build_html_guide.py](docs/build_html_guide.py)、[SOIL-Class-使用說明書.html](docs/SOIL-Class-使用說明書.html) 與測試（[gemini-model.test.cjs](tests/gemini-model.test.cjs)、[gemini-settings-ui.cjs](tests/gemini-settings-ui.cjs)）。
- 驗證：`npm.cmd run typecheck`、`npm.cmd run build`、`node --test tests/gemini-model.test.cjs`（4/4，含舊 Hydrogen 自動遷移測試）、`live-caption.test.cjs`、`transcript-recorder.test.cjs`、`plus-verify.cjs`、`plus-polling.cjs` 全數通過。
- 打包成品（未簽章）：
  - [SOIL-Class-Plus-Portable-0.7.6.exe](outputs/SOIL-Class-Plus-Portable-0.7.6.exe)：`103,499,984 bytes`，SHA-256 `c0f38c905c017eb7f01e9194d6eabc01863c457c337ed08fb1be79d8a5e10699`
  - [SOIL-Class-Plus-Teacher-Kit-0.7.6.zip](outputs/SOIL-Class-Plus-Teacher-Kit-0.7.6.zip)：`103,769,998 bytes`，SHA-256 `24272ccc4fedf6415f7ea4a9d8bc3c3f450afe9d06debb80874ae65ab7cdd55b`

## 2026-12-27　v0.7.5 收工交接

- 雲端加分版已發布，`v0.7.5` 標籤為 `080f080`，發布紀錄提交為 `39618af`。已核對 GitHub 首頁 README 與正式附件網址，收工前本機 `main` 與 `origin/main` 同步。
- 桌面副本目前位於 `C:\Users\User\Desktop\AI Tools\SOIL Class\SOIL-Class-Plus-Portable-0.7.5.exe`。收工時在 SOIL Class 子資料夾找到此檔，核對 SHA-256 與本機和公開下載版相同。
- 本輪交付已完成。若要接續選做的模型比較，先準備同一批中文圖表與匿名簡答，標註正解及少數觀點。待確認付費 API 測試範圍後，以相同輸入和 `low` 比較兩款模型，逐題記錄正確性、少數意見涵蓋率、延遲與 token 用量。

## 2026-12-27　v0.7.5 正式發布與公開下載驗證

- [GitHub Release v0.7.5](https://github.com/chunyifish/SOIL-Class/releases/tag/v0.7.5) 已公開並設為 Latest，標籤指向 `080f080`。雲端加分版 v0.7.0～v0.7.4 可直接更換執行檔。
- 兩個公開連結以未登入的 curl 完整下載，均回傳 HTTP 200。EXE 103,505,367 bytes，ZIP 103,776,019 bytes，與本機成品逐位元一致，SHA-256 與 GitHub 附件相符。下載的 ZIP 通過 CRC，內嵌 EXE 與獨立下載版相同，另核對授權、離線圖解與一鍵部署說明。真實 Gemini 課堂品質及延遲比較仍待進行。

## 2026-12-27　v0.7.5 發布準備

- 更新 README 的雲端加分版下載表、升級範圍、模型切換說明與執行檔名。已製作 [教師包](outputs/SOIL-Class-Plus-Teacher-Kit-0.7.5.zip)（103,776,019 bytes，SHA-256 `8e6ad0e725d7d1fb44a647121ec6e112f63a630846b2db9ea73d0ea12389b375`）。ZIP 完整性、內嵌執行檔、授權、離線圖解及一鍵部署說明均已核對。發布後再驗證公開下載。

## 2026-12-27　v0.7.5 雲端加分版 Windows 免安裝包與模型切換驗證

- 隔離環境中的 Electron 查詢版本即退出，同一執行檔在一般 Windows 環境正常啟動。以獨立 userData 執行 `node tests/gemini-settings-ui.cjs`，依序從新安裝 Helium 切換至 Hydrogen、Flash-Lite、Helium。每次儲存後重開設定視窗，再關閉整個程式重啟，核對主畫面、選中項目及 settings.json。[重開畫面](outputs/gemini-ui-t7S16C/restart.png)。
- 升版至 0.7.5。`npm.cmd run typecheck`、`npm.cmd run build`、模型測試 4 項、字幕、逐字稿及 plus-verify 通過。`npm.cmd run pack:portable` 產出 [Windows x64 免安裝版](outputs/SOIL-Class-Plus-Portable-0.7.5.exe)（103,505,367 bytes，未簽章，SHA-256 `457cc698904a23ba065de5efc2a210ab5cd4c6463d87b2ebc85abf0cc7bdbd56`）。
- 檢查 app.asar 版本、編譯檔與前端資源。直接執行成品，使用獨立資料夾再次進行三次切換儲存及第四次啟動確認，四次均正常退出，見 [啟動紀錄](outputs/portable-qa-cFgMGc/lifecycle.log)。未呼叫付費 API，未發布至 GitHub。

## 2026-12-27　Gemini Helium 新安裝預設（開發版）

- 新安裝與尚未選擇模型時預設使用 `gemini-helium`，沿用 `low` 思考層級。保留已儲存的 Hydrogen、Flash-Lite 與快速判讀選項。同步 AI 設定選單與操作手冊。
- `npm.cmd run typecheck`、`npm.cmd run build` 通過。[模型測試](tests/gemini-model.test.cjs) 4 項通過，使用獨立暫存設定，離線攔截 SDK 請求確認 Helium 連線測試、看圖出題、原題判讀及簡答歸納均使用 `low`。字幕、逐字稿與 plus-verify 測試通過。React 初始渲染確認三個選項與 Helium 預選。
- Electron 執行 `--version` 即退出（2147483651），尚待桌面操作與真實 Gemini API 比較。此次未重打包或發布。

## 2026-12-23　v0.7.4 公開發布與 README 更新

- 已升版至 `0.7.4`（[package.json](package.json)、[package-lock.json](package-lock.json)、[README.md](README.md)），提交並推送 `main` 與標籤 `v0.7.4`（`998e308`）。
- 已打包並核對 [SOIL-Class-Plus-Portable-0.7.4.exe](outputs/SOIL-Class-Plus-Portable-0.7.4.exe)（`103,505,092 bytes`，SHA-256 `8c76c5e9c351c51c29976826d93dd32a70ca31714e08254edddf52321de20c6a`，未簽章）與 [SOIL-Class-Plus-Teacher-Kit-0.7.4.zip](outputs/SOIL-Class-Plus-Teacher-Kit-0.7.4.zip)（`103,773,946 bytes`，SHA-256 `443793b012dee54a559ded23a9cebf470702242a73784625fd608fd369f5bf49`）；確認 `app.asar` 版本為 `0.7.4` 且含雲端容錯與新版 `app-Bfqvus4s.js`，教師包內嵌 EXE 雜湊相符，發行說明留存於 [release-0.7.4.md](outputs/release-0.7.4.md)。
- [v0.7.4](https://github.com/chunyifish/SOIL-Class/releases/tag/v0.7.4) 已公開發布並確認為 **Latest**（非草稿、非預發行），兩個公開下載連結皆回應 `HTTP 200`，GitHub 附件大小與 SHA-256 digest 與本機完全一致。無須重部署 Supabase。

## 2026-12-23　開工查核、測試紀錄回填與雲端中斷警告原因排查

- 已完成 `git fetch` 並核對遠端新標籤 `v0.7.3`（`main` 與 `origin/main` 同步於 `08b5c3c`）。
- 核對 v0.7.2 實時四小時背景測試 [results.log](outputs/recovery-qa-20261218202330/results.log)：末行確認 `soak PASS`，共 240 筆每分鐘取樣（最大間隔 `60,022 ms`）、總時長 `14,401,281 ms`（約 4 小時）、累計 `8,198` 次讀取。`workingMB` 起始 `801 MB`、約第 10 分鐘（`600,104 ms`）峰值 `969 MB`、最低 `654 MB`，最後 60 分鐘穩定於 `658–663 MB`、收尾 `660 MB`，無持續上升的記憶體洩漏趨勢。
- 補記 2026-12-21 晚間 30 人 `natural` 模式混合彩排（[結案報告](outputs/rehearsal-30-natural-2026-12-21T14-11-23.log)、[完整紀錄](outputs/live-9052-30.log)）：總長 8 分 7 秒並由教師端正常結束，入班 30/30（`p50 119ms`、`p95 208ms`）、背景輪詢 3,919 次（失敗 0、`p50 81ms`、`p95 207ms`）、底圖下載 180 次（失敗 0）；6 輪作答（單選×2、文字雲、簡答×2、手繪）全數 30/30、0 重試，手繪 `p50 339ms` / `p95 2316ms` / 最慢 `2895ms`；估算 Edge Functions 224 次（0.04%）、下載 14.29 MB（0.28%）。
- 已排查並修補左上角紅色「雲端同步中斷，正在重試。」警告機制（[OverlayPage.tsx](src/pages/OverlayPage.tsx#L325)、[cloudClass.ts](electron/cloudClass.ts)、[main.ts](electron/main.ts)）：
  - `read` 輪詢新增連續失敗門檻（`READ_ERROR_THRESHOLD = 3`，連續失敗達 3 次才顯示紅框；恢復成功後自動歸零並清除警告）。非 `read` 操作仍維持立即告警。
  - 透過 `logError` 將 `read`／主動操作錯誤摘要（含逾時 `TimeoutError`/`AbortError`、`cause.code`、HTTP 狀態碼與非 JSON 回應，且遮蔽 URL 與 64 碼授權 token）寫入 `%APPDATA%\SOIL Class\soil-class.log`；連續失敗期間節流紀錄（前 5 次與每 20 次），恢復時補記一筆。
  - `postEdge` 改採 `response.text()` + 安全 `JSON.parse`，避免閘道回傳 HTML 502/504 或非 JSON 回應時拋出模糊解析錯誤；同時改為不可變更新 `this.snapshot.connection`。
  - 通過 `npm.cmd run typecheck`、`npm.cmd run build`、`node tests/plus-polling.cjs`（已補測單次失敗、連 2 次 502 非 JSON、連 4 次含 HTTP 200 非 JSON 觸發警告與自動復原、Log 無敏感外洩）與 `node tests/plus-verify.cjs`。免重部署 Supabase，待下次打包便攜版生效。
- 已修復「首次同步前展開結果面板會自動收起」Bug（[OverlayPage.tsx](src/pages/OverlayPage.tsx#L216-L250)）：
  - 根因是 `api.getSession().then(setSession)` 未同步更新 `lastQuestionIdRef.current`，導致老師在首次背景輪詢前點「點擊展開」或按 `Alt+S` 後，首輪 `onSessionUpdate` 帶著相同題目 ID 回來時誤判為新題目並呼叫 `setShowResults(false)`。
  - 修補方式：`getSession()` 回傳時若尚未收到推播則一併初始化 `lastQuestionIdRef.current`，並以 `disposed` / `receivedPush` 防止舊回應或卸載後覆蓋狀態。
  - 驗證：通過 `npm.cmd run typecheck`、`npm.cmd run build`，並以隔離 Electron 實測在 `reads === 0`（首次 1.75 秒輪詢前）展開 `q1` 面板，歷經 2 次以上相同題目輪詢維持展開、切換至新題目 `q2` 時依預期自動收起（`PANEL_OPEN_BEFORE_FIRST_POLL_PASS { reads: 4 }`）。

## 2026-12-21　v0.7.3 公開發布與 README 更新

- [v0.7.3](https://github.com/chunyifish/SOIL-Class/releases/tag/v0.7.3) 已公開並確認為 Latest，標籤指向打包提交 f813c86。兩個公開下載連結回傳 HTTP 200，大小及 GitHub 附件 SHA-256 與本機相符。
- README 已更新下載、升級與加分核對說明。main 為 08b5c3c，遠端 README 與本機 Git 物件一致。以下打包草稿為先前紀錄。

## 2026-12-21　雲端加分版 v0.7.3 打包與推送

- main 已推送並核對 f813c86。保留 v0.7.2，新版 [免安裝檔](outputs/SOIL-Class-Plus-Portable-0.7.3.exe) 及 [教師包](outputs/SOIL-Class-Plus-Teacher-Kit-0.7.3.zip) 已上傳 [GitHub Release 草稿](https://github.com/chunyifish/SOIL-Class/releases/tag/untagged-25e8d31a4c190796c8b5)，尚未公開，README 仍指向公開版 v0.7.2。
- 型別檢查、建置、計分匯出、模擬輪詢通過。解出 app.asar 與打包目錄比對一致，版本、主程序、雲端、preload 和前端 JS 已核對。教師包內 EXE 與單獨檔案相符，GitHub 兩個附件的大小和 SHA-256 與[本機紀錄](outputs/release-0.7.3.md)一致。未簽章、未啟動便攜版開課，未重部署。

## 2026-12-21　修正批次加分誤報並重新實測

- 以回傳的新增計分紀錄逐筆核對學生、分數、原因。面板保留已確認、未確認、未送出人數，避免同組整批重送。僅辨識到舊版 invalid（HTTP 400 與既有錯誤文字）時改逐筆，沿用最多 40 筆。回應遺失時不自動補送，須核對計分紀錄。
- 型別檢查、建置、plus-verify、plus-polling 通過。建置後執行 `node_modules\.bin\electron.cmd tests/plus-batch.cjs`。Windows 隔離 Electron 使用模擬服務，正常批次、逐筆部分失敗、全部失敗、逐筆成功、批次漏一人、入帳後回應遺失、41 人逐筆上限均通過。[最終紀錄](outputs/batch-qa-1797857827370/results.log)、[部分失敗畫面](outputs/batch-qa-1797857827370/partial.png)、[41 人畫面](outputs/batch-qa-1797857827370/limit.png)。最終腳本已正常下課及退出。未測正式雲端、手機或便攜版。

## 2026-12-21　4f78efc 教師端實機測試

- Windows 本機以隔離設定執行建置後的 Electron，透過視窗按鈕自動操作，使用 4 位模擬學生與模擬雲端。未連正式 Supabase、未使用實體手機或便攜版。型別檢查、建置與 `node tests/plus-verify.cjs` 通過。
- [選項追問](outputs/followup-qa-20261221204945/pick.png) 顯示 75%、25%、0%，抽中 A 組同學 2，標記已問、個人 +2 與 A 組三人各 +1 請求對象正確。[文字雲](outputs/followup-qa-20261221204945/word.png) 合併大小寫與前後空白，兩人名單與抽選符合預期。
- [部分失敗截圖](outputs/followup-qa-20261221204945/partial.png) 與 [測試紀錄](outputs/followup-qa-20261221204945/qa.log) 顯示批次失敗後逐筆送出，僅 s0 成功、s1 失敗，面板仍顯示「已全員 +1 分」，同時出現操作未確認警告。待修。另有一次首次輪詢前展開結果，截圖時已收起，延後展開後正常，原因待確認。

## 2026-12-18　雲端加分版 v0.7.2 本機試用

- 教師回報約 24 人、三小時講座，兩個多小時左右程式消失，時間不確定。未查到相符 Windows 當機事件，尚無法判定原因。Supabase 課堂預設八小時，沒有兩小時退出設定。
- 上課中關閉主視窗或工具列會詢問，預設繼續上課。「保留課堂並退出」會停止錄音，保留雲端課堂。正式結束仍用「下課」。同一 Windows 使用者再次啟動可選「接續上次課堂」，使用原教師授權，讀取原課堂、加入碼與雲端作答，不重設到期時間。未記住授權碼需重填。另開新課會詢問並取代本機接續紀錄。舊版開的課沒有此紀錄。
- 本機 %APPDATA%\SOIL Class\data\active-class.enc 使用 Windows 加密，只存課堂 ID、專案網址與加入碼。逐字稿只接回同課已保存段落。%APPDATA%\SOIL Class\lifecycle.log 記載啟動、關閉、異常事件及上課期間每分鐘記憶體，超過 1 MiB 輪替一次。強制中止未必能記下最後原因。
- 型別、建置、原有逐字稿、匯出、字幕、短網址與教師主畫面測試通過。舊測試沿用過去的下課按鈕名稱，已改為現行「直接下課」。隔離 Electron 測試以假服務模擬兩視窗關閉、進程中止後重啟、離線、保留退出、接續及課堂到期。node tests/plus-polling.cjs 模擬四小時 8,230 次讀取，含斷線與恢復。無真實雲端寫入。
- 實時背景測試於 20:23 啟動，查看 [測試結果](outputs/recovery-qa-20261218202330/results.log) 末行是否有 soak PASS，並檢查時間間隔與 workingMB。這是兩個隱藏 Electron 視窗、30 筆模擬作答持續更新，沒有實體手機或實際 Supabase 負載。啟動後另補舊後端缺少 sessionId 相容處理，此測試使用有 sessionId 的加分版回應。
- [v0.7.2 Windows 免安裝試用版](outputs/SOIL-Class-Plus-Portable-0.7.2.exe) 共 121,106,127 bytes，SHA-256 659415032FCA3C6410260A0F24EA7CF114CEDC81406E9DE5F7BA2A25F1EE3B25。打包後解出 app.asar 比對一致，主程序、雲端、逐字稿與 preload 皆與最終建置一致。保留 0.7.1。已發布為 [GitHub 最新版 v0.7.2](https://github.com/chunyifish/SOIL-Class/releases/tag/v0.7.2)，main 與標籤均為 6116a0b。免安裝執行檔、教師包的 GitHub SHA-256 與本機一致。尚未實機開課驗收，未重部署。以下影片交接保留。

## 先前影音進度

- **更新日期**　2026-12-18
- **收工交接**　八幕影片及兩種分享檔已交付，原始版本保留。下次先試看下方推薦的 1080p 分享檔，確認旁白清楚、字幕可讀，並以手機在片尾掃碼確認開啟 SOIL-Class Releases。尚未定案或上傳 Facebook。下方舊交接的第 1557 格續算已完成，無須重算。
- **FB 分享版**　由柔和琴音字幕 v03 雙次編碼，輸出 [1080p](outputs/spot3d-v02/finale/voice01/FB01/SOIL-Class-FB-1080p.mp4)（22,772,867 bytes）與 [720p](outputs/spot3d-v02/finale/voice01/FB01/SOIL-Class-FB-720p.mp4)（22,752,564 bytes）。兩版 60 秒、30 fps、完整解碼通過，各 204 格 QR 區域及四張全畫面均解碼正確。比對後建議用 1080p 保留字幕細節。未上傳或實機掃碼。
- **繁中字幕與配樂試聽 v03**　[柔和琴音](outputs/spot3d-v02/finale/voice01/SOIL-Soft-zh-v03.mp4)及[純旁白](outputs/spot3d-v02/finale/voice01/SOIL-Voice-zh-v03.mp4)共用 15 段繁中字幕，另存 SOIL-Class-zh-TW.srt。按語音停頓分句，以原稿核對轉錄的「截取」「作答」與品牌拼寫。v02 掃碼說明與字幕太近，v03 已下移並抽查。兩版均完整解碼，音畫各 60 秒，片尾各 204 格 QR 區域及四張全畫面解碼正確。待試聽選版、手機實掃，未發布。
- **60 秒旁白試聽版**　[影片](outputs/spot3d-v02/finale/voice01/SOIL-Class-60s-Yating-v01.mp4)採本機 Yating 臺灣中文九段旁白，原 55 秒版保留。下載畫面定格延長 5 秒，配樂延伸淡出，旁白約 56.9 秒結束。已分段試聽，完整解碼通過，音畫均 60 秒共 1,800 格，末 204 格 QR 區域與四張全畫面解碼正確。待確認旁白與手機實掃，未發布。
- **第八幕續算與全片試看**　已從第 1557 格續算至 1650 格，輸出[全片 55 秒](outputs/spot3d-v02/finale/SOIL-Class-Full-v02-test02.mp4)及[第八幕 8 秒](outputs/spot3d-v02/finale/SOIL-Class-Finale-v02-test02.mp4)。1,650 格原圖完整且雜湊不重複，兩片均為 1080p、30 fps，完整解碼及音畫長度檢查通過。已檢視七個接點、續算處及下載卡，試聽全片最後 10 秒。兩片各自最後 54 格 QR 區域及 3 張全畫面均解出 GitHub Releases。驗證資料見 finale 內 qa.json、continuity-qa.json、verified-qr.json。待試看及手機實掃，影片未發布。
- **大班雲端版正式發行**　已將 GitHub [v0.6.2](https://github.com/chunyifish/SOIL-Class/releases/tag/v0.6.2) 狀態、標題及說明改為正式版，確認附件 ID、網址和雜湊不變，Latest 維持 v0.7.1。三版本共五個下載連結 HTTP HEAD 均為 200。

### 續算前交接紀錄（下列續算步驟已執行）
- **第八幕收工交接**　使用者指定暫停，已停止本次 Blender 算圖。第 1411～1556 格已存於 `outputs/spot3d-v02/finale/frames/`（146 格），1557 格算到一半未存，剩 94 格。前七幕 47 秒版保留。第八幕 8 秒與全片 55 秒 MP4 均未完成，未發布。
- **本輪確認**　保留原場景，另存[收尾修正版](outputs/spot3d-v02/finale/SOIL-Finale-v02-test02.blend)。縮小標誌、延後頁首文字，調低加分版卡片反光。試算圖已檢視，`spacing.py` 檢查 1511～1650 格無重疊，標誌與品牌名稱間距最小約 37 px。已產出 `Full.wav` 和 `Finale.wav` 並試聽銜接段。修正後正式下載畫面與成片 QR 尚待驗證。
- **下次第一步**　在 `outputs/spot3d-v02` 確認最後存檔及無重複算圖程序，再執行 `.\blender-4.5.3-windows-x64\blender.exe -b --factory-startup -t 14 --python-exit-code 1 finale/SOIL-Finale-v02-test02.blend -o //frames/ -s 1557 -e 1650 -a *> finale/render-resume.log`。完成後在 `finale` 執行 `python finish.py`、`node verify-qr.cjs`，檢查 1650 格、音畫長度、接點、卡片文字與 GitHub Releases 連結。兩支腳本已寫好尚未執行，專案型別檢查與建置本輪亦未執行。
- **3D 廣告第七幕「留下學習歷程」**　新增第 1201～1410 格（7 秒，累計 47 秒），[前七幕 47 秒連播](outputs/spot3d-v02/archive/SOIL-Class-Opening-Archive-v02-test01.mp4)、[第七幕 7 秒](outputs/spot3d-v02/archive/SOIL-Class-Archive-v02-test01.mp4)與[場景](outputs/spot3d-v02/archive/SOIL-Archive-v02.blend)已存於本機。承接第六幕聲波與 22 道螺旋光流重新匯聚，於黑鏡水波上方凝結出三份香檳金邊翡翠光學玻璃文件（`MD` 課堂逐字稿含口述時間軸、`HTML` 課堂精華回顧含圖文預覽與統計圖、`XLSX` 互動與成績明細含試算表格與分頁籤），最後三份文件化光匯流並由三條延續光絲帶出「下課了，學習依然延續。」。立體聲配樂以三聲琉璃和聲對齊三份文件成形並以 Dmaj9 延續和弦收束。已驗證全片 1,410 格 PNG 不重複、H.264/AAC 完整解碼、音畫等長（47.00s／7.00s）以及 `overview.jpg`／`joins.jpg`（1198～1203 格與 1350～1355 格）／`poster.jpg` 視覺無瑕疵。待試看後接續第八幕收官。
- **3D 廣告第六幕「跨越語言」**　新增第 991～1200 格（7 秒，累計 40 秒），[前六幕 40 秒連播](outputs/spot3d-v02/language/SOIL-Class-Opening-Language-v02-test01.mp4)、[第六幕 7 秒](outputs/spot3d-v02/language/SOIL-Class-Language-v02-test01.mp4)與[場景](outputs/spot3d-v02/language/SOIL-Language-v02.blend)已存於本機。以 5 股行進波金絲與 54 支聲紋晶柱構成流動金色聲波，滑降至黑鏡水波帶映出金波倒影，並透過 Windows DirectWrite 擷取精準 2D 向量輪廓建立無黏連 3D 金邊立體字，依序浮現繁中、英文、日文、越南文、泰文五國語言（含完整越南文附加符號與泰文上下聲調），最後匯聚光絲帶出「讓理解，跨越語言。」。立體聲配樂以五音上行和聲對齊五語浮現並以 Dmaj9 和弦收束。已驗證全片 1,200 格 PNG 不重複、H.264/AAC 完整解碼、音畫等長（40.00s／7.00s）以及 `overview.jpg`／`joins.jpg`（988～993 格與 1146～1151 格）／`poster.jpg` 視覺無瑕疵。待試看後接續下一幕。
- **3D 廣告第五幕「即時回饋」**　補算完成最後第 990 格並完成封裝與驗收。新增第 751～990 格（8 秒），[前五幕 33 秒連播](outputs/spot3d-v02/answers/SOIL-Class-Opening-Answers-v02-test01.mp4)、[第五幕 8 秒](outputs/spot3d-v02/answers/SOIL-Class-Answers-v02-test01.mp4)與[場景](outputs/spot3d-v02/answers/SOIL-Answers-v02.blend)已存於本機。統計長條圖依專案截圖 09 呈現 28 人中 24 人作答（A 2 人、B 3 人、C 1 人、D 正解 18 人，答對率 75%），文字雲依專案截圖 16 呈現 12 組詞彙並由鏡頭穿越帶出「每一個回答，都值得被看見。」。已驗證全片 990 格不重複、H.264/AAC 完整解碼、音畫等長（33.00s／8.00s）、`overview.jpg`／`joins.jpg`（748～753 格與 939～944 格）及第 989～990 格銜接無閃爍。待試看第五幕後決定後續收尾幕數。
- **3D 廣告第四幕「全班連線」**　第三幕方向獲認可。新增第 511～750 格，[前四幕 25 秒連播](outputs/spot3d-v02/connect/SOIL-Class-Opening-Connect-v02-test01.mp4)、[第四幕 8 秒](outputs/spot3d-v02/connect/SOIL-Class-Connect-v02-test01.mp4)與[場景](outputs/spot3d-v02/connect/SOIL-Connect-v02.blend)已存於本機。以 12、13 號學生端截圖示範，28 支手機共用作答畫面，未進行真機連線。兩部影片皆完整解碼、音畫等長，已檢查接點及試聽。兩片 QR 均解碼為「SOIL Class | DEMO | 5826」，只供示意。待試看後接第五幕即時回饋。
- **3D 廣告第三幕「截圖出題」**　使用者認可第二幕，新增第 331～510 格，玻璃鍵帽按下後依操作手冊呈現框選與審題送出。使用專案 05、06 實機截圖製作動畫，未連線送題。已輸出[前三幕 17 秒](outputs/spot3d-v02/capture/SOIL-Class-Opening-Capture-v02-test01.mp4)、[第三幕 6 秒](outputs/spot3d-v02/capture/SOIL-Class-Capture-v02-test01.mp4)與[場景檔](outputs/spot3d-v02/capture/SOIL-Capture-v02.blend)。已驗證 510 格、完整解碼、音畫長度、接點與游標位置，審題卡細字在小螢幕較難閱讀。下一幕預計銜接學生手機掃碼與作答。
- **3D 廣告第二幕「匯聚」**　使用者認可第一幕方向，沿用原始 150 格，新增 151～330 格，以專案 SVG 生成雙色立體標誌。已輸出[兩幕連播 11 秒](outputs/spot3d-v02/reveal/SOIL-Class-Opening-v02-test01.mp4)、[第二幕 6 秒](outputs/spot3d-v02/reveal/SOIL-Class-Reveal-v02-test01.mp4)及[場景](outputs/spot3d-v02/reveal/SOIL-Reveal-v02.blend)。已驗證原始格、音畫長度、完整解碼與接點，試聽連播版。Blender 結束時報告 0.000023 MB 記憶體未釋放，180 格皆完整。待試看約第 7 秒暖白轉場與標誌合攏效果，下一幕預計製作 Alt + A 截圖出題。
- **3D 廣告第二版第一幕試鏡**　已確認三張美術概念方向，以 Blender 4.5.3 LTS Cycles 製作[金色種子萌芽 5 秒試鏡](outputs/spot3d-v02/SOIL-Class-Germination-v02-test01.mp4)。[可編輯場景](outputs/spot3d-v02/SOIL-Germination-v02.blend) 含 150 格動畫，音效另存同目錄 Germination.wav。1080p 試算每格約 6.5～7 秒，採 4 samples 降噪；補上芽尖並重算第 38～84 格。已檢查 150 格不重複、解碼、接點與音效，待確認是否採用。下一鏡預計由金色根系帶出品牌標誌。
- **3D 廣告第二版美術提案**　[概念圖](outputs/spot3d-v02/concepts/) 已產出種子萌芽、手機連線與品牌標誌三張 PNG（1672 × 941）。目前為 ImageGen 視覺參考，待確認後再做 Blender 測試，正式手機畫面須使用原始截圖，標誌依原始 SVG 建模。
- **三版本 3D 廣告試看版**　[36 秒影片](outputs/SOIL-Class-3D_v01.mp4) 與 [九幕預覽](outputs/spot3d-v01/preview.jpg) 已輸出至本機，保留舊版大班宣傳片。已檢查全片解碼、九幕構圖與第 33、34、35 秒 QR 解碼。待試看與聽審，尚未發布。
- **三版本比較圖卡、系統架構圖與文件全面同步至正式定案版 `v0.4.7` / `v0.6.2` / `v0.7.1`（2026-12-17）**：
  1. **重製三版本比較圖卡**：將 `assets/cards/edition-guide.png`（原僅比較 `v0.4.6` / `v0.6.1 預發行` 兩版）重製為三欄「三大版本比較」圖卡（`小班本機版 v0.4.7`、`大班雲端版 v0.6.2`、`雲端加分版 v0.7.1`），並留存獨立原始碼 `assets/cards/edition-guide.html`。
  2. **更新三套系統架構圖**：同步重繪 `assets/cards/card-3-local-architecture.png`（`v0.4.7`）、`assets/cards/card-3-cloud-architecture.png`（`v0.6.2`，移除預發行標示）與 `assets/cards/card-3-plus-architecture.png`（`v0.7.1`，補齊課堂看板、開課短網址、本機逐字稿／5 語翻譯字幕與下課三檔封存 `.xlsx`＋`.html`＋`.md`，同步更新 `docs/plus-cards/05-雲端加分版系統架構.png`）。
  3. **全面補齊 `v0.7.1` 升級資訊**：更新 `README.md`、`docs/EDITIONS-HIGHLIGHTS.md`、`docs/build_editions_guide.py`、`docs/SOIL-Class-三大版本亮點介紹.html`（含刷新內嵌大班架構圖）、`docs/editions-cards/build_editions_cards.py`、`docs/editions-cards/index.html` 並重繪 `editions-01-overview.png`、`editions-04-plus-danmaku-score.png`、`editions-05-plus-archive-mobile.png`（全數逐張視覺驗收完成）。
  4. **補齊 `v0.7.1` 真實軟體截圖與雲端加分版五頁亮點套組（`071`）**：重拍 `docs/screenshots/plus/` 全數 `v0.7.1` 實機畫面（新增 `plus-08-live-caption-shorturl.png` 5 語單列翻譯字幕＋自動短網址 QR 與 `plus-09-voice-settings.png` 語音設定卡），並將 `docs/plus-cards/` 全面升級為 `SOIL-Class-Plus-071.pdf`、`SOIL-Class-Plus-071.zip` 與新版 `01`–`04` 圖卡（保留 `3ef0adf` 最新架構圖與三版比較圖），同步更新 `README.md` 與 `TODO.md`。
- **SOIL Class 雲端加分版 `v0.7.1` ＋ 三大版本全面換標 F3 純向量 Logo（2026-12-16）**：
  1. **雙引擎課堂語音記錄（共用 Gemini API Key、資料全留本機不上傳 Supabase）**：
     - **`Alt+N` 背景靜默逐字稿**（[electron/transcriptRecorder.ts](electron/transcriptRecorder.ts)、[electron/gemini.ts](electron/gemini.ts)）：平時中文授課螢幕零字幕干擾；內建 16kHz PCM 能量偵測（靜音略過不浪費額度）＋智慧換氣切段，序列送輕量 `gemini-3.5-flash-lite`（帶課堂詞表與前段語境＋斷線重試 2 次＋本機防當機備援檔），亦支援於主畫面設定開課自動啟動。
     - **`Alt+C` 單列即時翻譯字幕**（[electron/liveCaption.ts](electron/liveCaption.ts)、[src/components/overlay/LiveCaptionBar.tsx](src/components/overlay/LiveCaptionBar.tsx)）：有外國學生時開啟 5 語（繁中／英／日／越／泰）單列貼底翻譯字幕，開啟時自動將工具列收合至右下角並動態計算安全寬度與單行滾動裁切舊句（[src/shared/captionFormat.ts](src/shared/captionFormat.ts)），語言切換固定於右下角迷你條不浮動干擾；兩模式切換不斷麥克風且共用同一條教學歷程時間軸。
  2. **下課三檔教學歷程封存**（[electron/reportExporter.ts](electron/reportExporter.ts)）：有錄音時下課自動結算最後一段尾音，同步輸出 **`課堂逐字稿.md`**（依時間軸穿插老師口述與出題節點）、`課堂精華回顧.html` 內建教學歷程區塊，以及 `互動與成績明細.xlsx` 第 7 分頁「課堂逐字稿」（無錄音維持原 6 分頁不變）。
  3. **開課自動短網址（方案 1A）＋極簡 QR 卡片**（[electron/shortUrl.ts](electron/shortUrl.ts)、[src/components/overlay/QrJoinCard.tsx](src/components/overlay/QrJoinCard.tsx)）：開課背景自動產生 `is.gd`（主）／`tinyurl.com`（備援）免註冊短網址顯示於單一底塊 QR 小卡與放大視窗方便筆電手打，QR 預設走最穩定的 GitHub 原址（放大視窗底部可一鍵切換短址大格）。
  4. **macOS Dock 風格極簡純圖示工具列＋「課堂看板（`Alt+L`）」＋修復工具列間歇性失靈**：根治 [OverlayPage.tsx](src/pages/OverlayPage.tsx) 在無出題期間每 1.75 秒背景輪詢把滑鼠穿透重置導致按鈕偶發無反應的 Bug；展開工具列大幅瘦身為純圖示膠囊配 2–4 字即時提示標籤，原「彈幕牆／計分」統一更名為「**課堂看板**」。
  5. **三大版本介面與 `gh-pages` 學生頁全面換上新版 F3 雙色太極嫩芽純向量 Logo**：
     - 雲端加分版 `v0.7.1`：`outputs/SOIL-Class-Plus-Portable-0.7.1.exe`（`103,477,722 bytes`，SHA-256：`D48BF9635B6543D757DC3A62A740A8246CE594C57D67B4E95CB363B86D4A9528`）與教師包 `outputs/SOIL-Class-Plus-Teacher-Kit-0.7.1.zip`（`103,746,913 bytes`，SHA-256：`684D915B4727FE09FA881EE0FBB62CDAE2749581ABF001CE984683F1DCA08842`）。
     - 大班雲端版 `v0.6.2`（隔離 worktree 僅換新 F3 向量 Logo 重包）：`outputs/SOIL-Class-Portable-0.6.2.exe`（`101,457,641 bytes`，SHA-256：`1763F9B928BFBC4AEAB6EE10AD3AAA4B6896B1D116ABC1E8BEBBA05B29780CCA`）與教師包 `outputs/SOIL-Class-Teacher-Kit-0.6.2.zip`（`101,486,876 bytes`，SHA-256：`F5269A2BFA5C27E71555037FDF47CDFD9BB62C0E59D62924D384591FF6239652`）。
     - 小班本機版 `v0.4.7`（保留原版編譯產物與 `cloudflared.exe`，無損替換 F3 新標重包）：`outputs/SOIL-Class-Portable-0.4.7.exe`（`101,456,543 bytes`，SHA-256：`1A347B4E9ACCBF797751B9959E4247415854BA619C0048FEDC370861A51DFCB0`）。
     - 全部通過 `typecheck`、`build`、4 項自動化測試（`transcript-recorder`、`live-caption`、`short-url`、`plus-verify`）與實機操作驗證；`gh-pages` 公開學生頁（`/`、`/v6/`、`/plus/`）亦同步換上新版 F3 向量 Logo。
     - 已推送 `origin/main`（`ddd28dd`）、`origin/gh-pages`（`6f1768c`），建立 GitHub Release [v0.7.1](https://github.com/chunyifish/SOIL-Class/releases/tag/v0.7.1)（Latest），並覆蓋更新 [v0.6.2](https://github.com/chunyifish/SOIL-Class/releases/tag/v0.6.2) 與 [v0.4.7](https://github.com/chunyifish/SOIL-Class/releases/tag/v0.4.7) 發行檔；三個最新版本 `.exe` 亦已各複製一份至桌面 `C:\Users\User\Desktop\AI Tools\SOIL Class` 備用。
- **三大版本正式定案與真實截圖亮點介紹完成（2026-12-16）**：確立專案專心維護 **小班本機版 `v0.4.7`**、**大班雲端版 `v0.6.2`**、**雲端加分版 `v0.7.1`** 三個官方版本，其餘專屬需求由教師透過 AI Agent 依開源 GitHub 自主客製改裝。實機擷取 8 張全新 `v0.7.0` 畫面（`docs/screenshots/plus/`，涵蓋 Supabase 一鍵部署、主畫面防呆補下載、8 軌道匿名彈幕、完整彈幕牆、低調計分與獎章、在線檢視離開畫面偵測、下課雙檔封存、以及雲端加分版學生手機端，均已隱私脫敏與視覺驗收），並產出：
  - GitHub 圖文指南 [docs/EDITIONS-HIGHLIGHTS.md](docs/EDITIONS-HIGHLIGHTS.md)（17 張真實截圖連結全數驗證）
  - 單檔離線網頁 [docs/SOIL-Class-三大版本亮點介紹.html](docs/SOIL-Class-三大版本亮點介紹.html)（內嵌 Base64 WebP 圖片與 PDF 列印排版）
  - 6 張新版 F3 向量 Logo 16:9 高解析度（2400×1350）亮點圖卡 [docs/editions-cards/](docs/editions-cards/index.html)（全數逐張視覺驗收完成）
  - **雲端加分版 `v0.7.0` 獨立亮點套組**（完全對齊小班本機版與大班雲端版風格與 README 下載列）：5 張 16:9 高解析亮點圖卡與預覽頁 [docs/plus-cards/](docs/plus-cards/index.html)、5 頁簡報級 PDF（`docs/plus-cards/SOIL-Class-Plus-070.pdf`）、圖卡＋PDF 打包檔（`docs/plus-cards/SOIL-Class-Plus-070.zip`）與獨立架構圖 [assets/cards/card-3-plus-architecture.png](assets/cards/card-3-plus-architecture.png)
  - **雲端加分版 `v0.7.0` 首次安裝教師包**：打包 `outputs/SOIL-Class-Plus-Teacher-Kit-0.7.0.zip`（內含正式 `.exe`、專屬 `一鍵部署說明.txt`、離線 7 步驟設定圖解 HTML 與 `LICENSE`），已通過 CRC 驗證並上傳至 GitHub Release `v0.7.0`，讓首次直接選用雲端加分版的教師也能完整依步驟開通空白 Supabase 專案。
  - 已同步更新 `README.md`、`TODO.md` 與 `PROGRESS.md`。
- **公開學生頁全面轉移至 GitHub Pages**：已於 `gh-pages` 分支啟用並驗證 [https://chunyifish.github.io/SOIL-Class/](https://chunyifish.github.io/SOIL-Class/)（`/` 與 `/v6/` 為 `v0.6.2` 最新抗爆量重連＋鎖屏喚醒版；`/plus/` 為 `v0.7.0` 加分版專用學生頁），後續不再回傳舊 `chatgpt.site`。
- **SOIL Class 加分版 `v0.7.0`（保留 `v0.4.7` 小班版與 `v0.6.2` 大班版）**：專注 Supabase 雲端模式並向下相容既有 `v0.6.x` 專案（可透過一鍵部署無痛升級），新增：
  1. **下課雙格式落地封存＋雲端自清**：下課一鍵於 `文件\SOIL-Class-紀錄\` 產出 `互動與成績明細.xlsx`（6 大分頁含名冊出席比對）與單檔離線 `課堂精華回顧.html`（內嵌所有截圖與手繪、點圖疊加、匿名展示模式與 PDF 列印）；確認寫檔成功後自動清空本次雲端資料庫與 Storage 圖片，主畫面另提供未清理雲端課堂的防呆補下載／清除列表。
  2. **低調計分與獎章系統＋老師手動加分**：自動計算作答（+10）、答對（+5）、每題前 3 名搶先（+5）、彈幕（+2，上限 20）與 4 枚獎章（🏅全勤、⚡手快、🎯神準、💬熱烈，每枚 +15）；全程**不顯示名次**降低比較壓力。老師可於懸浮「彈幕牆／計分（`Alt+L`）」與抽籤中選畫面秒按 `+1/+2/+5/-1` 加減分；學生手機端頂部低調顯示個人目前積分與獎章明細（並於下課畫面保留總分與獎章）。
  3. **離開畫面偵測（不加減分）**：學生切分頁／鎖屏時透過 `visibilitychange`/`pagehide` 輕量回報 `focused=false`，老師端線上人數立即減少、在線檢視即時標示「離開畫面」，不影響分數。
  4. **全螢幕零遮擋彈幕（`Alt+B`）＋ 完整彈幕牆檢視（`Alt+L`）**：直接整合於透明點擊穿透 `OverlayPage`，採 8 條防追撞軌道與高對比字牌，**預設匿名不顯示學生姓名**（開課自動啟用匿名，支援隨時切換具名）、4 秒發送冷卻與單人靜音；老師可於「彈幕牆／計分」的「全部彈幕」分頁瀏覽整堂課所有彈幕、搜尋關鍵字、一鍵大字聚焦討論，並直接幫發問同學加分。
  5. **全自動背景 Gemini 回答品質參考給分（免老師操作）**：簡答／文字雲收題、換題或下課匯出前，若已填 Gemini API Key 且開啟設定（預設開），主行程於背景靜默以 `gemini-3.5-flash-lite` 盲評（不送姓名、反字數偏誤、防提示詞注入）自動給予 `+0 / +1 / +3` 參考品質加分並批次入帳（`award_points_batch`，向下相容舊後端），完整寫入學生積分與下課 Excel 明細。
  6. **實機＋20 位虛擬學生端對端驗證通過（2026-12-15）**：真實 Supabase 專案一鍵升級完成後，實測 20/20 入班、5 位離開畫面人數即時下降與 3 位切回前景回升（不扣分）、兩輪共 19 則匿名彈幕即時加分、20/20 點圖與手繪合成及搶先加分、下課雙檔封存與退場全數 0 失敗；便攜檔 `outputs/SOIL-Class-Plus-Portable-0.7.0.exe`（SHA-256：`FA3BFCDFC79863665A76713B507D59283091865E049B5320EB1227F705FE2F7A`）已備妥並準備發布至 GitHub Release `v0.7.0`。
- **大班版行銷短片**　[全班一起答 v01](outputs/SOIL-Class-大班版_全班一起答_v01.mp4) 為本機試看版，55.5 秒、1080p、臺灣華語合成旁白、繁中字幕與原創配樂。沿用既有操作截圖，300 人手繪為模擬學生彩排。已抽幀檢視、完整解碼並核對片尾 QR 指向 GitHub 首頁。待聽審與確認是否發布。
- **教師實作講義**　新增 [大班版 v0.6.2 Supabase 設定圖解](docs/SOIL-Class-大班版-Supabase設定圖解-v0.6.2.html)。已核對 Supabase 權限預覽及教師端設定元件，檢查 7 節、16 處圖片載入、章節跳轉、放大與窄螢幕排版。本次未產生權杖或重新部署。下次試教可觀察教師能否獨立完成三項權限設定及手機交卷。
- **目前狀態**　雙版本皆已完成實戰缺陷修復與百人／三百人混合彩排驗證：
  - **小班本機版 `v0.4.7`**：免資料庫本機架構，根治選題期間偶發重跑 Gemini 判讀，新增底圖瘦身（`960px / JPEG 70`）、手機載圖 `0～1.8 秒` 錯峰與 2 次自動重試，以及主畫面／QR 卡片「**自動 / Cloudflare / Pinggy**」公開通道手動切換。
  - **大班雲端版 `v0.6.2`（預發行）**：根治雲端 1.75 秒輪詢導致截圖自動判讀無限跳動 Bug、強化 `CloudStudent` 抗爆量重連與鎖屏喚醒同步（已部署至 GitHub Pages `/` 與 `/v6/`），並補齊大／小班混合彩排腳本與 10 分鐘單人真機驗收清單（[docs/class-v6-self-check.md](docs/class-v6-self-check.md)）。
- **最新混合彩排實測摘要（2026-12-13）**：
  - **大班版 `v0.6.2`（Supabase）100 人同秒爆量（`burst`）**：入班 100/100（`p95 225ms`）、底圖 200/200 零失敗、手繪 100/100（`p95 2.16s`、最慢 `2.31s`）、文字雲 100/100（`p95 539ms`）、背景輪詢 5,446 次零失敗（`p95 120ms`）；估算僅佔免費月額度 Edge Functions `0.07%`、下載 `0.46%`（[紀錄](outputs/rehearsal-100-burst-2026-12-13T12-18-37.log)）。
  - **大班版 `v0.6.2`（Supabase）300 人自然課堂（`natural`）**：入班 300/300（`p95 169ms`）、底圖 300/300 零失敗、手繪 300/300（`p95 549ms`、最慢 `848ms`）、背景輪詢 16,056 次零失敗（`p95 110ms`）；估算佔免費月額度 Edge Functions `0.12%`、下載 `0.65%`（[紀錄](outputs/rehearsal-300-natural-2026-12-13T12-31-51.log)）。
  - **小班版 `v0.4.7`（Cloudflare 主通道）100 人自然課堂（`natural`）**：入班 100/100（WS 100、0 斷線、`p95 508ms`）、底圖 200/200 零重試零失敗（平均約 `44 KB`/張）、手繪 100/100（`p95 26ms`、最慢 `31ms`）、文字雲 100/100（`p95 47ms`）（[紀錄](outputs/rehearsal-local-100-natural-2026-12-13T14-07-56.log)）。
  - **小班版 `v0.4.7`（Pinggy 443 免費備援）100 人對照**：底圖瘦身與錯峰重試將 `burst` 底圖失敗率由 `39.6%`（57/144）降至 `14.4%`（19/132），但免費單條 SSH 隧道同時轉發連線上限約 65–95 條，故 Pinggy 明確定位為 **40 人內小班救火備援**（[紀錄1](outputs/rehearsal-local-100-burst-2026-12-13T13-41-35.log)、[紀錄2](outputs/rehearsal-local-100-natural-2026-12-13T14-14-19.log)、[紀錄3](outputs/rehearsal-local-100-burst-2026-12-13T14-24-46.log)）。
- **本輪 GitHub 發布（2026-12-13）**　已推送至 `origin/main`（`6955100`）並發布 [v0.4.7 小班本機版](https://github.com/chunyifish/SOIL-Class/releases/tag/v0.4.7)（`outputs/SOIL-Class-Portable-0.4.7.exe`）與 [v0.6.2 大班雲端版預發行](https://github.com/chunyifish/SOIL-Class/releases/tag/v0.6.2)（`outputs/SOIL-Class-Teacher-Kit-0.6.2.zip`、`outputs/SOIL-Class-Portable-0.6.2.exe`）；`README.md` 首頁下載連結已同步更新。
- **下次開工第一步**　於第二台 Windows 電腦實測 `SOIL-Class-Plus-Portable-0.7.1.exe` 跨機免重部署開課、背景逐字稿與簡答／文字雲 Gemini 背景品質加分於 `.xlsx`／`.html`／`.md` 之呈現；並持續觀察正式教室使用體驗。

## 已完成

- **v0.6.2 大班版修復、v0.4.7 小班版強化與雙版混合彩排實測（2026-12-13）**：
  - **修復教師端截圖自動判讀重跑 Bug**（大班 `v0.6.2` 與小班 `v0.4.7` 同步修補）：於 `OverlayPage.tsx` 穩定 `onClose`/`onLaunched` 回呼，並將 `AiQuestionModal.tsx` 初始化 `useEffect` 鎖定僅依賴 `[visible, screenshotUrl]`，徹底消除大班版每 1.75 秒輪詢造成無限循環跳動與重打 Gemini API（以及小班版遇學生入班偶發重跑）問題。
  - **強化大班雲端學生端抗爆量重連與喚醒同步**（`src/cloudStudent.ts`、`src/pages/StudentPage.tsx`）：已入班拿到 `publishable` 後，輪詢遇塞車改原地退避重試，不再強制 `disconnect()` 重打 `join` Edge Function 或踢回登入頁，恢復後自動切回綠燈；新增 `visibilitychange`/`online` 監聽於解鎖或切回分頁時立即補查新題（已通過單元模擬驗證 `CLOUD_STUDENT_RESILIENCE_PASS`，待同步部署至公開託管站點）。
  - **小班本機版 `v0.4.7` 強化與獨立封裝**：整合 `v0.4.6` 手繪收件改進與防重跑修復；新增 `electron/main.ts` 題目底圖壓縮（`960px / JPEG 70`）、手機端 `StudentDrawingPad.tsx`／`StudentPage.tsx` `0～1.8 秒` 錯峰載圖與 2 次自動重試，以及主畫面與 QR 卡片「`自動 / Cloudflare / Pinggy`」三段公開通道手動切換（獨立通過 `typecheck`、`build`、ASAR 143 模組與 `cloudflared.exe` 完整性驗證）。
  - **建立大／小班混合彩排工具與單人真機驗收清單**：新增 [tests/class-rehearsal.mjs](tests/class-rehearsal.mjs)（`npm.cmd run rehearsal`）、[tests/local-rehearsal.mjs](tests/local-rehearsal.mjs)（`npm.cmd run rehearsal:local`）與 [docs/class-v6-self-check.md](docs/class-v6-self-check.md)，支援純 Node 960×540 彩色透明手繪 PNG、自然／同秒爆量／保守三種節奏與結案報告自動存檔至 `outputs/`，並完成五場真實大／小班 100～300 人混合彩排實測。

- **雙版本圖卡與架構圖發布（2026-12-13）**：
  - **大班版 `v0.6.1` 圖卡與雲端架構圖**（`e06cf11`）：依教師端、學生端與雲端函式核對架構，從 `assets/cards/large-class-061.html` 匯出四張圖卡與四頁 PDF，並發布至 GitHub 首頁與 `v0.6.1` Release（PDF、ZIP 連結皆回應 HTTP 200）。
  - **小班版 `v0.4.6` 本機架構圖**（`a5c28d8`）：依大班版樣式從 `assets/cards/small-class-046.html` 重繪並匯出 PNG 與 PDF，區分網際網路主備通道與區域網路直連，保留原圖並與線上逐位元組核對相符。
  - **小班版整套九張圖卡、選版指南與打包下載**（`def0de6`、`25d61d8`）：更新 README 並發布九張圖卡、九頁 PDF、ZIP 與兩版選用指南（核對 14 個檔案及兩個下載檔）。操作截圖沿用 `v0.4.4`，說明依 `v0.4.6` 更新；新版原稿為 `docs/promo-cards/small-046.html`（舊版 `build_promo_cards.py` 會產生 `v0.4.4` 圖卡，請勿覆寫新版）。
- **v0.6.1 大班版教師一鍵部署與全新安裝驗證（2026-12-13）**：
  - 主畫面新增專案選取與短效權杖一鍵安裝、升級、驗證與續做流程；建置時由 `docs/class-setup.cjs` 打包資料庫腳本與課堂函式，權杖不寫入設定檔。
  - 離線助手精簡為首次安裝、升級、換電腦三種情境，自動辨識專案網址並提供控制台連結，全新安裝不再建立舊手繪資料表（Chrome 與 PGlite 測試通過，未在其他教師專案測試）。
  - **真實專案安裝驗證**：依使用者要求刪除舊測試專案並新建空白 `SOIL Class` 專案（東京區；建立時 Supabase 報價 US$0／月），以 7 天、限單一專案權杖（Project settings 唯讀、Database 讀寫、Edge Functions 讀寫）完成資料庫安裝、函式部署與內建師生連線測試；新教師授權碼已由使用者備份、部署權杖已撤銷。實體手機掃 QR Code 入班成功（教師端人數 0 → 1）；權杖、教師授權碼、參測帳戶及專案代碼均未寫入文件。
  - **建置與壓測驗證**：`typecheck`、`build`、`pack:portable`、ASAR 比對、7-Zip、教師包 CRC、隔離 Electron 模擬操作、Chrome 離線助手、PGlite 新建升級與失敗重試全數通過。另以新測試專案完成 300 人七種題型交卷、重開與再答模擬（手繪 300/300 相符）及 300 人背景查詢 3,437 次零失敗；`v0.4.6` 小班版與 `v0.6.0` 檔案雜湊未變。
- **v0.6.0 雲端大班版全題型接入（2026-12-13）**：沿用標準主畫面、懸浮工具列與單一課堂 QR，將七種作答、名單、收題、重開、公布、再答、統計與下課接入 Supabase（含公開學生頁雙連結支援），並建置本機試教包（未單獨發布至 GitHub，由 `v0.6.1` 接續預發行）。同步保留小班版 `v0.4.6`，移除本機舊手繪版 10 個檔案及 GitHub 的 3 個 `beta.2`/`beta.4` 舊附件。

- **v0.5.0-beta.4 教師自建專案（2026-12-12）**：新安裝由老師輸入自己的 Supabase Project URL，保留共用學生頁。成功派題後可加密保存專案與教師授權碼，舊版憑證仍綁定原專案。新增離線設定助手，從既有 migration 與 Edge Function 組合初始化 SQL 和單檔 index.ts。Chrome 已驗證亂數與雜湊，本機 PGlite 模擬 Storage 資料表測過初始化、入班、缺圖拒收與重送去重。未建立其他老師的帳號或專案，未更動原雲端服務，其他老師的實際部署及手機測試待驗證。

- **v0.5.0-beta.3 教師設定簡化（2026-12-12）**：兩個網址改用預設值並保留進階設定。首次成功派題後，依勾選狀態以 Electron safeStorage 將授權碼加密保存在 userData/data/drawing-teacher.enc。自訂連線不讀入已存授權碼到輸入欄，也不使用它派題。型別、建置、Chrome 回歸測試及 Windows Electron 測試通過。可在建置後執行 `node_modules/.bin/electron.cmd tests/drawing-key.cjs`，以獨立資料夾和模擬服務測試錯碼、不保存、加密、重開教師視窗、切換網址、清除及拒絕非教師頁存取。未改動雲端及學生頁。

- **v0.5.0-beta.2（2026-12-12）**：部署 Supabase 收件服務第 3 版與 Sites 公開學生頁第 2 版。分散入班與簽發上傳網址、減少狀態查詢、合併收件驗證、保留同分頁草稿、壓縮大圖。首次重疊壓測出現整班交卷逾時。修正後獨立完成 200 人集中、250 與 300 人分波、200 人 30 分鐘長測，詳見 [測試紀錄](docs/drawing-beta2.md)。型別、建置、Chrome 模擬流程、公開站資源比對、NSIS 封裝完整性驗證通過。Windows 便攜檔 SHA-256 為 `BD6800E3EED8D743E33D26F19F07F26D6583DD31D2703D34DED59EC0974DE0D9`，未簽章。舊版檔案雜湊不變，兩個大班版共用已更新的線上服務。

- **v0.5.0-beta.1 Supabase 大班手繪試行（2026-12-12）**：建立「SOIL Class Drawing Pilot」獨立免費測試專案，部署私有 Storage、Postgres 資料表和 `soil-drawing` Edge Function。桌面端新增獨立入口，延用螢幕框選與手繪畫廊。手機掃碼後輸入暱稱，以簽名上傳網址直接上傳透明筆跡，雲端確認入帳後回覆。教師主要接收計數，畫廊按頁取得 12 份作品。
  - **驗證**：型別檢查、建置、Windows 便攜封裝檢查通過。在 Chrome 以本機學生頁連真實 Supabase，驗證匿名入班、底圖、畫布 PNG、收件確認、作品下載與停答。公網測試從同一來源以 30 人為一波，150 人在約 3.4 秒內開始交卷，150 份均入帳，147 份在 3 秒內確認，收件 p95 約 2.28 秒。入班加底圖的 p95 約 6.97 秒。教室手機與電信網路待驗證。
  - **交付**：`outputs/SOIL-Class-Portable-0.5.0-beta.1.exe`。測試專用教師授權碼另存在本機 `outputs/`，只將其雜湊寫入 Supabase，公開學生頁與便攜檔皆不含該授權碼。保留既有 `v0.4.6` 的可執行檔，SHA-256 與改動前一致。
  - **學生入口（歷史測試）**：大班手繪學生頁曾由 Sites 託管靜態檔案並完成入班與作品上傳驗證。其舊 Supabase 測試專案已於 2026-12-13 依使用者要求刪除，該入口不再是有效的線上測試環境；本次全新安裝使用獨立的 `SOIL Class` 專案，請勿使用舊專案網址。
- **v0.4.6 手繪交卷與入班修正（2026-12-12）**：WebSocket 失敗後改用 HTTP polling，加入逾時可重試，換 QR Code 時不沿用不同的舊課堂代碼。手繪將共用底圖與透明筆跡分開，底圖就緒後才可送出，只上傳筆跡 PNG。逾時保留畫布，重送更新同一份作品，舊輪次的交卷會被拒收。老師端每批顯示 12 份，可點開合成大圖。
  - **本機驗證**：型別檢查與建置通過。以 Chrome 模擬 WebSocket 拒絕、首張底圖載入失敗及首次交卷回覆遺失，確認可加入、重載底圖仍有筆跡、重送不重複計數，並驗證畫廊分批與放大合成。WebSocket 與 HTTP polling 各模擬 20／50 人，皆全數入班及入帳。50 人本機收件確認分別約 14 ms 與 95 ms。尚待教室網路和實體手機驗證。
- 建立專案根目錄基礎文件與 `materials/classpoint-research.md`。
- 確立產品名稱為 **SOIL Class**（`SOIL` 品牌），安裝官方 Stitch 外掛並建立 `SOIL Class Organic Minimalist` 設計系統與三大極簡設計稿。
- 整合官方 `@google/genai`（v3.7.0 Interactions API，`store: false` 保護隱私），並升級 Cloudflare Quick Tunnel（`--protocol http2`、429 自動退避重試與 `localhost.run` 備援；實機截圖確認公網 4G/5G 通道正常運作）。
- **v0.3.0 產品聚焦重構（零備課・截圖即出題極簡版）**：
  - 移除事前備課題組與批次匯入，精簡主視窗 `src/pages/DashboardPage.tsx` 為極簡啟動面板。
  - 新增 `src/components/overlay/ScreenSnipOverlay.tsx`（`Win+Shift+S` 風格局部框選截圖與一鍵截整頁）。
  - 升級 `electron/gemini.ts` 與 `src/components/overlay/AiQuestionModal.tsx`：優先辨識畫面中已寫好的原題與選項，無原題時看圖出題，支援自動直發與免 AI 秒發。
  - 新增「圖上點選（Pin on Image）」題型、「同題再做一次」前後輪對照與收合迷你進度膠囊。
- **v0.3.1 懸浮面板拖曳與點擊互動徹底修復**：
  - 找出根因：`OverlayPage.tsx` 外層 `pointer-events-none` 被未宣告 `pointer-events-auto` 的子元件（`QrJoinCard`、`TimerWidget`、收合 `FloatingDock`、`AiQuestionModal`、`NamePickerModal`、`ScreenSnipOverlay`、`DrawingCanvas` 工具列）繼承，導致無法接收滑鼠懸停、點擊與拖曳事件。
  - 為所有懸浮元件補齊 `pointer-events-auto` 與 `data-overlay-interactive="true"`；`OverlayPage.tsx` 改採全域 `mousemove` + `elementFromPoint` 命中偵測，並與 `useDraggable.ts` 的 `window` 層級拖曳監聽／互動鎖定整合，避免快速拖曳掉拍或點擊穿透干擾。
  - `QrJoinCard` 與 `TimerWidget` 改為按住卡片任意空白處即可拖曳（自動避開按鈕，並為 `BrandLogo` 圖片加上 `draggable={false}`），同時依卡片實際尺寸限制拖曳範圍避免移出螢幕。
  - 通過 `npm.cmd run typecheck`、`npm.cmd run build`，重新打包完成 `outputs/SOIL-Class-Portable-0.3.1.exe`。
- **v0.3.2 工具列 QR 掃碼開關明確化**：
  - 依實機回饋將 [FloatingDock.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/overlay/FloatingDock.tsx) 的線上人數鍵升級為明確的 **「QR 掃碼」圖示按鈕＋線上人數膠囊**（展開與收合狀態皆支援），並於 QR 卡片關閉鈕補上提示，方便老師於關閉後隨時再打開給有需求的學生掃描；重新打包至 `outputs/SOIL-Class-Portable-0.3.2.exe`。
- **v0.3.3 修正懸浮列斷行問題**：
  - 將 `FloatingDock.tsx`、`ScreenSnipOverlay.tsx`、`DrawingCanvas.tsx` 由 `left-1/2 -translate-x-1/2` 改為 `inset-x-0 flex justify-center` 全寬置中容器，並補上 `whitespace-nowrap` 與 `shrink-0`，徹底解決文字折行佔高度問題，重新打包至 `outputs/SOIL-Class-Portable-0.3.3.exe`。
- **v0.3.4 修正 Gemini 看圖出題 API 400 錯誤**：
  - 依實機截圖回報（`400 The value 'image' is not supported for 'input[1].type' in v1`）修正 [electron/gemini.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/gemini.ts)：改用 `user_input` 步驟結構包裹 `text`＋`image` 內容並設定 `apiVersion: 'v1beta'`，同時優化前端錯誤訊息顯示，打包完成 `outputs/SOIL-Class-Portable-0.3.4.exe`。
- **v0.3.5 現場授課體驗大升級（零遮擋派題＋大畫面結果＋自動下課通知）**：
  - 派發題目後預設不自動彈出結果框（[OverlayPage.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/pages/OverlayPage.tsx)），改由下方工具列（[FloatingDock.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/overlay/FloatingDock.tsx)）即時顯示「**已回答 N/M 人・顯示結果**」，由老師點擊再展開／收起。
  - 結果視窗（[ResultsPanel.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/overlay/ResultsPanel.tsx)）預設寬度放大至 `90vw / max-w-6xl`（並提供近全螢幕放大切換），同步放大題目、選項長條圖、詞雲、簡答牆、圖上點選底圖與手繪畫廊（單人作答自動置中大圖展示）。
  - 修正下課同步（[electron/server.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/server.ts)、[electron/main.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/main.ts)、[StudentPage.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/pages/StudentPage.tsx)）：關閉程式或結束上課時先送出 `session:ended` 再關通道，且手機端斷線逾時（約 4.5 秒）亦會自動切換為「**下課囉！本堂課已結束**」，打包完成 `outputs/SOIL-Class-Portable-0.3.5.exe`。
- **v0.3.6 零遮擋選題體驗＋全站臺灣繁體用語校對**：
  - 依使用者選定的**方案 1** 重構 [AiQuestionModal.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/overlay/AiQuestionModal.tsx) 與 [OverlayPage.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/pages/OverlayPage.tsx)：拿掉全螢幕暗色遮罩與置中大視窗，截圖後於底部浮出單行橫向「選題膠囊列」（附縮圖重截、六大題型、AI 協助／直接發送切換與選填指令），需要預覽時改於右下角彈出可拖曳審題小卡，讓中央投影片全程 100% 清晰可見。
  - 全面盤點前端與後端中文字串，統一修正為臺灣常用用語（`詞雲 → 文字雲`、`公網／區網 → 行動網路 4G/5G／區域網路`、`收卷中 → 作答中／開放作答中`、`派發／秒發 → 送出／直接發送`、`房間代碼 → 課堂代碼`、`人在線 → 人已連線`、`已截取 → 已擷取`），打包完成 `outputs/SOIL-Class-Portable-0.3.6.exe`。
- **v0.3.7 角落版位配置優化**：
  - 將 [QrJoinCard.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/overlay/QrJoinCard.tsx) 預設改至**右上角**（避開簡報左上角標題），[TimerWidget.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/overlay/TimerWidget.tsx) 預設移至**左下角**，與右下角審題小卡各自獨立互不遮擋，打包完成 `outputs/SOIL-Class-Portable-0.3.7.exe`。
- **v0.3.8 QR 掃碼卡片版面優化**：
  - 重新設計 [QrJoinCard.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/overlay/QrJoinCard.tsx) 讓 **QR Code 滿寬佔卡片近 70% 主面積**（寬度更精巧、QR 面積放大近 7 倍），搭配 `480px` 高解析度 QR 生成（[electron/main.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/main.ts)），課堂代碼與網路切換／複製連結收斂為簡潔兩細列，打包完成 `outputs/SOIL-Class-Portable-0.3.8.exe`。
- **v0.3.9 新增獨立「是非題（O / X）」**：
  - 於選題膠囊列、Gemini AI 提示詞與後處理（[electron/gemini.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/gemini.ts)）、老師結果視窗（[ResultsPanel.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/overlay/ResultsPanel.tsx)）與學生手機頁（[StudentPage.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/pages/StudentPage.tsx)）完整新增是非題，強制固定兩選項 `O 是（正確）`、`X 否（錯誤）` 避免 AI 誤編 4 選項；同時強化單選／多選題 AI 忠實保留截圖原選項數量，打包完成 `outputs/SOIL-Class-Portable-0.3.9.exe`。
- **教學與系統架構圖卡＋GitHub 發布**：
  - 製作三張 SOIL 品牌高解析度 PNG 圖卡並經視覺逐張檢查確認無斷字裁切：`assets/cards/card-1-quickstart.png`（4 步驟上手）、`assets/cards/card-2-features.png`（7 大題型與快捷鍵速查）、`assets/cards/card-3-architecture.png`（系統技術架構圖），已嵌入 `README.md`。
  - 更新 `.gitignore` 排除 `outputs/` 與 `.env*`，完成無金鑰外流掃描後建立首次提交並推送至 `https://github.com/chunyifish/SOIL-Class`（Private）。
  - 上傳 `outputs/SOIL-Class-Portable-0.3.9.exe`（96.1 MB）至 GitHub Release：`https://github.com/chunyifish/SOIL-Class/releases/tag/v0.3.9`。
- **v0.4.0「投影片即題庫」AI 優先自動判讀原題與題型＋資訊不足退回人工判讀**：
  - 新增 `analyzeSlideForAutoQuestion`（[electron/gemini.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/gemini.ts)）與 `ai:autoDetectFromImage` IPC 通道（[electron/main.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/main.ts)、[electron/preload.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/preload.ts)）：截圖後優先由 Gemini 判讀是否為講者預先安排的單一完整原題與題型（支援 `[是非]`/`[多選]`/`[點圖]`/`[手繪]`/`[文字雲]`/`[簡答]` 標籤辨識並自動清除標籤；選擇題若未偵測到至少 2 個原選項會自動降級退回，絕不硬編選項）。
  - 升級 [AiQuestionModal.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/overlay/AiQuestionModal.tsx)：
    - 截圖完成後自動進入輕量無遮罩「判讀中」膠囊（附「手動選題」鈕可隨時中斷直選）。
    - **資訊充足（`ready`）**：直接依講者原題與原題型進入右下角審題小卡（開啟「自動送出」時僅此情境才會直接發送）。
    - **資訊不足（`needs_teacher`）**：強制退回底部手動選題膠囊列，顯示簡短原因、高亮 1–2 個 AI 推薦題型，並保留已擷取到的提問原句（點「直接發送」可免重跑 AI 直接沿用）。
    - 右下角審題小卡新增「7 題型一鍵切換」與單選／多選題增刪選項功能，並保留 `AI 重整` 鈕。
  - 新增 `autoDetectSlideQuestion` 本機設定（預設開啟），可於 [DashboardPage.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/pages/DashboardPage.tsx) 與懸浮選題微調列切換，完成打包並推送 GitHub Release `v0.4.0`（使用者實機測試回饋「效果相當好」，唯盼加速 Gemini 判讀）。
- **v0.4.1 Gemini 原題判讀極速優化**：
  - **低延遲思考層級**：於 [electron/gemini.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/gemini.ts) 全面指定 `generation_config.thinking_level`（`gemini-3.5-flash-lite` 採 `minimal` 近零思考、`gemini-4-hydrogen` 採 `low` 最低延遲，移除原先預設 `high` 的長思考等待）。
  - **極速原題判讀雙軌模型**：新增 `fastAutoDetectModel` 設定（預設開啟，可於 [DashboardPage.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/pages/DashboardPage.tsx) 與 [AiQuestionModal.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/overlay/AiQuestionModal.tsx) 切換），讓「原題自動判讀」預設走 `gemini-3.5-flash-lite`，看圖新出題與簡答歸納仍維持所選主模型。
  - **AI 專用輕量縮圖＋`resolution: 'medium'`**：於 [electron/main.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/main.ts) 新增 `shrinkImageForAi`（使用 Electron `nativeImage` 縮至最大寬度 `960px`、JPEG 72）並於圖片內容加上 `resolution: 'medium'`，大幅減少上傳量與視覺 token，同時學生端仍保留原畫質截圖。
  - **精簡 Prompt／輸出與 Client 快取**：大幅精簡原題判讀提示詞與輸出字數（`ready` 時不吐多餘 `reason`、`explanation` 限 20 字內），並快取 `GoogleGenAI` 實例重複使用連線。
  - **全介面題型文字精簡統一**：將選題膠囊列、審題小卡（[AiQuestionModal.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/overlay/AiQuestionModal.tsx)）、老師結果視窗（[ResultsPanel.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/overlay/ResultsPanel.tsx)）與學生手機頁（[StudentPage.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/pages/StudentPage.tsx)）的題型標籤全面統一為 **`是非／單選／多選／點圖／手繪／文字雲／簡答`**。
  - **公網通道權威 DNS 無污染探測＋啟動即背景預熱**：
    - 找出 5G 手機秒掃 `trycloudflare.com` 出現 `DNS_PROBE_FINISHED_NXDOMAIN` 的根因：`trycloudflare.com` 的 SOA TTL 為 60 秒，提早查詢任何遞迴 DNS（含系統 DNS）都會觸發 60 秒負快取；另修復 Node 22 `autoSelectFamily` 下自訂 `lookup` 的 `{ all: true }` 回呼格式。
    - 於 [electron/tunnel.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/tunnel.ts) 改以**只輪詢 Cloudflare 權威 DNS（`kevin.ns.cloudflare.com`）**確認發佈後，再以已知 IP 自訂 `lookup` 驗證 `/api/health` 回傳 `200`（完全不污染遞迴 DNS），並補上就緒後斷線自動重連；端對端實測 15.6 秒即就緒，就緒瞬間中華電信 DNS (`168.95.1.1`)、Google DNS (`8.8.8.8`) 與 OS HTTPS 全部首次查詢一次命中 `200 OK`。
    - 於 [electron/server.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/server.ts)、[electron/main.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/main.ts) 與 [DashboardPage.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/pages/DashboardPage.tsx) 加入「程式啟動與結束上課後自動於背景預熱公網通道」，主畫面即時顯示預熱狀態，按「開始上課」直接沿用預熱通道；並將權威 DNS 輪詢加密至 `650ms` 縮短等待；[QrJoinCard.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/overlay/QrJoinCard.tsx) 驗證期間顯示即時秒數並新增一鍵重新產生公開網址按鈕。
  - **消除截圖左上角 `SOIL Class` 系統標題殘影**：於 [electron/main.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/main.ts) 與 [OverlayPage.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/pages/OverlayPage.tsx) 截圖改用 `overlayWin.hide()/show()` 取代 `setOpacity(0)`，並清空懸浮視窗標題且攔截 `page-title-updated`，重新打包完成 `outputs/SOIL-Class-Portable-0.4.1.exe`，已推送至 `main`（`f1716cb`）並發布 GitHub Release：`https://github.com/chunyifish/SOIL-Class/releases/tag/v0.4.1`。
- **v0.4.2 本機高併發瘦身優化（100–150 人規模）＋收合工具列單列極簡化**：
  - **媒體改走 HTTP 二進位長快取（含 Cloudflare Edge 快取）**：於 [electron/server.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/server.ts) 新增記憶體媒體快取與 `GET /api/media/:filename`（附 `Cache-Control: public, max-age=3600, immutable`）及 Vite 靜態資源長快取，題目截圖與學生手繪作品不再以 Base64 塞進 Socket.IO 或 Electron IPC（單筆 `session:state` 封包由約 253 KB 縮減至 **430 bytes**，縮小逾 600 倍；且透過 `.jpg` 靜態網址可由 Cloudflare 邊緣節點快取，大幅省下老師筆電上傳頻寬）。
  - **消除 $O(N^2)$ 交卷廣播風暴＋高頻節流**：改寫 [electron/server.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/server.ts) 與 [StudentPage.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/pages/StudentPage.tsx)，學生送出答案時僅透過 `ack` 即時確認本人狀態，不再重播給全班其他同學；老師端畫面更新改為 `150ms` 節流合併，學生端線上人數改用 `800ms` 合併的超輕量 `session:count` 事件；同步調整 `httpServer` keep-alive、`pingTimeout: 12000` 與手機重連寬限，降低高併發瞬抖誤判下課的機率。
  - **整頁截圖尺寸瘦身**：[ScreenSnipOverlay.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/overlay/ScreenSnipOverlay.tsx)「直接截整頁」改為自動縮至最大寬度 `1280px`（JPEG 82），兼顧手機清晰度與傳輸速度；[StudentDrawingPad.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/student/StudentDrawingPad.tsx) 補上 `crossOrigin = 'anonymous'` 確保 HTTP 底圖可順暢匯出畫布。
  - **收合工具列改為單列極簡設計**：重構 [FloatingDock.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/overlay/FloatingDock.tsx) 收合狀態，將原本上下兩層浮動的「已回答｜顯示結果」膠囊與底列合併為單一水平膠囊列（依序排列：拖曳把手、`✂ 截圖出題`、`● 已答 N/M・顯示結果／收起`、`QR N人`、展開鈕），畫面更清爽不雜亂。
  - 完成打包 `outputs/SOIL-Class-Portable-0.4.2.exe`（100,806,787 bytes），已於 `README.md` 補上單堂課建議安全人數 100 人以內說明，並推送至 `main`（`ab82961`）及發布 GitHub Release：`https://github.com/chunyifish/SOIL-Class/releases/tag/v0.4.2`。
- **v0.4.3 收合工具列截圖不自動展開＋公網預熱優化**：
  - **收合工具列狀態與位置完整保留**：將 `dockCollapsed` 狀態提升至 [OverlayPage.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/pages/OverlayPage.tsx) 管理並傳入 [FloatingDock.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/overlay/FloatingDock.tsx)；截圖覆蓋層開啟時改以 `hidden` 視覺隱藏而不卸載覆蓋元件，使截圖後一律維持收合單列狀態（除非老師手動點展開），並同步保留所有懸浮面板拖曳位置。
  - **下課保留已預熱通道（二次開課 0 秒秒開）**：更新 [electron/server.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/server.ts) 與 [electron/main.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/main.ts)，結束課堂時先送出 `session:ended` 並以 `io.disconnectSockets(true)` 中斷所有舊學生連線（不呼叫 `io.close()` 以免誤關底層 `httpServer`）、同時輪換全新 4 位數課堂代碼並封鎖下課期間的新加入請求，完整保留已就緒公網通道直到程式關閉；第二次啟動課堂直接沿用，0 ms 就緒。
  - **雙權威 DNS 並行探測＋35 秒逾時自動重抽＋主畫面秒數回饋**：更新 [electron/tunnel.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/tunnel.ts) 同時並行查詢 `kevin` 與 `dana` 兩台 Cloudflare 權威 DNS（每 `500ms`），單次隨機子網域若遇 Cloudflare 慢佇列超過 `35 秒` 即自動重抽新網址避免乾等；[DashboardPage.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/pages/DashboardPage.tsx) 顯示預熱即時經過秒數，滿 10 秒提供「換新網址」手動重試按鈕。
  - 完成打包 `outputs/SOIL-Class-Portable-0.4.3.exe`（100,808,442 bytes），已推送至 `main`（`bcd39f8`）並發布 GitHub Release：`https://github.com/chunyifish/SOIL-Class/releases/tag/v0.4.3`。
  - 新增七大題型簡報專用極簡去背標章（`assets/badges/01-是非.png` ～ `07-簡答.png` 與 `preview-all-badges.png`，統一 SOIL 森林綠主色與程式介面用語）並更新至 `README.md`。
- **Windows PowerPoint 純向量 SVG 標章增益集（2026-12-09）**：
  - 以 `fontTools` 搭配 Windows 內建微軟正黑體粗體（`msjhbd.ttc`）產出 7 張純向量「柔和淺灰」SVG 標章（`assets/badges/svg/01-是非.svg` ～ `07-簡答.svg`，淡暖灰底 `#EBEBE6`＋深炭灰字／圖示 `#3A3F3C`＋細邊框 `#C6C6BE`，不搶簡報主角且兼顧深淺底簡報對比），所有文字均轉為向量 `<path>` 外框且為純 ASCII（每張約 1.3–2.2 KB），跨電腦播放零字型跑版，在 PowerPoint 中可無損縮放或右鍵「轉換為圖案」自由調整顏色。
  - 建立 `ppt-addin/` 完整工具鏈與編譯產物：自製 7 顆 `64×64` 柔和淺灰功能區按鈕圖示（`ppt-addin/icons/`）、`customUI14.xml`（於功能區最右側新增 **SOIL Class** 分頁）、`SoilBadges.bas`（內嵌 7 張純向量 SVG，點擊即於目前投影片中央依精準比例插入並選取）、自動打包流程（`generate_svgs.py`、`build_assets.py`、`build_ppam.ps1`、`inject_ribbon.py`）與一鍵安裝／移除腳本（`安裝 PowerPoint 增益集.bat`、`移除 PowerPoint 增益集.bat`）。
  - 已完成 `ppt-addin/SOIL-Class-Badges.ppam` 編譯、安裝至 `%APPDATA%\Microsoft\AddIns\` 並啟用自動載入。
- **完整真實截圖使用說明書（2026-12-09）**：
  - 實機擷取 Microsoft PowerPoint「SOIL Class」最右側功能區與 SVG 標章插入畫面（`01`）、SOIL Class 老師端完整操作流程（`02`–`11`：主視窗、AI 設定、QR 卡片與懸浮工具列、框選截圖、右下角 AI 審題小卡、底部手動選題膠囊列、單列收合工具列、單選長條圖與正解講評、簡答牆＋Gemini AI 歸納、計時器與抽籤）與學生手機端作答畫面（`12`–`15`：掃碼進場、單選作答、圖上點選、下課結束提示），共 15 張高解析度真實截圖存於 `docs/screenshots/`。
  - 同步產出 GitHub Markdown 版 `docs/USER-GUIDE.md` 與 1 MB 單檔離線 HTML 手冊 `docs/SOIL-Class-使用說明書.html`（內嵌全部截圖、側邊目錄與 `Ctrl+P` PDF 列印樣式，支援 `docs/build_html_guide.py` 重新建置）。
  - 另產出 6 張高解析度（2400×1350）產品特色推廣圖卡 `docs/promo-cards/promo-01-hero.png` ～ `promo-06-ppt-addin.png`（結合真實軟體截圖與 SOIL 品牌視覺，附瀏覽總覽頁 `docs/promo-cards/index.html` 與建置腳本 `build_promo_cards.py`），可直接用於社群推廣、簡報提案與教師工作坊介紹。
- **公開 GitHub 儲存庫與授權條款定案（2026-12-09）**：
  - 新增 `LICENSE` 並同步更新 `README.md` 與 `package.json`：載明作者為 **李俊儀**，開放**教學與非商業用途免費使用與分享**，**商業用途須事先洽談授權**。
  - 完成敏感資訊與截圖檢查後，將 `https://github.com/chunyifish/SOIL-Class` 由 Private 切換為 Public，方便教師下載 Releases 免安裝版與 PowerPoint 增益集。
- **v0.4.4 貼標章口頭提問自動直發＋文字雲限 3 次防重複（2026-12-10）**：
  - **已安裝 PowerPoint 增益集**：完成本機 PowerPoint 增益集（`SOIL-Class-Badges.ppam`）安裝與 `AutoLoad=1` 啟用。
  - **貼標章但無書面問句自動直發**：更新 [src/shared/types.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/src/shared/types.ts)、[electron/gemini.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/gemini.ts) 與 [src/components/overlay/AiQuestionModal.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/overlay/AiQuestionModal.tsx)，辨識畫面已貼獨立 SOIL Class 題型標章（或 `[標籤]`）但無書面提問句時，強制設定題幹為「**請依講者提問作答**」（不讓 AI 亂編假題，口頭是非／選擇亦不亂猜正解），並一律直接送出給學生作答（支援文字雲、簡答、點圖、手繪、是非，以及已印出選項之單選／多選；防誤判教材內文一般字詞）。
  - **文字雲每人每題上限 3 次＋防重複同詞**：更新 [electron/server.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/server.ts) 與 [src/pages/StudentPage.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/pages/StudentPage.tsx)，伺服器端依 `studentId` 強制限制文字雲每輪最多送出 3 個不同關鍵字，重複送出同詞（忽略大小寫與空白）會擋下提示且不扣次數；透過 `mySubmittedTexts` 讓重整網頁後額度與已送清單精準同步，手機端清楚顯示剩餘次數與上限鎖定狀態，按「再做一次」自動重置 3 次額度。
  - **老師端不重複人數統計修正**：更新 [src/components/overlay/FloatingDock.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/overlay/FloatingDock.tsx)、[src/components/overlay/ResultsPanel.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/overlay/ResultsPanel.tsx) 與 [electron/server.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/server.ts)，底部工具列與上輪對照皆改算不重複作答人數，結果視窗文字雲同步顯示「`已回答 N / M 人・共 K 詞`」。
  - **底部功能列貼齊螢幕下邊界**：調整 [src/components/overlay/FloatingDock.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/components/overlay/FloatingDock.tsx) 展開列改為 `bottom-0`＋精簡高度（`py-1`）、收合列改為 `bottom-0.5 right-2`，並將 [src/hooks/useDraggable.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/src/hooks/useDraggable.ts) 拖曳邊界留白降為 `0px`、於 [electron/main.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/main.ts) 建窗後強制 `setBounds(target.bounds)`，避免遮擋投影片底部參考文獻。
  - **公開通道防 429 雪球＋Pinggy 443 備援升級**：重構 [electron/tunnel.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/tunnel.ts) 遇 Cloudflare 429 立即進入 90 秒冷卻期停止狂打 API，並將已失效的 `localhost.run` 替換為走標準 443 埠、免註冊且實測 3–4 秒開通的 **Pinggy (`a.pinggy.io:443`)** 備援通道（附 `/api/health` 200 驗證與斷線自動切回主通道／重連）；同步更新 [src/pages/DashboardPage.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/pages/DashboardPage.tsx) 顯示實際連線狀態並將右上角標籤精簡為「**截圖即出題**」（移除「零備課版」字樣並同步校對 `README.md` 與 `docs/USER-GUIDE.md`）。
- **授權條款細化與 v0.4.4 真實截圖推薦圖卡升級（2026-12-11）**：
  - 下載最新版便攜檔 `SOIL-Class-Portable-0.4.4.exe` 至本機工作目錄。
  - 更新 `LICENSE`（中英文同步）與 `README.md` 釐清授權灰色地帶：明確允許各級學校課堂、個別教師／獨立講師受邀演講研習（含領取一般鐘點費）與開箱教學影片（含平台一般廣告分潤）；明文限制商業販售、去署名換殼貼牌、商業軟硬體整合、補習班／培訓機構／企業常態商業導入與外包收費交付（提交 `e9370e1`）。
  - 重新編譯 v0.4.4 前端並擷取最新真實軟體截圖（更新貼底工具列、新增 `16-overlay-results-wordcloud.png` 與 `17-student-wordcloud.png`），將 6 張 2400×1350 高解析度推廣圖卡（`docs/promo-cards/promo-01-hero.png` ～ `promo-06-ppt-addin.png`）與單檔離線手冊 `docs/SOIL-Class-使用說明書.html` 全面升級至 v0.4.4 並推送至 GitHub（提交 `85b714a`）。

- **SOIL Class 官方品牌 Logo 定案、授課簡報標章替換與 GitHub 說明清理（2026-12-11）**：
  - **兩份授課簡報批次換標（原檔未動、同目錄另存 `_SOILClass.pptx`）**：
    - `C:\Users\User\Desktop\李老師重要文件\07教學訊息設計精簡版\SOIL教學心法系統簡介___20260529_可視化與可識化_初階_SOILClass.pptx`：替換第 10 頁（文字雲）、第 104 頁（簡答）ClassPoint 按鈕為 SOIL Class 純向量 SVG 標章，並同步更新第 31 頁「投影片縮放」中快取的第 10 頁縮圖。
    - `C:\Users\User\Desktop\李老師重要文件\02AMA教學簡報實作工作坊\教學簡報新思維\教學簡報新思維_20260310_SOILClass.pptx`：替換第 9（文字雲）、15／28／64（手繪）、57（單選）、134（原填空改簡答）、140（簡答）頁共 7 處 ClassPoint 按鈕，並同步更新第 64 頁引用第 28、57 頁之「投影片縮放」預覽縮圖；第 137 頁「如虎添翼」上的 ClassPoint Logo 依使用者指定留待自行替換。
  - **官方品牌 Logo 定案（方案 F3）**：深森林綠 `#0E6135` × 嫩芽綠 `#7CB33B` 雙色太極互抱、中央留白自然劃出 `S` 並長出嫩芽；以純向量貝茲曲線重製（對原定案稿遮罩 IoU 96.33%），產出完整品牌套件置於 `assets/logo/`（純圖示版、暖象牙白圓角方塊 App 圖示版、直式／橫式 `SOIL Class` 字標版之純向量 `.svg`、透明去背高解析 `.png`、7 尺寸 Windows `.ico` 與總覽預覽圖 `preview-brand-kit.png`；文字均已轉為向量外框、雙眼與葉脈採真鏤空透明去背）。
  - **更新專案程式圖示與 GitHub 對外說明**：同步更新 `assets/icon.png`（`256×256`）與 `assets/icon.ico`（`16/24/32/48/64/128/256 px`），更新 `README.md` 展示新 Logo 與品牌套件，透過 `gh repo edit` 移除 GitHub 儲存庫 About 簡介中的「零備課」，並同步更新 `assets/cards/card-1-quickstart.png`、`docs/build_html_guide.py` 與重建 `docs/SOIL-Class-使用說明書.html`，已推送至 GitHub `main`（提交 `6c7aa49`）。
- **翻新系統技術架構圖卡與重包新版圖示便攜 `.exe`（2026-12-12）**：
  - 重新繪製並輸出 `assets/cards/card-3-architecture.png`（`1800×1128`）：左上角換上新版 F3 橫式純向量品牌 Logo（`assets/logo/soil-class-logo-horizontal.svg`），將「免租伺服器・雙重公開連線層」的舊版 `localhost.run` 正式更新為 **`Pinggy 443`（內建 `ssh2` 備援・443 埠免註冊）**，並同步反映 `v0.4.4` 現行功能細節（啟動預熱、權威 DNS、429 冷卻切換、`/api/media` 媒體長快取、貼標章口頭直發、文字雲限 3 詞、貼底工具列）。
  - 執行 `npm.cmd run typecheck`、`npm.cmd run build` 與 `electron-builder --win portable` 重新打包 `outputs/SOIL-Class-Portable-0.4.4.exe`（`100,880,369 bytes`），將新版 `assets/icon.ico` 與 `assets/icon.png` 封裝生效，並提交推送至 `origin/main`（`09462db`）及覆蓋更新 GitHub Release `v0.4.4` 附加檔。
- **v0.4.5 修復 Windows 11 透明懸浮視窗頂部淡藍灰色幽靈標題列（2026-12-12）**：
  - 查核實機截圖與 Win32 視窗樣式後確認根因：原安裝之 `electron@35.7.5` 包含上游回歸問題（[electron#46882](https://github.com/electron/electron/issues/46882)，由 PR `#46657` 引入、於 PR `#47386` 修正但未回移至 `35-x-y`），使透明無框視窗在失焦（點選 PowerPoint 換頁）時被 Windows 繪出原生 `InactiveCaption` 漸層橫條（`#BFCDDB` → `#D7E4F2`）；同時原 `overlayWin` 未關閉 `WS_MINIMIZEBOX`／`WS_MAXIMIZEBOX` 與 `thickFrame`。
  - 於 [electron/main.ts](file:///c:/Codex_Projects/20261206%20SOILPoint/electron/main.ts) 的 `createOverlayWindow` 補齊 `thickFrame: false`、`roundedCorners: false`、`backgroundColor: '#00000000'`、`minimizable: false`、`maximizable: false`，將 Electron 升級至 `36.9.5`，版號升至 `v0.4.5` 並同步更新 `assets/cards/card-3-architecture.png`（`Electron 36 + Node.js`）與 `README.md`。
  - 通過 Win32 樣式實測（`style: 0x14000000`，無 `WS_CAPTION`/`WS_THICKFRAME`/`WS_MINIMIZEBOX`/`WS_MAXIMIZEBOX`）、使用者實機 PowerPoint 全螢幕放映測試、`npm.cmd run typecheck`、`npm.cmd run build` 與 `electron-builder --win portable` 打包 `outputs/SOIL-Class-Portable-0.4.5.exe`（`101,440,877 bytes`），已推送至 `origin/main`（`afdcec8`）並發布 GitHub Release：`https://github.com/chunyifish/SOIL-Class/releases/tag/v0.4.5`（Latest，SHA-256：`3bd64dc34a6e11c27b1c71e4c7eed57a58e9e3db3a83d342e6a64f6f564b5e05`）。

## 檢查與驗證紀錄

- **已自動與實機驗證**：
  - `npm.cmd run typecheck` 與 `npm.cmd run build`（`v0.4.4` 通過，無型別或編譯錯誤）。
  - **文字雲限次與防重複端對端測試通過（`v0.4.4`）**：驗證單生最多送出 3 詞、重複同詞（含大小寫／空白）擋下不扣次數、重整網頁重連仍維持 `mySubmittedTexts` 與 3 次上限、老師端不重複人數統計與「再做一次」額度重置。
  - **公開通道 429 冷卻切換 Pinggy 443 實網端對端測試通過（`v0.4.4`）**：驗證 429 冷卻期間自動跳過 Cloudflare、於 **3.0 秒**取得 Pinggy HTTPS 網址且 `/api/health` 回傳 `200 OK`。
  - **下課保留熱通道二次秒開測試通過**：驗證第 1 節課結束時送出 `session:ended` 並中斷學生連線、保留已就緒通道與底層 HTTP 伺服器、下課期間拒絕加入請求、第 2 節課於 **0 ms** 沿用熱通道並換發新課堂代碼、關閉整個程式時完整停止通道。
  - **120 人本機併發模擬壓測通過**（`v0.4.2` 驗證：單筆 `session:state` 430 bytes、120 人交卷 0 次多餘全班廣播）。
  - `electron-builder --win portable` 成功產出 `outputs/SOIL-Class-Portable-0.4.4.exe`（100,807,961 bytes）。
  - **使用者實機測試通過（2026-12-10）**：實際執行 `SOIL-Class-Portable-0.4.4.exe` 回饋測試非常 OK（含 PowerPoint 增益集安裝、貼標章直發、文字雲限次、底部功能列貼底與 Pinggy 備援公開通道）。
  - **Windows PowerPoint 增益集實機端對端驗證通過**：透過實際安裝後的 `SOIL-Class-Badges.ppam` 在 Microsoft PowerPoint（Office 16）依序執行 7 大題型插入測試，確認 7 張純向量 SVG 皆精準置中（`CenterErr=(0,0)`）、比例正確（2 字題型 `104.9×45.9 pt`、文字雲 `127.9×45.9 pt` 且鎖定長寬比），並已匯出投影片截圖目視確認外框清晰無變形。
  - **本輪簡報換標與品牌套件視覺驗證通過（2026-12-11）**：兩份另存簡報均經 PowerPoint COM 實際開啟驗證無損並匯出全部受影響投影片（含投影片縮放頁）目視確認無裁切重疊且無 ClassPoint `ACTIVITYMODEL` 殘留；`assets/logo/preview-brand-kit.png`、`assets/icon.png` 與 `assets/cards/card-1-quickstart.png` 皆已逐張目視檢查確認清晰無殘影；`gh repo view` 已確認 GitHub 簡介更新生效。
  - **本輪 v0.4.5 驗證通過（2026-12-12）**：目視檢查新版 `assets/cards/card-3-architecture.png` 確認排版清晰且與現行架構（Electron 36 + Pinggy 443）一致；通過 `npm.cmd run typecheck`、`npm.cmd run build` 與 `electron-builder --win portable` 打包 `outputs/SOIL-Class-Portable-0.4.5.exe`；實際驗證 `electron@36.9.5` 下懸浮視窗 Win32 樣式（`0x14000000`）已清除標題列與最小化／最大化框旗標，並經使用者實機確認頂部淡藍灰橫條修復完成。
- **仍需持續觀察／人工確認**：
  - 實際課堂長時間授課下，Pinggy 備援通道單次 60 分鐘連線到期後的自動重連／切回 Cloudflare 主通道銜接體驗。
  - 使用者將自行於《教學簡報新思維_20260310_SOILClass.pptx》第 137 頁替換 ClassPoint Logo。

## 重要決策

- **品牌與產品命名及 Logo 定案**：正式定名為 **SOIL Class**（母品牌為 `SOIL`）；對外說明與圖卡全面統一為「**截圖即出題**」，不使用「零備課」字樣以貼合教師於備課時設計題目與標章的實際流程；官方 Logo 定案為**方案 F3（雙色太極嫩芽純向量版）**。
- **簡報批次處理原則**：修改使用者既有的 PowerPoint 簡報時，**一律保留原檔不動，於同資料夾另存 `_SOILClass.pptx` 新檔**。
- **目標平台**：講師端以 **Windows 免安裝便攜版 `.exe` 為主**；學員端採純 Web（跨手機／平板瀏覽器）。
- **核心使用流程（「投影片即題庫」智慧分流）**：截圖後優先由 Gemini 自動辨識講者預先安排的單一完整原題與題型；若畫面貼有 SOIL Class 題型標章但無書面問句，則直接以「**請依講者提問作答**」自動送出（不硬編假題）；無標章且資訊不足、純圖表／教材、多題或題型不明時**強制退回底部選題膠囊列交由老師人工判讀**（絕不硬猜、絕不自動送出），並保留已擷取提問原句與推薦題型高亮。
- **文字雲互動規則**：每人每題最多送出 **3 個不同關鍵字**，重複送出同詞自動擋下並提示（不扣次數），重整網頁同步保留已送紀錄與剩餘額度。
- **公開通道防限流與雙通道備援**：Cloudflare Quick Tunnel 為主通道（無時間上限）；遭遇 `429` 限流立即進入 90 秒冷卻不再狂打 API，並秒切走標準 443 埠的 **Pinggy** 備援通道（取代已失效的 `localhost.run`）。
- **速度與準度雙軌分工**：原題自動判讀預設採 `gemini-3.5-flash-lite`（`thinking_level: minimal`）＋送 AI 專用 `960px` 縮圖與 `resolution: medium` 求極速；看圖新出題與簡答歸納維持主模型（`thinking_level: low`）；學生端仍保留清晰原截圖。
- **介面與臺灣用語標準**：全面統一為臺灣繁體中文常用詞，7 大題型文字精簡統一為 **`是非／單選／多選／點圖／手繪／文字雲／簡答`**；QR 卡片預設右上角、計時器左下角、審題小卡右下角、功能列貼齊螢幕下邊界。
- **雙版本連線架構與承載界線（2026-12-13 定案）**：
  - **小班本機版（`v0.4.7`）**：免資料庫、免帳號，內建 `自動 / Cloudflare / Pinggy` 三段公開通道切換與底圖瘦身（`960px / JPEG 70`）＋手機 `0～1.8 秒` 錯峰載圖重試。Cloudflare 主通道實測可穩跑 100 人含手繪（0 失敗、`p95 26ms`）；Pinggy 免費備援因單條 SSH 隧道同時轉發連線硬上限（~65–95 條），明確定調為 40 人內小班救火備援，不再嘗試其他有插頁或封鎖風險的免費隧道。
  - **大班雲端版（`v0.6.2` 預發行）**：採教師自有免費 Supabase 專案一鍵部署與單一課堂 QR 同步全七種題型，不受免費公網隧道限流影響（實測 100 人 `burst` 與 300 人 `natural` 手繪皆 0 失敗），保留為純粹極簡大班互動版。
  - **雲端加分版（`v0.7.1` 最新正式版，2026-12-16 定案）**：專注 Supabase 雲端模式並向下相容 `v0.6.x`／`v0.7.0`；整合雙引擎語音（**方案 B＋做法 1**：平時中文課按 `Alt+N` 低成本分段靜默逐字稿、有外賓按 `Alt+C` 開啟純淨單列 5 語翻譯字幕，共用同一條本機教學歷程時間軸並於下課匯出 `.md`／HTML／Excel 第 7 分頁）、開課自動短網址（**方案 1A**：`is.gd` 主／`tinyurl.com` 備援，QR 預設走最穩 GitHub 原址，放大窗可一鍵切短址大格）、極簡純圖示 Dock（**方案 C**，附 2–4 字即時短提示）、原「彈幕牆／計分」統一更名「**課堂看板（`Alt+L`）**」、字幕維持嚴格單列貼底不自動避讓 Windows 工作列（方便全螢幕簡報最省空間），且三大版本與 `gh-pages` 公開學生頁全面統一換上新版 F3 向量 Logo。
- **技術棧**：Electron 36 + React 19 + Vite 6 + TypeScript 5.7 + Tailwind CSS v4 + Express + Socket.IO + ExcelJS + `@google/genai` v3.7 Interactions API（`v1beta` / `store: false`）+ Gemini 4 Live Translate WebSocket + 本機 JSON 設定 + Cloudflare Quick Tunnel（內建 `cloudflared`＋權威 DNS 探測＋90 秒 429 冷卻＋`ssh2` Pinggy 443 備援＋區域網路備援）＋大班／加分版 Supabase（Postgres / Storage / Edge Functions）＋GitHub Pages（`gh-pages`）。
- **GitHub 交付策略**：原始碼、使用說明書、PowerPoint 增益集與教學圖卡公開託管於 `chunyifish/SOIL-Class`（Public，教學／非商業免費使用，商業用途須洽作者李俊儀授權），大型 `.exe` 便攜檔排除於 Git 歷史外並改由 GitHub Releases 提供下載。

## 未完成工作、已知問題與待確認事項

- **高優先未完成（實機與教室驗證）**：
  1. 在第二台 Windows 電腦以 `SOIL-Class-Plus-Portable-0.7.1.exe` 驗證跨機免重部署開課（直接填入既有 Supabase Project URL 與原教師授權碼），並實測簡答／文字雲 Gemini 背景品質加分於 `.xlsx` 明細呈現與課堂長時逐字稿表現。
  2. 實機開啟新版 `outputs/SOIL-Class-Portable-0.4.7.exe` 點選驗證主畫面與 QR 卡片之「自動 / Cloudflare / Pinggy」手動切換與新版 F3 標誌顯示。
  3. 整堂 60 分鐘長時連線、真實教室 4G/5G 多機網路負載，以及另一位教師獨立 Supabase 專案的資料隔離實測。
- **低優先選做**：
  1. 依 `v0.7.1` 新介面與雙引擎逐字稿／字幕功能，視需要更新 `docs/plus-cards/`、`docs/SOIL-Class-三大版本亮點介紹.html` 與操作截圖。
  2. 評估手機講師遙控頁，或依正式授課回饋調整逐字稿切段長度與詞表提示。
- **已知問題與注意事項**：
  - 目前無阻斷性程式錯誤。
  - 教師授權碼採用 Windows `safeStorage` 綁定本機加密保存，換電腦使用時需在目標電腦重新貼上原 64 碼教師授權碼（共用教室電腦請勿勾選記住設定）。
  - 桌面 `C:\Users\User\Desktop\AI Tools\SOIL Class` 目前同時留有舊版 `SOIL-Class-Plus-Portable-0.7.0.exe` 與剛複製的三個最新 `.exe`（可視需要手動刪除舊版 `0.7.0`）。
  - 本機 `outputs/` 目錄留有 `0.1.0`～`0.7.0` 舊版 `.exe` 與壓測紀錄（已排除於 `.gitignore` 外），可依硬碟空間手動清理。
  - `docs/promo-cards/build_promo_cards.py` 為 `v0.4.4` 舊版腳本，請勿執行以免覆寫 `docs/promo-cards/small-046.html` 產出的新版小班圖卡。
- **待確認**：
  1. [大班版行銷短片試看版 v01.mp4](outputs/SOIL-Class-大班版_全班一起答_v01.mp4) 聽審後是否微調或正式發布。
  2. 是否要補拍 `v0.7.1` 極簡純圖示 Dock、單列字幕、自動短網址與課堂逐字稿的新截圖並重製加分版亮點圖卡。

## 下次開工建議

1. **第二台 Windows 電腦跨機驗收 `v0.7.1`＋簡答 AI 背景評分實測**：帶 `SOIL-Class-Plus-Portable-0.7.1.exe` 到另一台電腦，填入既有 Supabase Project URL 與 64 碼教師授權碼（免重部署）開課，開啟背景逐字稿（`Alt+N`）並實測 1 題簡答題與文字雲，下課後檢查自動產出的 `.xlsx`（含 AI 品質參考加分與第 7 分頁逐字稿）、`.html` 與 `.md` 並確認雲端自動清空（驗收標準：跨機免部署秒連、品質分與逐字稿完整入帳、雲端歸零）。
2. **`v0.4.7` 換標與通道切換實機點測**：開啟最新 `SOIL-Class-Portable-0.4.7.exe` 確認新版 F3 標誌顯示正常，並點測主畫面與 QR 卡片之 `自動 / Cloudflare / Pinggy` 三段切換。
3. **長時教室實測與視需要補齊 `v0.7.1` 推廣圖卡**：安排真實教室多機網路與跨教師獨立 Supabase 專案隔離驗證，並決定是否同步更新亮點圖卡與離線介紹網頁。
