# PROGRESS

- **更新日期**：2026-12-07
- **目前狀態**：**SOIL Class v0.4.0 已完成「AI 優先自動判讀原題與題型＋資訊不足退回人工判讀」實作與便攜版 `.exe` 打包（待實機驗收與 GitHub 同步）**

## 已完成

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
  - 新增 `autoDetectSlideQuestion` 本機設定（預設開啟），可於 [DashboardPage.tsx](file:///c:/Codex_Projects/20261206%20SOILPoint/src/pages/DashboardPage.tsx) 與懸浮選題微調列切換，完成打包 `outputs/SOIL-Class-Portable-0.4.0.exe`。

## 檢查與驗證紀錄

- **已自動驗證**：
  - `npm.cmd run typecheck` 與 `npm.cmd run build`（v0.4.0 通過，無型別或編譯錯誤）。
  - `electron-builder --win portable` 成功產出 `outputs/SOIL-Class-Portable-0.4.0.exe`（100,803,066 bytes）。
  - 三張圖卡 PNG 均已以讀圖工具逐張檢視確認排版與繁體中文字型無誤；Git 提交前已掃描確認未包含 API 金鑰或大型執行檔。
- **實機已確認項目（依先前實機截圖與回饋）**：
  - Cloudflare Quick Tunnel 行動網路 4G/5G 公開網址連線正常、手機成功加入課堂。
  - Gemini AI 看圖出題成功辨識簡報座標圖並產出題目；工具列單行橫排與 QR 卡片自由拖曳正常。
- **仍需人工實機確認**：
  - `v0.4.0` 智慧自動判讀分流（簡報有明確原題自動組題 vs 純圖表／多題／資訊不足退回老師人工判讀、原提問句直接沿用、審題小卡一鍵切換題型）、是非題 `O / X`、右上角滿寬大 QR 卡片掃碼距離與關閉程式自動切換下課畫面。

## 重要決策

- **品牌與產品命名**：正式定名為 **SOIL Class**（母品牌為 `SOIL`）。
- **目標平台**：講師端以 **Windows 免安裝便攜版 `.exe` 為主**；學員端採純 Web（跨手機／平板瀏覽器）。
- **核心使用流程**：移除事前備課選項，全面聚焦於「上課現場框選任意軟體畫面（PowerPoint／Word／PDF／瀏覽器）→ 底部無遮罩選題膠囊列選題型 → Gemini AI 辨識原題或看圖出題 → 零遮擋收答 → 一鍵展開大畫面講解」。
- **介面與臺灣用語標準**：全面統一為臺灣繁體中文常用詞（`文字雲`、`行動網路 4G/5G`、`區域網路`、`作答中`、`課堂代碼`、`送出題目`、`已擷取畫面`），QR 卡片預設右上角主視覺大圖、計時器預設左下角、審題小卡預設右下角。
- **技術棧**：Electron 35 + React 19 + Vite 6 + TypeScript 5.7 + Tailwind CSS v4 + Express + Socket.IO + `@google/genai` v3.7 Interactions API（`v1beta` / `store: false`）+ 本機 JSON 設定 + Cloudflare Quick Tunnel（內建 `cloudflared`＋`ssh2` `localhost.run` 備援＋區域網路備援）。
- **GitHub 交付策略**：原始碼與教學圖卡託管於 `chunyifish/SOIL-Class`（先設為 Private 保障隱私），大型 `.exe` 便攜檔排除於 Git 歷史外並改由 GitHub Releases 提供下載。

## 未完成工作、已知問題與待確認事項

- **未完成**：`v0.4.0` 完整課堂實機彩排驗收；`v0.4.0` 變更與最新文件尚未提交推送至 GitHub（尚未發布 Release `v0.4.0`）。
- **已知問題**：無未解決的阻斷性錯誤；`outputs/` 目錄內仍留有舊版 `0.1.0`～`0.3.9` 的本機 `.exe` 檔，可依個人硬碟空間決定是否手動清理。
- **待確認**：
  1. GitHub 儲存庫是否要由 Private 改為 Public 方便對外分享下載？
  2. 下一階段是否需要接入 Cloudflare Workers 固定網址雲端後端與課後作答紀錄匯出（CSV/Excel）？

## 下次開工建議

- **第一步具體動作**：點兩下執行 `outputs/SOIL-Class-Portable-0.4.0.exe`，搭配真實簡報測試三種截圖情境：① 簡報上已寫好是非／單選／多選／點圖原題、② 純圖表或教材頁面（無題目）、③ 僅有開放提問句但未指明文字雲或簡答。
- **驗收方式**：
  1. 情境 ① 截圖後不需手動選題型，AI 自動辨識原題與對應題型並進入右下角審題小卡（可一鍵切換題型／增刪選項）。
  2. 情境 ②、③ 自動退回底部選題膠囊列並顯示退回原因與推薦題型高亮，且情境 ③ 切「直接發送」可直接沿用原提問句。
  3. 確認無誤後即可提交推送 `v0.4.0` 至 GitHub 並更新 Release。
