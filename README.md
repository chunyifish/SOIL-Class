# SOIL Class

<p align="center">
  <img src="assets/logo/soil-class-logo-horizontal.png" alt="SOIL Class Logo" width="420" />
</p>

> **作者**：李俊儀 ｜ **授權**：教學與非商業使用免費開放，商業使用請聯繫作者洽談（詳見 [LICENSE](LICENSE)）  
> **下載與說明**：[GitHub Releases 下載免安裝版](https://github.com/chunyifish/SOIL-Class/releases) ｜ [完整真實截圖使用說明書](docs/USER-GUIDE.md)

**Windows 免安裝下載**　[小班版 v0.4.6](https://github.com/chunyifish/SOIL-Class/releases/download/v0.5.0-beta.2/SOIL-Class-Portable-0.4.6.exe) ｜ [大班版 v0.5.0-beta.4 教師設定包](https://github.com/chunyifish/SOIL-Class/releases/download/v0.5.0-beta.4/SOIL-Class-Teacher-Kit-0.5.0-beta.4.zip)

小班版可獨立使用。首次使用大班版請解壓縮教師設定包，開啟「SOIL-Class-教師設定助手.html」建立自己的 Supabase 專案與教師授權碼。已設定的教師可[單獨下載大班版執行檔](https://github.com/chunyifish/SOIL-Class/releases/download/v0.5.0-beta.4/SOIL-Class-Portable-0.5.0-beta.4.exe)。使用前請參閱[壓力測試結果與限制](docs/drawing-beta2.md)。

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

## 大班手繪測試版

- 小班可繼續使用 `outputs/SOIL-Class-Portable-0.4.6.exe`。
- 大班版 `SOIL-Class-Portable-0.5.0-beta.4.exe` 支援每位老師建立自己的 Supabase。先開啟 `SOIL-Class-教師設定助手.html`，在自己的全新專案執行初始化 SQL、部署 soil-drawing 函式，私下保管自己產生的教師授權碼。請勿使用他人的專案或授權碼。
- 啟動後點「大班手繪測試」，先貼自己的 Project URL，再貼教師授權碼，填寫課堂名稱、手繪題目，選擇螢幕並框選底圖後派題。每個連結支援一題手繪。學生掃描當堂 QR Code，前端使用[共用學生頁](https://soil-class-drawing-pilot.chunyifish.chatgpt.site)，課堂資料及作品存入老師指定的專案。共用頁仍依賴原網站維運。
- 首次成功派題且勾選記住時，Windows 加密保存一組 Supabase 專案與授權碼。換電腦只需重新輸入，不需再次初始化。共用電腦請取消勾選。同一 Windows 帳戶的其他使用者可沿用授權。切換專案前請備份原授權碼，再選「清除並重新輸入」。beta.3 舊授權沿用原專案。
- 「進階設定」可更換學生頁。更換後需另填授權碼，僅供本次使用。按「還原預設網址」即可恢復共用頁。
- 維護者可執行 `python docs/build_teacher_setup.py` 從專案 migration 與 Edge Function 產生完整離線助手。請分發 outputs 的成品，docs 下的 HTML 是模板。
- 大班請留時間讓學生陸續掃碼，畫完即可交卷。教師看收件數，學生看到「作品已送達」才算成功。停答會拒絕尚未入帳的新作品。學生重新整理後可在原分頁重新入班恢復草稿，請保留同一分頁。關閉分頁、瀏覽器禁止儲存或換裝置都可能無法復原。
- `tests/` 有合成圖產生器、Chrome 模擬測試與公網負載測試。操作及限制見 [大班手繪測試紀錄](docs/drawing-beta2.md)。
- Supabase 後端位於 `supabase/`，學生的獨立入口為 `cloud-student.html`。建置後由靜態網站提供入口，暱稱與筆跡只送測試專案。教師授權碼只供教師端使用，請勿發布或打包進學生頁。

## 作者與授權條款

- **作者**：李俊儀
- **教學、個人講師與非商業使用**：歡迎各級學校教師、學生、學術研究與非營利教育單位**免費使用、修改與分享**；亦歡迎個別老師／講師於受邀演講或工作坊親自操作（含領取一般講師鐘點費）及拍攝教學介紹影片，請保留原作者署名「李俊儀」與本授權聲明。
- **商業使用**：凡涉及商業用途（包含收費軟體／服務販售、貼牌轉售、商業軟硬體整合，或補習班／商業培訓機構／企業之常態商業導入與外包收費交付等），**請事先聯繫作者李俊儀洽談授權**（可透過本儲存庫 [GitHub Issues](https://github.com/chunyifish/SOIL-Class/issues) 聯繫）。
- 完整授權內容請見 [LICENSE](LICENSE)。
