# SOIL Class

<p align="center">
  <img src="assets/logo/soil-class-logo-horizontal.png" alt="SOIL Class Logo" width="420" />
</p>

> **作者**：李俊儀 ｜ **授權**：教學與非商業使用免費開放，商業使用請聯繫作者洽談（詳見 [LICENSE](LICENSE)）  
> **下載與說明**：[GitHub Releases 下載免安裝版](https://github.com/chunyifish/SOIL-Class/releases) ｜ [三大版本亮點介紹（真實截圖）](docs/EDITIONS-HIGHLIGHTS.md) ｜ [完整真實截圖使用說明書](docs/USER-GUIDE.md)

## 最新版本下載

**第一次使用大班雲端版或雲端加分版？**（兩版皆可直接對全新空白 Supabase 專案一鍵部署，不需先裝舊版）請看 [Supabase 設定圖解（雲端雙版通用，離線 HTML）](docs/SOIL-Class-大班版-Supabase設定圖解-v0.6.2.html)：點進檔案頁，按右上角向下箭頭「Download raw file」，再用瀏覽器開啟即可跟著七個步驟完成專案建立、短效權杖權限設定、一鍵部署與手機試交。點選截圖可放大。

| 版本 | 適用方式 | 最新下載 |
| --- | --- | --- |
| **小班本機版 v0.4.7** | 本機執行，不需資料庫 | [下載 Windows 免安裝版](https://github.com/chunyifish/SOIL-Class/releases/download/v0.4.7/SOIL-Class-Portable-0.4.7.exe) |
| **大班雲端版 v0.6.2** | 連接教師自己的 Supabase 專案（純粹即時互動） | [下載教師包與操作說明](https://github.com/chunyifish/SOIL-Class/releases/download/v0.6.2/SOIL-Class-Teacher-Kit-0.6.2.zip) ｜ [單獨下載免安裝執行檔](https://github.com/chunyifish/SOIL-Class/releases/download/v0.6.2/SOIL-Class-Portable-0.6.2.exe) |
| **雲端加分版 v0.7.8** | 連接教師自己的 Supabase 專案（含結果面板設定正解、雲端同步容錯與診斷、追問名單、抽籤、批次加分、課堂接續、防誤關、彈幕、課堂看板、短網址、背景逐字稿、即時翻譯字幕與下課封存） | [下載教師包與操作說明](https://github.com/chunyifish/SOIL-Class/releases/download/v0.7.8/SOIL-Class-Plus-Teacher-Kit-0.7.8.zip) ｜ [單獨下載免安裝執行檔](https://github.com/chunyifish/SOIL-Class/releases/download/v0.7.8/SOIL-Class-Plus-Portable-0.7.8.exe) |

> **上課時誤按關閉**，請選「繼續上課」。若選「保留課堂並退出」或程式意外中斷，可在同一台電腦用原 Windows 帳號重開，選「接續上次課堂」。學生可沿用原連結。僅限用 v0.7.2 或更新版本建立、仍有效的最近一堂課，另開新課會取代接續紀錄。正式結束請按「下課」。

**三大版本亮點介紹（三版正式定案）**　[三大版本真實截圖亮點指南（Markdown）](docs/EDITIONS-HIGHLIGHTS.md) ｜ [單檔離線網頁版（含列印 PDF 排版）](docs/SOIL-Class-三大版本亮點介紹.html) ｜ [6 張 16:9 亮點圖卡總覽](docs/editions-cards/index.html)
> 本專案目前正式定案並維護 **小班本機版 `v0.4.7`**、**大班雲端版 `v0.6.2`**、**雲端加分版 `v0.7.8`** 三個版本（三版皆已全面換上新版 F3 雙色太極嫩芽純向量品牌標誌）；若有其他專屬需求（如 macOS 編譯、自訂計分權重、對接學校 Excel 欄位或新增題型），歡迎直接帶著本開源儲存庫請自己的 **AI Agent** 協助客製改裝。

| 三大版本總覽 | 雲端加分版彈幕×低調計分 | 三版定案×AI Agent 改裝 |
| --- | --- | --- |
| ![三大版本總覽](docs/editions-cards/editions-01-overview.png) | ![雲端加分版彈幕與低調計分](docs/editions-cards/editions-04-plus-danmaku-score.png) | ![三版定案與 AI Agent 改裝](docs/editions-cards/editions-06-agent-diy.png) |

**小班本機版亮點**　[九頁介紹 PDF](docs/promo-cards/SOIL-Class-046.pdf?raw=true) ｜ [下載九張圖卡與 PDF（ZIP）](docs/promo-cards/SOIL-Class-046.zip?raw=true) ｜ [小班本機版架構圖](assets/cards/card-3-local-architecture.png)

**大班雲端版亮點**　[四頁介紹 PDF](https://github.com/chunyifish/SOIL-Class/releases/download/v0.6.1/SOIL-Class-061-highlights.pdf) ｜ [下載四張圖卡與 PDF（ZIP）](https://github.com/chunyifish/SOIL-Class/releases/download/v0.6.1/SOIL-Class-061-cards.zip) ｜ [大班雲端版架構圖](assets/cards/card-3-cloud-architecture.png)

**雲端加分版亮點**　[五頁介紹 PDF](docs/plus-cards/SOIL-Class-Plus-071.pdf?raw=true) ｜ [下載五張圖卡與 PDF（ZIP）](docs/plus-cards/SOIL-Class-Plus-071.zip?raw=true) ｜ [雲端加分版架構圖](assets/cards/card-3-plus-architecture.png)

![三大版本怎麼選（小班本機版 v0.4.7、大班雲端版 v0.6.2、雲端加分版 v0.7.1）](assets/cards/edition-guide.png)

### 近期介面與操作更新

- **雲端加分版 [v0.7.8](https://github.com/chunyifish/SOIL-Class/releases/tag/v0.7.8)** 使用教師自己的 Supabase 專案，學生頁託管於 GitHub Pages（`/plus/`）。從 v0.7.0～v0.7.7 升級時，於主畫面「Supabase 雲端設定」執行一次 **「一鍵部署」** 即可同步更新後端 SQL 函式並啟用課中設定正解（原資料表與授權碼完全沿用）；原有 v0.6.x 專案亦可直接「一鍵部署」升級。

  **先出題、收題後再設定正解（v0.7.7 / v0.7.8 修復一鍵部署升級）**　Gemini 看圖出題與自動判讀不再於派題前預填正解，讓老師可直接送題不卡流程；收題後在結果面板點選右上角 **「設定正解」**，勾選正確選項（支援是非／單選／多選）並按「套用並顯示正解」或「僅儲存」，系統立即同步重算全班答對 `+5` 分與下課 Excel／HTML 正確率。`v0.7.8` 修復既有 `v0.7.x` 專案按「一鍵部署」時略過 SQL 函式更新的問題，並於連線驗證階段實測 `set_correct`。

  **Gemini 模型設定（v0.7.6）**　精簡模型選單，移除舊版 `Gemini 4 Hydrogen`，保留 **Gemini Helium（預設，低思考層級 `low`）** 與 **Gemini 3.5 Flash-Lite（極速低成本）** 兩款模型。從舊版升級時，原設定為 Hydrogen 的電腦會自動切換為 **Gemini Helium**，原本選擇 Flash-Lite 則繼續保留。

  **雲端同步容錯與結果面板穩定性（v0.7.4 新增）**　背景輪詢改為連續失敗達 3 次才顯示左上角「雲端同步中斷，正在重試。」警告，減少偶發網路抖動造成的閃爍；同時新增安全 JSON 解析（避免閘道回傳非 JSON 錯誤頁導致模糊例外）並將脫敏錯誤摘要寫入本機 `%APPDATA%\SOIL Class\soil-class.log` 方便排查。另外修復在首次輪詢同步前展開結果面板時會被誤收起的問題（如接續課堂或剛開啟懸浮層立即展開）。

  **追問與加分**　選擇題長條圖加強了對比。點選選項或文字雲關鍵字，即可展開名單、隨機抽一位同學、標記已問，並選擇個別或整組加分。

  **核對加分結果**　面板會顯示已確認人數，並列出未確認或未送出的人數。「未確認」表示可能已入帳，請先核對計分紀錄，避免重複加分。舊版服務不支援批次操作時，系統改為逐筆送出，每次最多處理 40 人。

  本版保留 v0.7.2 的防誤關、課堂接續、重複啟動保護和本機診斷紀錄，也保留以下功能。
  1. **雙引擎課堂逐字稿（`Alt+N`）＋單列即時翻譯字幕（`Alt+C`）**：共用既有 Gemini API Key、音訊與逐字稿全留本機不上傳 Supabase。平時中文課可按 `Alt+N` 開啟「背景靜默逐字稿」（不顯示字幕、智慧靜音跳過、分段走輕量模型更省額度，亦可設開課自動錄記）；有外國學生時按 `Alt+C` 開啟螢幕底端純淨單列 5 語翻譯字幕（繁中／英／日／越／泰，自動收合工具列至右下角避讓並滾動裁切舊句），兩模式無縫切換且共用同一條時間軸。
  2. **下課三檔教學歷程封存＋雲端自清**：下課一鍵於 `文件\SOIL-Class-紀錄\` 產出 `互動與成績明細.xlsx`（6 分頁含名冊出席比對；有錄音時自動增列第 7 分頁「課堂逐字稿」）、單檔離線 `課堂精華回顧.html`（內嵌截圖、手繪畫廊、點圖疊加、匿名展示與教學歷程時間軸），以及獨立純文字 **`課堂逐字稿.md`**（有錄音時產出，穿插出題節點方便貼入 NotebookLM／Word）；確認寫檔成功後自動清空雲端資料列與 Storage 圖片。
  3. **開課自動短網址（方案 1A）＋極簡 QR 卡片**：開課後背景自動產生 20～28 字元免註冊短網址（`is.gd` 主／`tinyurl.com` 備援）顯示於極簡 QR 卡片與放大視窗方便筆電手打；QR 預設走最穩定的 GitHub 原址，放大視窗底部可一鍵切換為短址大格 QR。
  4. **極簡純圖示 Dock＋「課堂看板（`Alt+L`）」＋修復工具列間歇性穿透**：底部懸浮工具列大幅瘦身為 macOS Dock 風格純圖示膠囊並附精簡即時中文提示，原「彈幕牆／計分」統一更名為「**課堂看板**」（整合彈幕牆、低調計分、獎章與離開畫面在線檢視），並根治每 1.75 秒背景輪詢偶發重置滑鼠穿透的問題。
  首次使用請下載[雲端加分版教師包 v0.7.8](https://github.com/chunyifish/SOIL-Class/releases/download/v0.7.8/SOIL-Class-Plus-Teacher-Kit-0.7.8.zip)（含離線設定圖解與一鍵部署說明），既有專案可直接下載[雲端加分版最新版執行檔 v0.7.8](https://github.com/chunyifish/SOIL-Class/releases/download/v0.7.8/SOIL-Class-Plus-Portable-0.7.8.exe)。
- **小班版 v0.4.7**：維持免資料庫本機課堂流程，新增主畫面與 QR 卡片之 **「自動 / Cloudflare / Pinggy」公開通道手動切換**；將發送給學生的題目底圖壓縮為 `960px / JPEG 70`（流量減半）並於手機端加上 `0～1.8 秒` 錯峰載圖與 2 次自動重試；同時根治選題期間遇學生入班偶發重跑 Gemini 判讀。實測 Cloudflare 主通道 100 人含手繪全數成功（0 失敗、手繪 `p95 26ms`）；Pinggy 備援通道建議用於 40 人內小班。直接下載[小班版最新版](https://github.com/chunyifish/SOIL-Class/releases/download/v0.4.7/SOIL-Class-Portable-0.4.7.exe)。
- **大班版 v0.6.2**：修復大班雲端同步造成截圖自動判讀每 1.75 秒重複跳動的問題，強化雲端學生端抗爆量重連與鎖屏喚醒同步，並新增大／小班混合彩排腳本（`npm.cmd run rehearsal` / `rehearsal:local`）與單人真機驗收清單（[docs/class-v6-self-check.md](docs/class-v6-self-check.md)）。以真實教師端完成 100 人同秒爆量與 300 人自然課堂手繪實測，全數 0 失敗。首次使用請下載[大班版教師包](https://github.com/chunyifish/SOIL-Class/releases/download/v0.6.2/SOIL-Class-Teacher-Kit-0.6.2.zip)，既有專案可直接下載[大班版最新版執行檔](https://github.com/chunyifish/SOIL-Class/releases/download/v0.6.2/SOIL-Class-Portable-0.6.2.exe)。

## 雲端版一鍵部署與實測說明（v0.6.2 ／ v0.7.1 通用）

`v0.6.2`（大班雲端版）與 `v0.7.1`（雲端加分版）皆採用相同的 Supabase 一鍵部署架構，並已完成真實教師端 100 人同秒爆量與 300 人自然課堂手繪實測（全數 0 失敗、免費方案月額度不到 1%）。前期（2026-12-13）亦已於專用 Supabase 專案完成真實權杖部署、手機掃碼入班，以及 300 人七種題型分批模擬（手繪圖檔 300/300 相符、3,437 次背景查詢零失敗）。

首次使用請下載教師包並閱讀「一鍵部署說明」。在「Supabase 雲端設定」使用短效權杖選取專用專案，按「一鍵部署」。完成後備份教師授權碼並撤銷短效權杖；既有 `v0.6.x`／`v0.7.0` 專案皆可沿用原授權碼直接升級。詳見[安裝、升級與重試](docs/class-v6-deploy.md)。

建置時由 `docs/class-setup.cjs` 從資料庫腳本及課堂函式產生隨程式打包的部署內容，權杖不會寫入設定檔。完整驗證方式、延遲與限制見[大班版驗證紀錄](docs/class-v6.md)，後續待測項目見[進度紀錄](PROGRESS.md)。

## 專案目的

**SOIL Class**（SOIL 品牌旗下產品）是一款專為課堂打造的**「截圖即出題」跨軟體互動教學工具**。老師上課時不論使用 **PowerPoint、Word、PDF、Canva 或瀏覽器**，只要在螢幕上準備好題目或教材畫面，按一下 **✂ 截圖出題**（`Alt+A`）框選畫面 → 選擇互動題型 → **Gemini AI 自動辨識畫面原題與選項（或看圖出題）**，幾秒鐘就能送給全班手機掃碼互動！

## 圖卡速覽（使用教學・功能表・系統技術架構）

### 1. 小班版快速上手

![小班版快速上手](assets/cards/card-1-quickstart.png)

### 2. 七種題型與教學示例

![校園地圖的七種問法](assets/cards/card-2-features.png)

點選圖卡可放大。小班本機版操作畫面沿用教學截圖，三版本比較與系統架構圖已同步更新至 v0.4.7 ／ v0.6.2 ／ v0.7.1。

| 小班版亮點 | AI 截圖出題 | 懸浮教學工具 |
| --- | --- | --- |
| ![小班版亮點](docs/promo-cards/promo-01-hero.png) | ![截圖出題](docs/promo-cards/promo-02-zero-prep-ai.png) | ![教學工具](docs/promo-cards/promo-04-zero-obstruction.png) |

| 學生手機作答 | PowerPoint 增益集 |
| --- | --- |
| ![手機作答](docs/promo-cards/promo-05-student-mobile.png) | ![增益集](docs/promo-cards/promo-06-ppt-addin.png) |

### 3. 三大版本系統架構與雲端加分版亮點圖卡

**雲端加分版 v0.7.1｜匿名彈幕、課堂看板、逐字稿／翻譯字幕與下課三檔自動清雲端**

| 雲端加分版總覽 | 匿名彈幕與課堂看板 | 雙引擎逐字稿與翻譯字幕 | 下課三檔封存與清雲端 |
| --- | --- | --- | --- |
| ![雲端加分版總覽](docs/plus-cards/01-雲端加分版總覽.png) | ![匿名彈幕與課堂看板](docs/plus-cards/02-匿名彈幕與課堂看板.png) | ![雙引擎逐字稿與翻譯字幕](docs/plus-cards/03-雙引擎逐字稿與翻譯字幕.png) | ![下課三檔封存與清雲端](docs/plus-cards/04-下課三檔封存與清雲端.png) |

> `v0.7.1` 於上述基礎上再升級：雙引擎背景逐字稿（`Alt+N`）與單列 5 語翻譯字幕（`Alt+C`）、開課自動短網址、極簡純圖示 Dock＋「課堂看板（`Alt+L`）」，以及下課三檔封存（`.xlsx` 含逐字稿＋離線 `.html`＋純文字 `.md`）。

![SOIL Class 雲端加分版系統架構](assets/cards/card-3-plus-architecture.png)

**大班雲端版 v0.6.2｜教師與學生透過 Supabase 交換題目和答案**

| 課堂互動 | 七種題型 | 首次設定 |
| --- | --- | --- |
| ![課堂互動](docs/promo-cards/01-課堂互動.png) | ![七種題型](docs/promo-cards/02-七種題型.png) | ![首次設定](docs/promo-cards/03-首次設定.png) |

![SOIL Class 大班雲端版架構](assets/cards/card-3-cloud-architecture.png)

**小班本機版 v0.4.7｜教師電腦提供課堂服務**

[下載小班本機版架構圖（PNG）](assets/cards/card-3-local-architecture.png?raw=true) ｜ [下載 PDF](assets/cards/SOIL-Class-046-architecture.pdf?raw=true)

![SOIL Class 小班本機版架構](assets/cards/card-3-local-architecture.png)

### 4. 七大題型簡報專用去背標章（可直接貼入簡報）
![SOIL Class 七大題型簡報去背標章總覽](assets/badges/preview-all-badges.png)

> 透明去背 PNG 位於 `assets/badges/`（`01-是非.png` ～ `07-簡答.png`），純向量去背 SVG（文字已轉外框，跨電腦不跑版）位於 `assets/badges/svg/`，貼在投影片上不只方便學生辨識題型，截圖時也能幫助 Gemini AI 秒判互動題型。
>
> **Windows PowerPoint 一鍵插入增益集**：執行 `ppt-addin/安裝 PowerPoint 增益集.bat` 後重開 PowerPoint，功能區最右側即會出現 **SOIL Class** 分頁，點選任一題型即可在投影片中央插入純向量 SVG 標章（可任意縮放，或右鍵「轉換為圖案」自由改色）。

### 5. SOIL Class 官方品牌 Logo（純向量 SVG・去背 PNG・Windows `.ico`）
![SOIL Class 品牌識別套件總覽](assets/logo/preview-brand-kit.png)

> 完整品牌檔案位於 `assets/logo/`（含純圖示版、直式／橫式字標版、暖象牙白圓角方塊 App 圖示版之純向量 `.svg`、透明去背高解析 `.png` 與 7 尺寸 `.ico`），文字均已轉為向量外框、雙眼與葉脈皆採真鏤空透明去背，可直接貼入簡報或用於教學推廣。

### 小班本機版介面與功能（v0.4.7）

- **極簡啟動（免事前建題組）**：開啟後只需確認課堂名稱、投影螢幕與 Gemini API Key，點「開始上課」即啟動透明懸浮工具列。
- **「投影片即題庫」AI 優先自動判讀原題與題型（支援貼標章口頭提問秒發）**：按 `Alt+A` 框選螢幕上的題目（支援 `Win+Shift+S` 風格框選與一鍵截整頁，自動隱藏懸浮層）後，Gemini AI 會先自動判讀講者在簡報／Word／PDF 中預先安排好的題目、原選項與互動題型（亦支援 `[是非]`、`[多選]`、`[點圖]`、`[手繪]`、`[文字雲]`、`[簡答]` 等講者小標籤）；若簡報僅貼上 **SOIL Class 題型標章**（無書面問句、純口頭發問），系統絕不亂編假題，自動以「**請依講者提問作答**」直接送出給全班作答；若無標章且畫面為純圖表、多題或資訊不足，則退回底部選題膠囊列交由老師人工判讀。
- **七種即時互動題型（AI 優先辨識原題，亦支援免 AI 直接發送）**：
  1. **是非題（O / X）**：固定兩選項「是（正確）／否（錯誤）」，杜絕 AI 誤編四選項，支援正解切換與再做一次對照。
  2. **單選題 / 多選題**：AI 忠實辨識簡報／Word 裡的原題與原有選項數量（或無原題時看圖出題），附滿版即時長條圖、正解切換、講評參考與 **「同題再做一次」**前後輪人數對照。
  3. **圖上點選（Pin on Image）**：學生在截圖上點選位置，老師端將全班標點疊回原圖顯示（可切換顯示姓名）。
  4. **截圖手繪（Slide Drawing）**：學生在截圖上圈選塗鴉，底圖載入後即可送出。手機只上傳筆跡，老師端與共用底圖疊合，分批顯示作品並可放大檢視。底圖或交卷逾時時可重試並保留筆跡。
  5. **文字雲（Word Cloud）**：即時收集全班關鍵字動態放大呈現（每人每題最多送出 **3 個不同關鍵字**，自動擋下同詞重複且不扣次數，重整網頁自動同步剩餘額度）。
  6. **簡答題（文字卡片牆）**：單卡放大聚焦＋**Gemini AI 一鍵歸納全班核心觀點與常見迷思**。
- **零遮擋課堂操作**：截圖後採**無遮罩底部單行選題膠囊列＋右下角精簡審題小卡**，投影片正中央全程不被蓋住；送出題目後預設不自動彈出結果視窗，下方單行工具列即時顯示「**已回答 N/M 人・顯示結果**」，由老師一鍵展開高可讀性大畫面（並支援近全螢幕切換）；全數懸浮面板皆可自由拖曳；內建螢幕畫筆（`Alt+D`）、倒數計時（`Alt+T`）、隨機抽籤（`Alt+R`）與「QR 掃碼」隨時再開關（`Alt+Q`）。
- **免租伺服器連線與優雅下課通知**：老師電腦本機啟動＋Cloudflare Quick Tunnel（`--protocol http2`＋權威 DNS 無污染預熱＋遇 429 自動冷卻秒切 **Pinggy 443 備援通道**，並支援主畫面手動切換自動／Cloudflare／Pinggy）＋區域網路備援，學生用手機行動網路 4G/5G 掃碼免裝 App 直接作答；底圖壓縮為 `960px / JPEG 70`（平均約 44 KB）並搭配錯峰載圖重試，**Cloudflare 主通道 100 人含手繪實測零失敗**（Pinggy 備援通道建議用於 40 人以內小班）；老師結束上課或關閉程式時，手機端自動顯示「下課囉！本堂課已結束」。

## 專案結構

| 路徑 | 用途說明 |
| --- | --- |
| `README.md` | 專案概覽、目錄用途與啟動方式 |
| `docs/` | 三大版本亮點介紹（`docs/EDITIONS-HIGHLIGHTS.md`、單檔離線 `docs/SOIL-Class-三大版本亮點介紹.html`、6 張 16:9 總覽圖卡 `docs/editions-cards/`）、雲端加分版亮點套組（5 張圖卡含 `v0.7.1` 系統架構圖、5 頁 PDF 與 ZIP 於 `docs/plus-cards/`）、完整真實截圖使用說明書（`docs/USER-GUIDE.md`、`docs/screenshots/`、單檔離線 `docs/SOIL-Class-使用說明書.html`）與產品推廣圖卡（`docs/promo-cards/`） |
| `AGENTS.md` | 本專案已知的工作規範、文件維護方式與交付要求 |
| `TODO.md` | 依優先順序排列的已完成與待辦事項清單 |
| `PROGRESS.md` | 目前進度、重要決策、阻礙與下一步建議 |
| `materials/` | 來源資料與競品調研（ClassPoint 初探等） |
| `assets/` | SOIL Class 官方品牌識別套件（`assets/logo/`，含純向量 SVG／透明 PNG／多尺寸 `.ico`）、Windows 應用程式圖示（`icon.png`／`icon.ico`）、教學、架構與版本比較圖卡（`assets/cards/`）與七大題型簡報去背標章（PNG 於 `assets/badges/`、純向量 SVG 於 `assets/badges/svg/`） |
| `ppt-addin/` | Windows PowerPoint 增益集（`SOIL-Class-Badges.ppam`）、功能區圖示／Ribbon XML／VBA 原始碼、建置腳本與一鍵安裝／移除 `.bat` |
| `outputs/` | 本機打包輸出物（Windows 免安裝便攜版 `.exe`，已於 `.gitignore` 排除並改由 GitHub Releases 提供下載） |
| `electron/` | Electron 主進程、透明懸浮視窗、螢幕截圖、Express/Socket.IO 伺服器、本機設定、雙公網通道與 Gemini AI 辨識出題服務 |
| `src/` | React + TypeScript + Tailwind CSS 前端（極簡啟動面板、框選截圖層、選題型與 AI 審題卡、可拖曳懸浮工具列與結果面板、學生手機頁） |
| `.stitch/` | Google Stitch 設計系統（`DESIGN.md`）與三大極簡有機風格設計稿（`designs/`） |

## 啟動與打包方式

> Windows PowerShell 若因執行原則限制無法直接執行 `npm`，請使用 `npm.cmd`。

1. **直接執行免安裝便攜版（推薦直接帶進教室使用）**：
   - 小班本機版點兩下 `outputs/SOIL-Class-Portable-0.4.7.exe`（免安裝 Node.js 與資料庫，內含 `cloudflared.exe` 與 `ssh2` Pinggy 備援並支援手動切換）；大班雲端版點兩下 `outputs/SOIL-Class-Portable-0.6.2.exe`；雲端加分版點兩下 `outputs/SOIL-Class-Plus-Portable-0.7.8.exe`。
2. **開發環境啟動**：
   - 點兩下專案根目錄的 `啟動 SOIL Class.bat`，或執行 `npm.cmd start`（修改程式碼後執行 `npm.cmd run dev`）。
3. **重新打包 Windows 免安裝便攜版 `.exe`**：
   ```powershell
   npm.cmd run pack:portable
   ```
4. **上課全域快捷鍵**：`Alt+A` 框選截圖出題｜`Alt+S` 停止作答｜`Alt+D` 螢幕畫筆｜`Alt+T` 計時｜`Alt+R` 抽籤｜`Alt+Q` QR Code｜`Alt+B` 彈幕（雲端加分版）｜`Alt+L` 課堂看板（雲端加分版）｜`Alt+N` 背景逐字稿（雲端加分版）｜`Alt+C` 單列即時翻譯字幕（雲端加分版）。

## 作者與授權條款

- **作者**：李俊儀
- **教學、個人講師與非商業使用**：歡迎各級學校教師、學生、學術研究與非營利教育單位**免費使用、修改與分享**；亦歡迎個別老師／講師於受邀演講或工作坊親自操作（含領取一般講師鐘點費）及拍攝教學介紹影片，請保留原作者署名「李俊儀」與本授權聲明。
- **商業使用**：凡涉及商業用途（包含收費軟體／服務販售、貼牌轉售、商業軟硬體整合，或補習班／商業培訓機構／企業之常態商業導入與外包收費交付等），**請事先聯繫作者李俊儀洽談授權**（可透過本儲存庫 [GitHub Issues](https://github.com/chunyifish/SOIL-Class/issues) 聯繫）。
- 完整授權內容請見 [LICENSE](LICENSE)。
