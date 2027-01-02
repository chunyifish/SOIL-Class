# TODO

## 雲端加分版 v0.7.8（修復既有 v0.7.x 一鍵部署略過 SQL 更新）

- [x] 修復 [deploy.ts](electron/deploy.ts) 對既有 `v0.7.x` 專案（`schemaMode === 'ready'`）按「一鍵部署」時略過執行 `plusUpgrade` SQL 的 Bug，並於內建連線驗證實測 `launch` + `set_correct`。
- [x] 修復 [cloudClass.ts](electron/cloudClass.ts) `postEdge` 錯誤物件補帶 HTTP `status`，確保未升級後端顯示明確升級提示。
- [x] 升版至 `v0.7.8`、打包免安裝執行檔與教師包、推送 GitHub Release 並更新桌面版。

## 雲端加分版 v0.7.7（先送題、結果面板設定正解）

- [x] 移除 Gemini 出題／自動判讀前預填正解，派題流程不卡正解設定。
- [x] 結果面板新增「設定正解」按鈕（設完切為「顯示正解／隱藏正解」，不設「改正解」），支援是非／單選／多選並即時同步重算 Supabase 答對 `+5` 分與下課匯出正確率。
- [x] 升版至 `v0.7.7`，通過型別檢查、建置與自動化測試，打包免安裝執行檔與教師包 ZIP，推送 GitHub Release 並複製至桌面。

## 雲端加分版 v0.7.6（精簡 Gemini 模型選單）

- [x] 移除 `Gemini 4 Hydrogen` 選項，精簡為 `Gemini Helium（預設）` 與 `Gemini 3.5 Flash-Lite` 二選一，舊設定自動遷移至 Helium。
- [x] 升版至 `v0.7.6`，通過型別檢查、建置與 5 項自動化測試，打包 Windows 免安裝執行檔與教師包 ZIP。
- [x] 提交推送至 GitHub 並發布 `v0.7.6` Release。

## Gemini Helium 預設模型

- [x] 核對 GitHub 主分支 README 與發行附件網址，確認桌面 `AI Tools\SOIL Class` 內的 v0.7.5 EXE 與正式版 SHA-256 相同。

- [x] 依 v0.7.4 教師包結構製作 v0.7.5 ZIP，更新 README 及部署說明並核對內嵌 EXE。
- [x] 正式發布 GitHub v0.7.5，核對 Latest、發行標籤與兩個公開附件的完整下載、SHA-256 及教師包內容。

- [x] 新安裝預設 Helium（low），保留既有 Hydrogen 與 Flash-Lite 選擇，驗證設定讀寫及 SDK 請求。
- [x] Windows Electron 實測三款模型的選取、儲存與重開，打包 v0.7.5 並以免安裝 EXE 重測通過。
- [ ] 選做：以中文圖表和匿名簡答比較 Helium 與 Hydrogen 的正確性、少數意見涵蓋率、延遲和用量。

- [x] v0.7.4 升版、重打包免安裝執行檔與教師包 ZIP，推送 `main` 與標籤 `v0.7.4`（`998e308`）。
- [x] 公開發布 GitHub Release `v0.7.4`（Latest），核對 README 下載連結 `HTTP 200` 與兩個附件 SHA-256。
- [x] v0.7.3 打包，推送 main 並核對 GitHub Release 草稿的兩個附件。
- [x] 公開發布 v0.7.3，更新 README 並核對 Latest、標籤、公開下載與附件雜湊。

## 4f78efc 追問與加分

- [x] Windows Electron 搭配模擬服務驗證選項、文字雲、追問與加分請求，已重現部分失敗誤報。
- [x] 修正批次轉逐筆後部分失敗仍顯示全員成功，隔離 Electron 覆測成功、部分失敗、超過 40 人等七項情境。
- [x] 修復首次同步前展開結果面板自動收起（[OverlayPage.tsx](src/pages/OverlayPage.tsx#L216-L250) `getSession()` 補齊同步 `lastQuestionIdRef` 與 `receivedPush`/`disposed` 防護），已通過 `typecheck`、`build` 與隔離 Electron 實測（`reads === 0` 展開後經多輪不收起、新題目正常收起）。
- [ ] 以實體手機與測試雲端核對追問加分結果。

## 雲端加分版 v0.7.2 課堂中斷保護

- [x] 上課中攔截主視窗與浮動工具列關閉，預設繼續上課。記錄退出與記憶體，避免重複開啟。
- [x] 加密保存最近一堂加入資料，重啟時可接續原課堂及已落盤逐字稿。驗證接續、離線重試、到期與正常下課。
- [x] 30 人模擬回應、四小時加速輪詢與中斷重試。
- [x] 發布 GitHub v0.7.2，核對 main、標籤、最新版本和兩個附件雜湊。
- [x] 核對實時四小時背景測試最終結果及記憶體趨勢（`soak PASS`，240 筆取樣、8,198 次讀取、收尾 `660 MB`），見 PROGRESS.md。
- [ ] 實際教師機與手機確認重新開啟後可沿用原連結交卷與匯出。

## 雲端同步警告排查

- [x] 排查左上角「雲端同步中斷，正在重試。」紅框觸發機制（單次 `read` 失敗即告警、錯誤未記 Log）。
- [x] 於教師端加入 `read` 連續失敗 3 次門檻、`soil-class.log` 脫敏錯誤紀錄與安全 JSON 解析，並通過 `typecheck`、`build`、`plus-polling` 與 `plus-verify`（免重部署 Supabase）。

## 三版本 3D 廣告

- [x] 柔和琴音繁中字幕版另製 1080p 和 720p 兩種低於 25 MB 的 FB 分享檔，比對畫質並驗證 QR。

- [x] 第二版三張概念圖已保存並驗證 PNG 可讀。
- [x] 第二版美術方向已確認，完成 Blender Cycles 5 秒萌芽試鏡與算圖速度測試。
- [x] 第一幕方向已確認，製作根系匯聚成品牌標誌的第二幕及兩幕連播試看版。
- [x] 第二幕獲認可，已製作第三幕 Alt + A 截圖出題及前三幕 17 秒連播試看版。
- [x] 第三幕獲認可，已製作第四幕學生掃碼、作答與手機陣列，輸出 25 秒連播版。
- [x] 完成第五幕即時統計長條圖、12 詞浮動文字雲與「每一個回答，都值得被看見。」收束，輸出 33 秒連播與 8 秒單幕試看版並通過 990 格與接點 QA。
- [x] 完成第六幕「跨越語言」（33–40 秒，第 991～1200 格）：流動金色聲波轉化為繁中、英文、日文、越南文、泰文五語依序浮現，收束至「讓理解，跨越語言。」，輸出 40 秒連播與 7 秒單幕試看版並通過 1,200 格與接點 QA。
- [x] 完成第七幕「留下學習歷程」（40–47 秒，第 1201～1410 格）：所有光流重新匯聚形成三份漂浮翡翠金框玻璃文件（課堂逐字稿、課堂精華回顧、互動與成績明細），收束至「下課了，學習依然延續。」，輸出 47 秒連播與 7 秒單幕試看版並通過 1,410 格與接點 QA。
- [x] 接續第七幕製作第八幕，修正標誌重疊與卡片反光，完成配樂與第 1411～1556 格輸出。
- [x] 使用 `finale/SOIL-Finale-v02-test02.blend` 續算第 1557～1650 格，共 94 格。
- [x] 合成第八幕 8 秒及全片 55 秒 MP4，驗證影格、音畫、卡片可讀性和成片 QR，交付試看。
- [x] GitHub 大班雲端版 v0.6.2 已改為正式版，核對三版本下載連結。
- [x] 加入臺灣中文旁白，片尾延長 5 秒，完成 60 秒版與 QR 解碼檢查。
- [x] 重配柔和琴音並另製純旁白版，兩版均燒錄繁中字幕，另附 SRT。
- [ ] 下次先試看 1080p 分享檔，確認字幕、旁白及手機實掃片尾能開啟下載頁，再決定是否採用。純旁白 v03 可供比較。

- [x] 製作 36 秒繁中配樂版並驗證片尾下載 QR Code。
- [ ] 試看與聽審 `outputs/SOIL-Class-3D_v01.mp4`，確認節奏、文案及是否採用。

## v0.7.1 雲端加分版（雙引擎逐字稿／單列翻譯字幕、自動短網址、極簡 Dock 與三版全面換標 F3 Logo）

- [x] 實作「雙引擎課堂語音記錄」（`electron/transcriptRecorder.ts`、`electron/liveCaption.ts`）：平時中文課可按 `Alt+N` 開啟低成本背景靜默逐字稿（不顯示字幕、VAD 靜音略過、分段送 `gemini-3.5-flash-lite` 附課堂詞表與重試）；有外國學生按 `Alt+C` 開啟螢幕最底中央純淨單列 5 語翻譯字幕（自動收合工具列避讓＋滾動裁切舊句），兩模式無縫切換並共用同一條教學歷程時間軸。
- [x] 升級下課封存（`electron/reportExporter.ts`）：有錄音時於課堂資料夾同步輸出 `課堂逐字稿.md`（穿插老師口述與出題節點）、離線 `課堂精華回顧.html` 教學歷程區塊與 Excel 第 7 分頁「課堂逐字稿」（無錄音維持原 6 分頁不變）。
- [x] 實作開課自動免註冊短網址（方案 1A，`electron/shortUrl.ts`：`is.gd` 主／`tinyurl.com` 備援）與極簡單底塊 QR 卡片（預設最穩原址 QR，放大視窗可一鍵切短址大格）。
- [x] 根治大班／加分版每 1.75 秒背景輪詢誤將工具列重置為滑鼠穿透的隱藏 Bug（`OverlayPage.tsx`），並將展開工具列瘦身為 macOS Dock 風格純圖示極簡膠囊（2–4 字即時短提示），原「彈幕牆／計分」統一更名為「課堂看板（`Alt+L`）」。
- [x] 將軟體介面（`BrandLogo.tsx`、`StudentPage.tsx`、`index.html`、`cloud-student.html`）全面換上新版 F3 雙色太極嫩芽純向量 SVG Logo，並同步重包三大版本（`v0.7.1` 加分版與教師包、`v0.6.2` 大班版與教師包、`v0.4.7` 小班版）與更新 `gh-pages` 公開學生頁。
- [x] 通過 `typecheck`、`build` 與全套 4 項自動化測試（`transcript-recorder.test.cjs`、`live-caption.test.cjs`、`short-url.test.cjs`、`plus-verify.cjs`）及實機試用驗證。
- [x] 重拍全數 `v0.7.1` 實機介面截圖（`docs/screenshots/plus/`，含新版 F3 Logo、macOS 極簡 Dock、`Alt+C` 5 語翻譯字幕、語音設定卡與自動短網址 QR）並升級雲端加分版五頁亮點套組至 `SOIL-Class-Plus-071.pdf` / `SOIL-Class-Plus-071.zip`，同步更新 `README.md`。
- [x] 推送 `origin/main`（`ddd28dd`）、`origin/gh-pages`（`6f1768c`），發布 GitHub Release `v0.7.1`（Latest）並更新 `v0.6.2`、`v0.4.7` 發行檔，另複製三版最新 `.exe` 至桌面 `C:\Users\User\Desktop\AI Tools\SOIL Class`。
- [ ] 於第二台 Windows 電腦實測 `v0.7.1` 免重部署跨機開課，並驗證簡答／文字雲 Gemini 背景品質加分於 Excel 明細之呈現。

## v0.7.0 雲端加分版（Plus・Supabase 雲端互動紀錄、計分與彈幕）

- [x] 啟用 GitHub Pages（`gh-pages` 分支），部署 `v0.6.2` 學生頁至 `/` 與 `/v6/`，並將加分版學生頁部署至 `/plus/`（不再使用舊 `chatgpt.site`）。
- [x] 建置加分版向下相容 SQL 升級腳本（`supabase/migrations/20261215000100_soil_plus.sql`）、Edge Function（`danmaku` / `export` / `purge` / `list_classes`）與一鍵升級流程（`electron/deploy.ts`、`docs/class-setup.cjs`）。
- [x] 實作統一計分與獎章系統（`src/shared/scoring.ts` ＋ SQL `soil_compute_standings`）、老師懸浮加分榜（`LeaderboardPanel.tsx`）、抽籤順手加分與學生端即時分數／名次／獎章列。
- [x] 實作學生端離開畫面偵測（`focused` 心跳，不加減分，即時反映於老師端線上人數與在線檢視面板）。
- [x] 實作全螢幕零遮擋 8 軌道防追撞彈幕（`DanmakuLayer.tsx`）、4 秒發送冷卻、匿名切換與單人靜音。
- [x] 實作下課雙格式匯出（`electron/reportExporter.ts`：`互動與成績明細.xlsx` ＋ 內嵌截圖與手繪之單檔離線 `課堂精華回顧.html`）、寫檔確認後自動清除雲端暫存與主畫面未清理場次防呆補下載清單。
- [x] 通過 TypeScript 型別檢查、建置與自動化回歸測試（`tests/plus-verify.cjs`：`PLUS_VERIFY_PASS`）及 PGlite 全新／v0.6 升級 SQL 驗證。
- [x] 在真實 Supabase 專案完成「一鍵升級」部署，並以 20 位虛擬學生＋實機完成入班、離開畫面人數變化、兩輪彈幕、點圖、手繪、搶先加分與下課退場全閉環驗證（0 失敗）。
- [x] 實作全自動背景 Gemini 回答品質參考給分（簡答／文字雲收題或換題自動盲評 `+0/+1/+3`，免老師處理）並重新打包 `SOIL-Class-Plus-Portable-0.7.0.exe`。
- [x] 製作「三大版本亮點介紹（真實軟體截圖）」：`docs/EDITIONS-HIGHLIGHTS.md`、單檔離線 `docs/SOIL-Class-三大版本亮點介紹.html`、8 張全新 `v0.7.0` 實機截圖（`docs/screenshots/plus/`）與 6 張新版 F3 Logo 16:9 亮點圖卡（`docs/editions-cards/`），明確宣示三版定案並附上 AI Agent 自主改裝指引。
- [x] 製作「雲端加分版 `v0.7.0` 獨立亮點套組」（對齊小班本機版與大班雲端版格式）：5 張實機截圖亮點圖卡（`docs/plus-cards/`）、五頁介紹 PDF（`docs/plus-cards/SOIL-Class-Plus-070.pdf`）、ZIP 打包檔（`docs/plus-cards/SOIL-Class-Plus-070.zip`）與獨立系統架構圖（`assets/cards/card-3-plus-architecture.png`），並已同步串接至 `README.md`。
- [x] 打包並發布「雲端加分版 `v0.7.0` 首次安裝教師包」（`SOIL-Class-Plus-Teacher-Kit-0.7.0.zip`，含免安裝 `.exe`、專屬一鍵部署說明、離線 Supabase 7 步驟設定圖解與 `LICENSE`）至 GitHub Release `v0.7.0`，並同步更新 `README.md` 下載列。
- [ ] 實機以實體簡答／文字雲驗證 Gemini 背景品質加分於 Excel 明細之呈現，並持續觀察正式授課體驗。

## v0.6.2 大班修復與 v0.4.7 小班強化

- [x] 製作大班版「全班一起答」行銷短片試看版，核對彩排數據與片尾 QR。

- [x] 製作大班版 Supabase 首次設定教師圖解，含實際截圖、權限核對、部署與手機試教步驟。

- [x] 同步本機 Git 與遠端 `origin/main` 並整併 `PROGRESS.md` 新舊段落。
- [x] 修復大班版 `v0.6.2` 與小班版 `v0.4.7` 截圖自動判讀因父層重繪重複觸發 Gemini 的 Bug。
- [x] 強化雲端學生端 `CloudStudent` 抗爆量原地重試與鎖屏喚醒即時同步（通過單元模擬驗證）。
- [x] 建立大／小班混合彩排腳本（`tests/class-rehearsal.mjs`、`tests/local-rehearsal.mjs`）與 10 分鐘單人驗收清單（`docs/class-v6-self-check.md`）。
- [x] 小班版 `v0.4.7` 新增底圖瘦身（`960px / JPEG 70`）、手機載圖 `0～1.8 秒` 錯峰與 2 次自動重試，以及主畫面／QR 卡片「自動 / Cloudflare / Pinggy」公開通道手動切換。
- [x] 完成五場真實教師端混合彩排實測：大班 100 人 `burst` 0 失敗、大班 300 人手繪 0 失敗（`p95 549ms`）、小班 Cloudflare 主通道 100 人含手繪 0 失敗（`p95 26ms`），並界定 Pinggy 備援建議上限為 40 人內。
- [x] 推送至 GitHub `origin/main`（`6955100`）並發布 `v0.4.7` 與 `v0.6.2` GitHub Releases、同步更新 `README.md` 下載連結。
- [x] 將新版雲端學生頁（`dist/cloud-student.html` 及資源）同步部署至公開託管網站（已改部署至 GitHub Pages `https://chunyifish.github.io/SOIL-Class/v6/`）。
- [ ] 實機開啟 `SOIL-Class-Portable-0.4.7.exe` 點選驗證主畫面與 QR 卡片之「自動 / Cloudflare / Pinggy」通道手動切換。

## v0.6.1 一鍵部署

- [x] 更新小班版七張亮點圖卡，整合架構與選版比較圖，發布 GitHub 首頁、PDF 與 ZIP。
- [x] 依大班版圖卡樣式重繪小班版 v0.4.6 架構圖，匯出 PNG 和 PDF。
- [x] 發布小班版架構圖到 GitHub 並核對首頁與下載檔。

- [x] 製作大班版三張亮點圖卡與獨立雲端架構圖，在 README 區分兩版。
- [x] 發布圖卡至 GitHub 首頁，並在 v0.6.1 提供 PDF 與 ZIP。

- [x] 準備 GitHub 預發行的教師包、免安裝執行檔及下載說明。

- [x] 主畫面選專案，使用短效權杖自動安裝、升級、驗證與續做。
- [x] 以本機 PostgreSQL 驗證實際安裝語句，雲端測試專案核對結構與師生連線。
- [x] 使用真實短效權杖在專用空白專案完成資料庫安裝、函式部署、內建師生連線測試及實體手機 QR 加入（1 人）。
- [ ] 另測實際派題、手繪交卷、長時間連線、200 人以上負載及手機所用網路路徑。

## v0.6.0 雲端大班版

- [x] 保留 v0.4.6 本機版，另建置 v0.6.0。
- [x] 移除舊手繪版本機安裝檔與 GitHub 下載附件，精簡設定助手及新專案 SQL。
- [x] 同堂單一 QR、七種作答、名單、收題、重開、公布、再答、統計和下課接入 Supabase。
- [x] 新建與升級設定助手、公開學生頁、200／250／300 人分批驗證、200 人持續查詢。
- [x] 在參測教師的新 Supabase 專案完成部署，實體手機掃碼後教師端人數更新為 1。
- [ ] 實測 Windows 投影、Gemini、實際題目作答與手繪上傳；確認手機使用行動網路時的連線狀況。
- [ ] 驗證同秒交卷、整堂長時連線、圖片流量與資料清理需求。

## 已完成

- [x] 完成專案初始化，建立 `README.md`、`AGENTS.md`、`TODO.md`、`PROGRESS.md` 與 `materials/`
- [x] 完成 ClassPoint 公開功能、定價與技術架構初探（詳見 `materials/classpoint-research.md`）
- [x] 確立產品名稱為 **SOIL Class**（SOIL 品牌）
- [x] 確認核心使用情境（Windows + PowerPoint 授課為主，不挑簡報軟體）
- [x] 確認第一階段架構方向：跨軟體桌面懸浮層＋課前題組佇列一鍵截圖派題（暫不做第二階段簡報指紋辨識與手機講師遙控頁）
- [x] 確認 MVP 五大核心功能與本機啟動＋免費公網通道部署模式
- [x] 檢查本機開發環境（Node.js `v24.16.0`）並建立 `SOIL Class` 專案骨架與依賴安裝
- [x] 完成核心主幹：本機 Express/Socket.IO 伺服器＋Cloudflare Quick Tunnel（含區網備援）＋QR Code 產生＋Electron 透明點擊穿透懸浮視窗
- [x] 實作課前備課控制台（課程 CRUD、題組佇列排序編輯、班級名單貼上、單／雙螢幕切換、延伸螢幕現場派題）
- [x] 實作「單選／多選題」（自動截圖推播、即時長條圖、正解開關）
- [x] 實作「詞雲（Word Cloud）」與「簡答題（文字卡片牆＋單卡放大聚焦）」
- [x] 實作「投影片截圖手繪／標點（Slide Drawing）」（截圖推播、手機觸控畫布、作品畫廊與單張放大）
- [x] 實作「課堂輔助工具」（全螢幕透明畫筆／螢光筆註記、倒數計時器與提示音、隨機抽籤點名與不重複模式）
- [x] 通過 TypeScript 靜態檢查、Vite/Electron 建置與端對端 Socket.IO 伺服器驗證
- [x] 安裝官方 `google-labs-code/stitch-skills` 外掛並連線 Google Stitch MCP
- [x] 參考 SOIL 品牌 Logo 透過 Google Stitch 生成三張極簡有機風格設計稿（`.stitch/designs/`）並完整套用至 SOIL Class 全介面
- [x] 實作「課前批次匯入題組」功能（支援 Word／Markdown／純文字與 Excel TSV／CSV 貼上或載入檔案，附即時解析預覽與 4 組單元測試）
- [x] 製作 SOIL 專屬圖示（`assets/icon.ico`、`assets/icon.png`）並修正 `app.asar.unpacked` 內 `cloudflared.exe` 與 `userData` 日誌路徑相容性
- [x] 整合 `electron-builder` 打包 Windows 免安裝便攜版 `.exe`（v0.1.0 → v0.2.0）
- [x] 整合官方 `@google/genai` Interactions API（`gemini-4-hydrogen`／`gemini-3.5-flash-lite`）：本機 BYOK API Key 設定與連線測試、上課懸浮列「AI 看圖出題＋老師預覽審題後派發」（`Alt+A`）、課前「傳簡報圖 AI 生題」、以及簡答牆「AI 一鍵歸納全班觀點」

- [x] 修復 Cloudflare Quick Tunnel 429 限流（加入 `--protocol http2`、自動退避重試與 `localhost.run` 備援）並通過真實公網 HTTPS 端對端驗證
- [x] 為全數 6 個懸浮面板與工具列（QR 卡片、計時器、底部工具列、結果面板、AI 預覽卡、隨機抽籤）加上自由拖曳移動功能
- [x] 重構為 **v0.3.0「零備課・截圖即出題極簡版」**：移除事前備課題組與批次匯入，新增 `Win+Shift+S` 風格局部框選截圖、Gemini 優先辨識畫面原題／看圖出題、圖上點選（Pin on Image）、同題再做一次對照、收合迷你進度膠囊與自動直發模式，打包至 `outputs/SOIL-Class-Portable-0.3.0.exe`
- [x] **v0.3.1 懸浮面板拖曳與點擊穿透徹底修復**：補齊所有懸浮子元件的 `pointer-events-auto` 繼承設定，改以全域 `elementFromPoint` 滑鼠命中偵測＋拖曳期間互動鎖定＋可視範圍自動夾限，並支援拖曳卡片任意空白處移動，重新打包至 `outputs/SOIL-Class-Portable-0.3.1.exe`
- [x] **v0.3.2 底部工具列明確化「QR 掃碼」開關**：將底部工具列（展開與收合狀態）改為明確的 `QR 掃碼` 圖示按鈕（同時顯示線上人數與課堂代碼提示），關閉 QR 卡片後可隨時一鍵重新打開給遲到學生掃描，打包至 `outputs/SOIL-Class-Portable-0.3.2.exe`
- [x] **v0.3.3 修正懸浮工具列文字斷行**：改採全寬置中容器（`inset-x-0 flex justify-center`）搭配 `whitespace-nowrap` 確保底部工具列、截圖提示列與畫筆工具列皆維持單行橫排省空間，打包至 `outputs/SOIL-Class-Portable-0.3.3.exe`
- [x] **v0.3.4 修正 Gemini 看圖出題 API 400 錯誤**：改以 `user_input` 步驟包裹多模態文字＋圖片內容，並指定 `apiVersion: 'v1beta'` 確保 Interactions API 支援 inline 圖片辨識，同時清理錯誤訊息前的 Electron IPC 前綴，打包至 `outputs/SOIL-Class-Portable-0.3.4.exe`
- [x] **v0.3.5 課堂零遮擋顯示＋大畫面結果＋自動下課通知**：派題時預設不自動彈出結果視窗，改於下方工具列即時顯示「已回答 N/M 人・顯示結果」由老師點擊展開；結果面板全面放大至 `90vw / max-w-6xl`（附近全螢幕切換與放大字體／畫廊）；修復關閉程式與結束上課時的下課廣播順序與手機斷線自動切換「下課囉！本堂課已結束」，打包至 `outputs/SOIL-Class-Portable-0.3.5.exe`
- [x] **v0.3.6 無遮罩選題膠囊列＋全站臺灣繁體中文用語統一**：將截圖後選題視窗改為無遮罩底部單行「選題膠囊列」＋右下角精簡審題小卡（全程不遮住投影片正中央），並全面校對更新為臺灣常用用語（`文字雲`、`行動網路 4G/5G`、`區域網路`、`作答中`、`課堂代碼`、`送出題目`、`已擷取畫面`），打包至 `outputs/SOIL-Class-Portable-0.3.6.exe`
- [x] **v0.3.7 課堂掃碼卡片預設改至右上角**：配合簡報標題多位於左上角的習慣，將 QR 掃碼卡片預設位置移至右上角、計時器移至左下角（三組角落元件互不重疊且皆可自由拖曳），打包至 `outputs/SOIL-Class-Portable-0.3.7.exe`
- [x] **v0.3.8 QR 掃碼卡片主視覺大圖版面**：將 QR Code 放大至滿寬佔卡片近 70% 面積（並提高生成解析度至 `480px`），精簡課堂代碼為單行橫條、網路切換與複製連結濃縮至底部細列，後排學生不需放大即可輕鬆掃描，打包至 `outputs/SOIL-Class-Portable-0.3.8.exe`
- [x] **v0.3.9 新增獨立「是非題」題型**：底部選題膠囊列新增「是非題」（AI 與免 AI 皆固定輸出 `O 是（正確）`、`X 否（錯誤）` 兩選項），並加強單選／多選題 AI 提示詞忠實保留原選項數量不硬湊 4 選項，打包至 `outputs/SOIL-Class-Portable-0.3.9.exe`
- [x] **製作 3 張 SOIL 品牌高解析度教學與架構圖卡**：產出 `assets/cards/card-1-quickstart.png`（4 步驟上手）、`card-2-features.png`（7 大題型與快捷鍵速查）、`card-3-architecture.png`（系統技術架構圖），並嵌入 `README.md`
- [x] **上傳 GitHub 並建立 Release `v0.3.9`**：完成首次提交並推送至 `https://github.com/chunyifish/SOIL-Class`（目前為 Private），同步上傳 `SOIL-Class-Portable-0.3.9.exe` 至 GitHub Release `v0.3.9`
- [x] **v0.4.0「投影片即題庫」AI 優先自動判讀原題與題型＋資訊不足退回人工判讀**：截圖後優先由 Gemini 自動辨識講者預先安排的單一完整原題與題型（支援 `[是非]`/`[多選]`/`[點圖]`/`[手繪]`/`[文字雲]`/`[簡答]` 標籤自動清理）；若為純圖表、多題、選項殘缺或題型不明則強制退回底部選題膠囊列（附原因提示、推薦題型高亮與保留原提問句免重跑），右下角審題小卡新增一鍵切換題型與增刪選項，並加上「僅原題完整才允許自動送出」安全護欄與設定開關，已推送 GitHub 與 Release `v0.4.0`（並完成使用者實機正向回饋）
- [x] **v0.4.1 Gemini 原題判讀極速優化＋精簡題型命名＋公網權威 DNS 無污染預熱＋截圖殘影修復**：針對實機回饋將所有互動呼叫改為低延遲 `thinking_level`（`gemini-3.5-flash-lite` 採 `minimal`、`gemini-4-hydrogen` 採 `low`），原題自動判讀預設改走極速雙軌模型 `gemini-3.5-flash-lite`，新增 Electron `nativeImage` 送 AI 專用 `960px`（JPEG 72）縮圖＋`resolution: 'medium'`，精簡 Prompt 與輸出字數並快取 SDK Client；全介面 7 大題型文字統一為 `是非／單選／多選／點圖／手繪／文字雲／簡答`；改以只輪詢 Cloudflare 權威 DNS（`kevin.ns.cloudflare.com`，每 `650ms`）＋自訂 `lookup` 驗證 `/api/health`＋程式啟動與下課後自動背景預熱通道，徹底根治 5G 秒掃 `NXDOMAIN` 60 秒負快取問題；截圖改用 `overlayWin.hide()/show()` 並清空懸浮視窗標題以消除 Windows 11 左上角 `SOIL Class` 殘影，已完成打包並推送 GitHub Release `v0.4.1`
- [x] **v0.4.2 本機高併發瘦身優化（支援 100–150 人）＋收合工具列單列極簡化**：將截圖與手繪作品改存本機記憶體二進位媒體端點 `/api/media/:filename`（附 `Cache-Control: public, max-age=3600, immutable` 與靜態資源長快取，配合 Cloudflare Edge 快取大幅節省老師筆電上傳頻寬），移除每次交卷對全班重播截圖的 $O(N^2)$ 廣播，改為點對點確認＋老師端 150ms 節流＋線上人數 800ms 輕量計數廣播，並將直接截整頁統一壓至最大寬度 `1280px`（JPEG 82）與放寬高併發連線逾時容錯（已通過 120 人模擬併發壓測）；同步將收合後的懸浮工具列由上下兩列整併為單一水平膠囊列
- [x] **v0.4.3 收合工具列截圖後保持收合＋公網通道預熱優化**：將 `FloatingDock` 收合狀態提升至 `OverlayPage` 管理，並於截圖期間改採視覺隱藏而不卸載元件（同步完整保留工具列、QR 卡片與計時器的拖曳位置）；結束上課改採 `disconnectSockets(true)` 踢出舊學生並輪換課堂代碼，保留已預熱通道達成二次開課 0 秒秒開；新增雙權威 DNS 並行偵測（500ms）＋35 秒慢佇列自動重抽新網址＋主畫面即時等待秒數與「換新網址」手動重試按鈕
- [x] **Windows PowerPoint 七大題型純向量 SVG 標章增益集（`ppt-addin/SOIL-Class-Badges.ppam`）**：將 7 款極簡簡報標章改為低調不搶戲的「柔和淺灰」（`#EBEBE6` 底＋`#3A3F3C` 深炭灰＋`#C6C6BE` 細框）純向量 SVG（`assets/badges/svg/`，微軟正黑體粗體文字已轉 `<path>` 外框、跨電腦零跑版），並打包為離線單檔 PowerPoint `.ppam` 增益集（含「SOIL Class」專屬功能區分頁、7 顆自製 `64×64` 圖示按鈕、一鍵置中插入與自動安裝／移除 `.bat` 腳本，已通過 PowerPoint 實機端對端插入驗證）
- [x] **完整真實截圖使用說明書（`docs/USER-GUIDE.md` ＋ `docs/SOIL-Class-使用說明書.html`）**：實機擷取 Microsoft PowerPoint 增益集功能區＋SOIL Class 老師端全部介面＋學生手機端 4 階段真實作答畫面共 15 張高解析度截圖，產出 GitHub Markdown 圖文手冊與單檔離線 HTML 手冊（含列印 PDF 排版）

- [x] **公開 GitHub 儲存庫並補齊作者與授權條款**：新增 [LICENSE](LICENSE)（作者李俊儀，教學與非商業使用免費開放、商業使用須洽談授權），更新 `README.md` 與 `package.json`，並將 `chunyifish/SOIL-Class` 由 Private 切換為 Public
- [x] **v0.4.4 貼標章口頭提問一鍵直發＋文字雲每人上限 3 次防重複＋Pinggy 443 備援防 429**：升級 `analyzeSlideForAutoQuestion`（`electron/gemini.ts`）與 `AiQuestionModal.tsx`，當投影片已貼 SOIL Class 題型標章／`[標籤]` 但無書面問句時，絕不硬編題目，自動以「請依講者提問作答」直接送出；文字雲改為每人每題最多送出 3 個不同關鍵字並擋下重複同詞（不扣次數）且重整保留額度，修正老師端不重複作答人數統計；底部功能列改為貼齊螢幕最下邊界；修復 Cloudflare 429 連續重試雪球（90 秒冷卻＋秒切 Pinggy 443 備援通道）；主視窗與說明文件移除「零備課版」改為「截圖即出題」（已通過實機測試並發布 GitHub Release `v0.4.4`）
- [x] **授課簡報 ClassPoint 按鈕批次替換為 SOIL Class 純向量 SVG 標章（保留原檔、另存新檔）**：完成兩份簡報（`SOIL教學心法系統簡介___20260529_可視化與可識化_初階_SOILClass.pptx` 共 2 處按鈕＋第 31 頁投影片縮放縮圖；`教學簡報新思維_20260310_SOILClass.pptx` 共 7 處按鈕＋第 64 頁 2 張投影片縮放縮圖）替換並經 PowerPoint 匯出逐頁目視確認
- [x] **SOIL Class 官方品牌 Logo 定案（方案 F3）＋更新程式圖示＋清理 GitHub「零備課」字樣**：以純向量貝茲曲線重製方案 F3（深森林綠×嫩芽綠雙色太極＋留白 `S`＋嫩芽，真鏤空透明去背與文字轉外框），產出 `assets/logo/` 全套 10 檔（SVG／透明 PNG／7 尺寸 `.ico`／總覽圖），同步更新 `assets/icon.png` 與 `assets/icon.ico`，更新 GitHub 儲存庫簡介、`README.md`、`assets/cards/card-1-quickstart.png`、`docs/build_html_guide.py` 與 `docs/SOIL-Class-使用說明書.html` 並推送至 GitHub（`6c7aa49`）
- [x] **翻新系統技術架構圖卡並重包帶新版圖示之 v0.4.4 便攜 `.exe`（2026-12-12）**：重新產出 `assets/cards/card-3-architecture.png`（換上新版 F3 橫式品牌 Logo、將備援通道更新為 `Pinggy 443` 並對齊 `v0.4.4` 現行架構），通過 `npm.cmd run typecheck` 與 `npm.cmd run build` 後重新打包 `outputs/SOIL-Class-Portable-0.4.4.exe` 並實測提取 `.exe` 內嵌圖示確認已套用新版 `assets/icon.ico`，已推送至 GitHub 並覆蓋更新 Release `v0.4.4`
- [x] **v0.4.5 修復 Windows 11 透明懸浮視窗頂部淡藍灰色幽靈標題列（2026-12-12）**：升級 `electron@36.9.5`（收錄上游 PR `#47386` 解決 [electron#46882](https://github.com/electron/electron/issues/46882) 透明無框視窗失焦重繪標題列問題）並於 `electron/main.ts` 補齊 `thickFrame: false`、`roundedCorners: false`、`minimizable: false`、`maximizable: false`、`backgroundColor: '#00000000'`，同步更新 `card-3-architecture.png` 與 `README.md`，打包 `outputs/SOIL-Class-Portable-0.4.5.exe` 並發布 GitHub Release `v0.4.5`

- [x] **v0.4.6 手繪與入班修正**：補上 HTTP 入班備援與重試，手繪只回傳筆跡並保留共用底圖，老師端分批載入作品。本機 20／50 人模擬通過。

## 必要後續（高優先）

- [x] 大班 beta.4 支援教師自有 Supabase 專案、加密保存與離線部署助手。
- [ ] 使用另一位老師的獨立新專案實測設定助手、雲端部署、手機交卷與資料隔離。

- [x] 大班 beta.3 內建兩個網址，派題成功後以 Windows 加密保存授權碼，支援共用電腦不保存、清除重填及自訂網址隔離。
- [x] 大班手繪試行版完成獨立 Supabase 收件、教師派題與畫廊，產出 v0.5.0-beta.1 便攜版，保留 v0.4.6 小班版。
- [x] 以虛擬暱稱及測試圖完成 Supabase 150 人公網入班與交卷。
- [x] 部署可供學生掃碼使用的公開固定入口。
- [x] v0.5.0-beta.2 合併入班和收件查詢，加入分散簽發上傳網址、同分頁草稿復原及逾時重試。測試 200 人集中交卷、250 與 300 人分波交卷。
- [x] 獨立完成 200 人 30 分鐘長測，200 份作品核對正確，所有測試教室已關閉。
- [ ] 200 人集中交卷的 95% 確認時間仍超過 3 秒。正式活動前需驗證現場電信網路與不同筆跡大小的影響。
- [ ] 以實際手機測掃碼、底圖載入與交卷，再決定大班課堂可承諾的人數及作品保存期限。
- [ ] 在實際教室網路以 20 人、再以 50 人測集中掃碼與手繪交卷，確認公網主／備援或區網的入班率、收件延遲及作品底圖。

## 選做擴充（低優先・後續考慮）

- [x] 視需要將軟體介面內的 `src/components/BrandLogo.tsx` 與 `public/` 圖示同步換為新版 F3 Logo（已於 `v0.7.1` 及 `v0.6.2`/`v0.4.7` 三版同步完成）
- [x] 新增課後作答紀錄匯出（CSV / Excel，已於 `v0.7.0`/`v0.7.1` 實作 `.xlsx`＋`.html`＋`.md`）
- [x] 新增低調積分與獎章系統（已於 `v0.7.0` 完成）
- [ ] 評估手機講師遙控頁
