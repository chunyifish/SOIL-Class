# SOIL Class

<p align="center">
  <img src="assets/logo/soil-class-logo-horizontal.png" alt="SOIL Class Logo" width="420" />
</p>

> **作者**：李俊儀 ｜ **授權**：教學與非商業使用免費開放，商業使用請聯繫作者洽談（詳見 [LICENSE](LICENSE)）  
> **下載與說明**：[GitHub Releases 下載免安裝版](https://github.com/chunyifish/SOIL-Class/releases) ｜ [完整真實截圖使用說明書](docs/USER-GUIDE.md)

**小班版下載**　[Windows 免安裝版 v0.4.6](https://github.com/chunyifish/SOIL-Class/releases/download/v0.5.0-beta.2/SOIL-Class-Portable-0.4.6.exe)。原手繪測試版下載已下架。

## v0.6.1 雲端大班版一鍵部署（預發行）

**[下載大班版教師包（含操作說明）](https://github.com/chunyifish/SOIL-Class/releases/download/v0.6.1/SOIL-Class-Teacher-Kit-0.6.1.zip)** ｜ [單獨下載免安裝執行檔](https://github.com/chunyifish/SOIL-Class/releases/download/v0.6.1/SOIL-Class-Portable-0.6.1.exe)

2026-12-13 已在專用空白 Supabase 專案完成真實短效權杖部署，並以實體手機掃 QR Code 加入，教師端人數更新為 1。這次驗證涵蓋首次部署與手機入班，未涵蓋題目作答、手繪交卷、長時間連線或大班負載。

解壓縮後開啟 `SOIL-Class-Portable-0.6.1.exe`，在「Supabase 雲端設定」展開一鍵部署。使用短效專案權杖，選擇專用專案，按「一鍵部署」。請備份教師授權碼並撤銷短效權杖。既有 v0.6.0 可沿用原設定。詳見 [安裝、升級與重試](docs/class-v6-deploy.md)。

建置時由 `docs/class-setup.cjs` 從資料庫腳本及課堂函式產生隨程式打包的部署內容。權杖不會寫入設定檔。新教師完整操作步驟、常見錯誤與驗證範圍見 [安裝、升級與重試](docs/class-v6-deploy.md)；其他待測項目見 [進度紀錄](PROGRESS.md)。

## v0.6.0 雲端大班版（本機測試包）

- 原小班版 v0.4.6 沿用原執行檔，全程免資料庫。本次原始碼建置雲端大班版，兩者各自啟動。下方 v0.4.6 架構與通道說明適用於小班版。
- 用 `python docs/build_teacher_setup.py` 產生 `outputs/SOIL-Class-0.6.0-教師設定助手.html`。依情況選「首次安裝」「從舊手繪版升級」或「換電腦」。貼入 Project URL 或專案控制台網址後，助手提供該專案的設定連結。新教師使用自己的專用 Supabase 專案。已完成 beta.4 設定的老師只需執行升級 SQL，再新增 `soil-class` 函式，沿用授權碼並保留 `soil-drawing`。
- 開啟 `outputs/SOIL-Class-Portable-0.6.0.exe`，第一次在主畫面輸入 Project URL 和教師授權碼。私人電腦可選擇加密記住。以後按「開始上課」，學生掃一次 QR Code，老師用原懸浮工具列連續派題、收題、重開、公布答案、再答及下課。無須啟動公開通道。
- [雲端版驗證結果和限制](docs/class-v6.md) 包含測試方式、延遲、資料保存及實機驗收範圍。

## 專案目的

**SOIL Class**（SOIL 品牌旗下產品）是一款專為課堂打造的**「截圖即出題」跨軟體互動教學工具**。老師上課時不論使用 **PowerPoint、Word、PDF、Canva 或瀏覽器**，只要在螢幕上準備好題目或教材畫面，按一下 **✂ 截圖出題**（`Alt+A`）框選畫面 → 選擇互動題型 → **Gemini AI 自動辨識畫面原題與選項（或看圖出題）**，幾秒鐘就能送給全班手機掃碼互動！

## 圖卡速覽（使用教學・功能表・系統技術架構）

### 1. 4 步驟快速上手指南
![SOIL Class 4 步驟快速上手指南](assets/cards/card-1-quickstart.png)

### 2. 7 大互動題型與課堂快捷鍵速查表
![SOIL Class 7 大互動題型與快捷鍵速查表](assets/cards/card-2-features.png)

### 3. 系統技術架構圖
![SOIL Class 系統技術架構圖](assets/cards/card-3-architecture.png)

### 4. 七大題型簡報專用去背標章（可直接貼入簡報）
![SOIL Class 七大題型簡報去背標章總覽](assets/badges/preview-all-badges.png)

> 透明去背 PNG 位於 `assets/badges/`（`01-是非.png` ～ `07-簡答.png`），純向量去背 SVG（文字已轉外框，跨電腦不跑版）位於 `assets/badges/svg/`，貼在投影片上不只方便學生辨識題型，截圖時也能幫助 Gemini AI 秒判互動題型。
>
> **Windows PowerPoint 一鍵插入增益集**：執行 `ppt-addin/安裝 PowerPoint 增益集.bat` 後重開 PowerPoint，功能區最右側即會出現 **SOIL Class** 分頁，點選任一題型即可在投影片中央插入純向量 SVG 標章（可任意縮放，或右鍵「轉換為圖案」自由改色）。

### 5. SOIL Class 官方品牌 Logo（純向量 SVG・去背 PNG・Windows `.ico`）
![SOIL Class 品牌識別套件總覽](assets/logo/preview-brand-kit.png)

> 完整品牌檔案位於 `assets/logo/`（含純圖示版、直式／橫式字標版、暖象牙白圓角方塊 App 圖示版之純向量 `.svg`、透明去背高解析 `.png` 與 7 尺寸 `.ico`），文字均已轉為向量外框、雙眼與葉脈皆採真鏤空透明去背，可直接貼入簡報或用於教學推廣。

### 核心設計與功能（v0.4.6）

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
- **免租伺服器連線與優雅下課通知**：老師電腦本機啟動＋Cloudflare Quick Tunnel（`--protocol http2`＋權威 DNS 無污染預熱＋遇 429 自動冷卻秒切 **Pinggy 443 備援通道**）＋區域網路備援，學生用手機行動網路 4G/5G 掃碼免裝 App 直接作答；截圖與手繪媒體改走 HTTP 長快取端點並消除重複廣播，**單堂課建議安全人數為 100 人以內**（80～100 人大班建議提前 1–2 分鐘顯示 QR Code 讓學員陸續進場，手繪題建議分組代表作答或 50 人以內使用）；老師結束上課或關閉程式時，手機端自動顯示「下課囉！本堂課已結束」。

## 專案結構

| 路徑 | 用途說明 |
| --- | --- |
| `README.md` | 專案概覽、目錄用途與啟動方式 |
| `docs/` | 完整真實截圖使用說明書（`docs/USER-GUIDE.md`、`docs/screenshots/`、單檔離線 `docs/SOIL-Class-使用說明書.html`）與 6 張產品推廣圖卡（`docs/promo-cards/`） |
| `AGENTS.md` | 本專案已知的工作規範、文件維護方式與交付要求 |
| `TODO.md` | 依優先順序排列的已完成與待辦事項清單 |
| `PROGRESS.md` | 目前進度、重要決策、阻礙與下一步建議 |
| `materials/` | 來源資料與競品調研（ClassPoint 初探等） |
| `assets/` | SOIL Class 官方品牌識別套件（`assets/logo/`，含純向量 SVG／透明 PNG／多尺寸 `.ico`）、Windows 應用程式圖示（`icon.png`／`icon.ico`）、三張教學／架構圖卡（`assets/cards/`）與七大題型簡報去背標章（PNG 於 `assets/badges/`、純向量 SVG 於 `assets/badges/svg/`） |
| `ppt-addin/` | Windows PowerPoint 增益集（`SOIL-Class-Badges.ppam`）、功能區圖示／Ribbon XML／VBA 原始碼、建置腳本與一鍵安裝／移除 `.bat` |
| `outputs/` | 本機打包輸出物（Windows 免安裝便攜版 `.exe`，已於 `.gitignore` 排除並改由 GitHub Releases 提供下載） |
| `electron/` | Electron 主進程、透明懸浮視窗、螢幕截圖、Express/Socket.IO 伺服器、本機設定、雙公網通道與 Gemini AI 辨識出題服務 |
| `src/` | React + TypeScript + Tailwind CSS 前端（極簡啟動面板、框選截圖層、選題型與 AI 審題卡、可拖曳懸浮工具列與結果面板、學生手機頁） |
| `.stitch/` | Google Stitch 設計系統（`DESIGN.md`）與三大極簡有機風格設計稿（`designs/`） |

## 啟動與打包方式

> Windows PowerShell 若因執行原則限制無法直接執行 `npm`，請使用 `npm.cmd`。

1. **直接執行免安裝便攜版（推薦直接帶進教室使用）**：
   - 點兩下 `outputs/SOIL-Class-Portable-0.4.6.exe` 即可啟動（免安裝 Node.js，內含 `cloudflared.exe` 與 `ssh2` 備援通道）。
2. **開發環境啟動**：
   - 點兩下專案根目錄的 `啟動 SOIL Class.bat`，或執行 `npm.cmd start`（修改程式碼後執行 `npm.cmd run dev`）。
3. **重新打包 Windows 免安裝便攜版 `.exe`**：
   ```powershell
   npm.cmd run pack:portable
   ```
4. **上課全域快捷鍵**：`Alt+A` 框選截圖出題｜`Alt+S` 停止作答｜`Alt+D` 螢幕畫筆｜`Alt+T` 計時｜`Alt+R` 抽籤｜`Alt+Q` QR Code。

## 作者與授權條款

- **作者**：李俊儀
- **教學、個人講師與非商業使用**：歡迎各級學校教師、學生、學術研究與非營利教育單位**免費使用、修改與分享**；亦歡迎個別老師／講師於受邀演講或工作坊親自操作（含領取一般講師鐘點費）及拍攝教學介紹影片，請保留原作者署名「李俊儀」與本授權聲明。
- **商業使用**：凡涉及商業用途（包含收費軟體／服務販售、貼牌轉售、商業軟硬體整合，或補習班／商業培訓機構／企業之常態商業導入與外包收費交付等），**請事先聯繫作者李俊儀洽談授權**（可透過本儲存庫 [GitHub Issues](https://github.com/chunyifish/SOIL-Class/issues) 聯繫）。
- 完整授權內容請見 [LICENSE](LICENSE)。
