# AGENTS.md

本文件記錄 **SOIL Class**（工作目錄：`20261206 SOILPoint`）專案目前已知的工作規範與維護方式。未經使用者確認的技術棧、功能規格或專案規定均標記為「待確認」，不以猜測代為定案。

## 已知工作規範

- **文件語言**：本專案文件預設以**臺灣繁體中文**撰寫，除非使用者另有指定。
- **誠實標記未知項目**：尚未與使用者確認的目標、平台限制、商業模式與技術決策，一律明確標註為「待確認」。
- **來源資料保護**：`materials/` 內存放競品調研與參考來源，不任意覆寫或刪除使用者後續放入的原始資料。

## 文件維護方式

- **`TODO.md`**：任務新增、完成或優先順序調整時同步更新核取方塊。
- **`PROGRESS.md`**：每次重要推進、架構定案或階段收工時更新日期、已完成事項、重要決策與下一步建議。
- **`README.md`**：當目錄結構（如新增 `assets/`、`outputs/`、`src/` 等）或啟動方式變更時同步補齊。

## 交付與開發要求

- **技術棧**：Electron + React + Vite + TypeScript + Tailwind CSS + Express + Socket.IO + 本地 JSON 儲存 + Cloudflare Quick Tunnel（`cloudflared`）。
- **建置與型別檢查**：修改程式碼後請執行 `npm.cmd run typecheck` 與 `npm.cmd run build` 確認編譯通過。
- **Windows PowerShell 注意事項**：本機 PowerShell 若限制腳本執行原則，請使用 `npm.cmd` 而非 `npm`。
- **最終打包交付形式**：Windows 免安裝便攜版 `.exe`（透過 `npm.cmd run pack:portable` 輸出至 `outputs/SOIL-Class-Portable-<version>.exe`）。
