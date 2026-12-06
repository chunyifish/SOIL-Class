# PROGRESS

- **更新日期**：2026-12-06
- **目前狀態**：**SOIL Class v0.3.9（新增獨立「是非題」＋右上角主視覺大 QR 卡片＋無遮罩選題膠囊列）已完成並打包**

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

## 進行中

- 等待使用者開啟 `outputs/SOIL-Class-Portable-0.3.9.exe` 實測是非題與完整課堂互動流程。

## 重要決策

- **品牌與產品命名**：正式定名為 **SOIL Class**（母品牌為 `SOIL`）。
- **目標平台**：講師端以 **Windows 免安裝便攜版 `.exe` 為主**；學員端採純 Web（跨手機／平板瀏覽器）。
- **核心使用流程**：移除事前備課選項，全面聚焦於「上課現場框選任意軟體畫面（PowerPoint／Word／PDF／瀏覽器）→ 選題型 → Gemini AI 辨識原題或看圖出題 → 馬上送出互動」。
- **技術棧**：Electron + React + Vite + TypeScript + Tailwind CSS + Express + Socket.IO + `@google/genai` Interactions API + 本地 JSON 設定 + Cloudflare Quick Tunnel（內建 `cloudflared`＋`ssh2` `localhost.run` 備援＋區網備援）。
- **後續評估項目（待確認）**：是否接入 `20261201online meeting` 同款的 Cloudflare Workers 固定網址雲端後端，以及課後作答紀錄匯出（CSV/Excel）。

## 未完成或阻礙

- 目前無已知阻礙，待使用者實機測試 `v0.3.9`。

## 下一步建議

1. 先關閉舊版，點兩下執行 `outputs/SOIL-Class-Portable-0.3.9.exe`，實測截圖選「是非題」確認固定輸出 `O / X` 兩選項，並體驗整體課堂流程。
2. 搭配一份 PowerPoint 或 Word 頁面按下 `Alt+A`（或點工具列「截圖出題」），實測完整截圖出題與手機掃碼互動流程。
