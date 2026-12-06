# ClassPoint 競品初探筆記

- **整理日期**：2026-12-06
- **資料來源**：公開網路檢索（ClassPoint 官方網站、軟體評測平台與技術討論）

## 1. 產品定位

ClassPoint 是一款直接內嵌於 **Microsoft PowerPoint** 的一體化互動教學與現場即時回應軟體（Audience Response System）。核心賣點是讓老師「不必在 PowerPoint 與 Kahoot／Mentimeter 等外部網頁之間切換」，直接在原有簡報內完成提問、收集作答、遊戲化激勵與簡報註記。

## 2. 主要功能模組

1. **即時互動題型**（學員免裝 App，以手機／平板／筆電瀏覽器輸入班級代碼加入）：
   - 單選／多選題（Multiple Choice）
   - 詞雲（Word Cloud）
   - 簡答題（Short Answer）
   - 投影片繪圖註記（Slide Drawing）
   - 圖片上傳（Image Upload）
   - 填空題、音訊／影片上傳（Fill-in-the-Blanks、Audio/Video Upload）
2. **AI 出題工具（AI Quiz Generator）**：
   - 讀取投影片上的文字內容，自動產生互動測驗題目。
3. **遊戲化激勵機制（Gamification）**：
   - 星星獎勵（Star Rewards）、即時排行榜（Leaderboard）、等級徽章與班級名單管理。
4. **進階簡報與課堂輔助工具**：
   - 雷射筆、聚光燈、自訂數位白板、文字方塊與形狀註記。
   - 計時器／碼錶、隨機抽籤點名（Name Picker）、內嵌網頁瀏覽器。
   - 簡報模式下的可拖曳物件（Draggable Objects）。

## 3. 定價結構（公開資訊參考）

- **Basic（免費）**：上限約 25 位學生、每份簡報最多 5 題互動題、基礎功能。
- **Pro（個人付費，約 US$8/月，年繳 US$96）**：上限 200 位學生、不限題數、含每月 500 次 AI 出題額度、完整題型與遊戲化功能。
- **School（學校／機構客製報價）**：上限 300 位學生、無限 AI 額度、客製品牌、Webhook 與企業級資安報告（如 SOC 2）。

## 4. 技術架構與系統限制

- **講師端底層架構**：採用 **Windows VSTO / COM Add-in（.NET Framework / C#）**，在 PowerPoint 桌面程序內執行，直接存取 PowerPoint COM 物件模型並自繪頂層註記圖層。
- **學員端**：純 Web 應用，跨裝置免安裝。
- **主要優勢**：深度整合 PowerPoint Ribbon 與放映模式，換頁、註記、操作投影片物件流暢度極高，符合多數老師既有備課習慣。
- **主要痛點與限制**：
  1. **僅支援 Windows 桌面版 PowerPoint**（Office 2013 以上），**不支援 macOS**，也不支援 Windows on ARM 或 PowerPoint 網頁版。
  2. **部署與權限門檻**：需要安裝本地 `.exe`/`.msi` 與 VSTO / .NET 執行環境，學校公用電腦或受管環境常受限於 IT 權限。
  3. **穩定度耦合**：外掛與 PowerPoint 共用程序，當外掛發生異常或記憶體問題時可能導致 PowerPoint 卡頓或閃退。
  4. **免費版限制較嚴格**：人數（25 人）與每份檔案題數（5 題）在大學或大班教學常不夠用。
