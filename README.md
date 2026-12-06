# SOIL Class

## 專案目的

**SOIL Class**（SOIL 品牌旗下產品）是一款專為課堂打造的**「零備課・截圖即出題」跨軟體互動教學工具**。老師上課時不論使用 **PowerPoint、Word、PDF、Canva 或瀏覽器**，只要在螢幕上準備好題目或教材畫面，按一下 **✂ 截圖出題**（`Alt+A`）框選畫面 → 選擇互動題型 → **Gemini AI 自動辨識畫面原題與選項（或看圖出題）**，幾秒鐘就能送給全班手機掃碼互動！

## 圖卡速覽（使用教學・功能表・系統技術架構）

### 1. 4 步驟快速上手指南
![SOIL Class 4 步驟快速上手指南](assets/cards/card-1-quickstart.png)

### 2. 7 大互動題型與課堂快捷鍵速查表
![SOIL Class 7 大互動題型與快捷鍵速查表](assets/cards/card-2-features.png)

### 3. 系統技術架構圖
![SOIL Class 系統技術架構圖](assets/cards/card-3-architecture.png)

### 核心設計與功能（v0.3.9）

- **極簡啟動（免事前建題組）**：開啟後只需確認課堂名稱、投影螢幕與 Gemini API Key，點「開始上課」即啟動透明懸浮工具列。
- **`Win+Shift+S` 風格框選截圖（`Alt+A`）**：拖拉框選螢幕上的題目或圖表（亦支援一鍵截整頁），自動隱藏懸浮層不拍到工具列。
- **七種即時互動題型（AI 優先辨識原題，亦支援免 AI 直接發送）**：
  1. **是非題（O / X）**：固定兩選項「是（正確）／否（錯誤）」，杜絕 AI 誤編四選項，支援正解切換與再做一次對照。
  2. **單選題 / 多選題**：AI 忠實辨識簡報／Word 裡的原題與原有選項數量（或無原題時看圖出題），附滿版即時長條圖、正解切換、講評參考與 **「同題再做一次」**前後輪人數對照。
  3. **圖上點選（Pin on Image）**：學生在截圖上點選位置，老師端將全班標點疊回原圖顯示（可切換顯示姓名）。
  4. **截圖手繪（Slide Drawing）**：學生直接在截圖上圈選塗鴉回傳，老師端以大圖展示並可全螢幕放大。
  5. **文字雲（Word Cloud）**：即時收集全班關鍵字動態放大呈現。
  6. **簡答題（文字卡片牆）**：單卡放大聚焦＋**Gemini AI 一鍵歸納全班核心觀點與常見迷思**。
- **零遮擋課堂操作**：截圖後採**無遮罩底部單行選題膠囊列＋右下角精簡審題小卡**，投影片正中央全程不被蓋住；送出題目後預設不自動彈出結果視窗，下方單行工具列即時顯示「**已回答 N/M 人・顯示結果**」，由老師一鍵展開高可讀性大畫面（並支援近全螢幕切換）；全數懸浮面板皆可自由拖曳；內建螢幕畫筆（`Alt+D`）、倒數計時（`Alt+T`）、隨機抽籤（`Alt+R`）與「QR 掃碼」隨時再開關（`Alt+Q`）。
- **免租伺服器連線與優雅下課通知**：老師電腦本機啟動＋Cloudflare Quick Tunnel（`--protocol http2` 遇 429 自動重試＋`localhost.run` 備援）＋區域網路備援，學生用手機行動網路 4G/5G 掃碼免裝 App 直接作答；老師結束上課或關閉程式時，手機端自動顯示「下課囉！本堂課已結束」。

## 專案結構

| 路徑 | 用途說明 |
| --- | --- |
| `README.md` | 專案概覽、目錄用途與啟動方式 |
| `AGENTS.md` | 本專案已知的工作規範、文件維護方式與交付要求 |
| `TODO.md` | 依優先順序排列的已完成與待辦事項清單 |
| `PROGRESS.md` | 目前進度、重要決策、阻礙與下一步建議 |
| `materials/` | 來源資料與競品調研（ClassPoint 初探等） |
| `assets/` | SOIL 品牌 Logo、Windows 應用程式圖示與三張教學／架構圖卡（`assets/cards/`） |
| `outputs/` | 本機打包輸出物（Windows 免安裝便攜版 `.exe`，已於 `.gitignore` 排除並改由 GitHub Releases 提供下載） |
| `electron/` | Electron 主進程、透明懸浮視窗、螢幕截圖、Express/Socket.IO 伺服器、本機設定、雙公網通道與 Gemini AI 辨識出題服務 |
| `src/` | React + TypeScript + Tailwind CSS 前端（極簡啟動面板、框選截圖層、選題型與 AI 審題卡、可拖曳懸浮工具列與結果面板、學生手機頁） |
| `.stitch/` | Google Stitch 設計系統（`DESIGN.md`）與三大極簡有機風格設計稿（`designs/`） |

## 啟動與打包方式

> Windows PowerShell 若因執行原則限制無法直接執行 `npm`，請使用 `npm.cmd`。

1. **直接執行免安裝便攜版（推薦直接帶進教室使用）**：
   - 點兩下 `outputs/SOIL-Class-Portable-0.3.9.exe` 即可啟動（免安裝 Node.js，內含 `cloudflared.exe` 與 `ssh2` 備援通道）。
2. **開發環境啟動**：
   - 點兩下專案根目錄的 `啟動 SOIL Class.bat`，或執行 `npm.cmd start`（修改程式碼後執行 `npm.cmd run dev`）。
3. **重新打包 Windows 免安裝便攜版 `.exe`**：
   ```powershell
   npm.cmd run pack:portable
   ```
4. **上課全域快捷鍵**：`Alt+A` 框選截圖出題｜`Alt+S` 停止作答｜`Alt+D` 螢幕畫筆｜`Alt+T` 計時｜`Alt+R` 抽籤｜`Alt+Q` QR Code。
