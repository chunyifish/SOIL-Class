#!/usr/bin/env python3
"""Build a single self-contained offline HTML user manual for SOIL Class + PowerPoint Add-in.

All real screenshots in docs/screenshots/ are embedded inline as crisp base64 WebP
data URIs so the resulting HTML file can be opened completely offline or printed to PDF.
"""

import base64
import io
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DOCS_DIR = ROOT / "docs"
SHOTS_DIR = DOCS_DIR / "screenshots"
LOGO_PATH = ROOT / "assets" / "soil-logo.jpg"
OUT_HTML = DOCS_DIR / "SOIL-Class-使用說明書.html"


def img_to_data_uri(path: Path, max_width: int = 1360, quality: int = 86) -> str:
    im = Image.open(path)
    if im.width > max_width:
        ratio = max_width / im.width
        im = im.resize((max_width, int(round(im.height * ratio))), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, format="WEBP", quality=quality, method=6)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/webp;base64,{b64}"


def build() -> None:
    logo_uri = img_to_data_uri(LOGO_PATH, max_width=240, quality=90)
    shots = {
        f"s{i:02d}": img_to_data_uri(
            next(SHOTS_DIR.glob(f"{i:02d}-*.png")),
            max_width=780 if i >= 12 else 1360,
            quality=86,
        )
        for i in range(1, 16)
    }

    html = f"""<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>SOIL Class 使用說明書（真實軟體截圖教學）</title>
<style>
  :root {{
    --bg: #FAF9F5;
    --card: #FFFFFF;
    --tint: #F3F1EA;
    --border: #E6E3D8;
    --primary: #0E6135;
    --primary-dark: #0A4A28;
    --accent: #7CB33B;
    --accent-soft: #EEF6E3;
    --accent-border: #CDE3B2;
    --ink: #2E1F14;
    --ink-2: #5E534A;
    --ink-muted: #8C8076;
    --radius: 18px;
  }}

  * {{ box-sizing: border-box; }}
  html {{ scroll-behavior: smooth; }}
  body {{
    margin: 0;
    background: var(--bg);
    color: var(--ink);
    font-family: "Microsoft JhengHei", "Noto Sans TC", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    line-height: 1.72;
    -webkit-font-smoothing: antialiased;
  }}

  /* Layout */
  .shell {{
    max-width: 1180px;
    margin: 0 auto;
    display: grid;
    grid-template-columns: 248px minmax(0, 1fr);
    gap: 32px;
    padding: 32px 24px 80px;
  }}

  /* Sidebar TOC */
  aside.toc {{
    position: sticky;
    top: 24px;
    align-self: start;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 20px 18px;
    box-shadow: 0 4px 18px rgba(46, 31, 20, 0.04);
  }}
  .toc-brand {{
    display: flex;
    align-items: center;
    gap: 10px;
    padding-bottom: 14px;
    margin-bottom: 14px;
    border-bottom: 1px solid var(--border);
  }}
  .toc-brand img {{
    height: 30px;
    border-radius: 6px;
  }}
  .toc-brand span {{
    font-weight: 700;
    color: var(--primary);
    font-size: 14px;
    letter-spacing: 0.04em;
  }}
  .toc-title {{
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--ink-muted);
    text-transform: uppercase;
    margin: 0 0 10px;
  }}
  .toc nav a {{
    display: block;
    padding: 6px 10px;
    margin: 2px 0;
    border-radius: 10px;
    color: var(--ink-2);
    text-decoration: none;
    font-size: 13.5px;
    transition: background 0.15s, color 0.15s;
  }}
  .toc nav a:hover {{
    background: var(--accent-soft);
    color: var(--primary);
  }}
  .print-btn {{
    margin-top: 16px;
    width: 100%;
    border: 1px solid var(--border);
    background: var(--tint);
    color: var(--primary);
    font-family: inherit;
    font-weight: 700;
    font-size: 13px;
    padding: 9px 12px;
    border-radius: 999px;
    cursor: pointer;
    transition: background 0.15s;
  }}
  .print-btn:hover {{
    background: var(--accent-soft);
    border-color: var(--accent-border);
  }}

  /* Main content */
  main {{
    min-width: 0;
  }}

  /* Hero */
  .hero {{
    background: linear-gradient(135deg, #FFFFFF 0%, #F4F8F0 100%);
    border: 1px solid var(--border);
    border-radius: 24px;
    padding: 36px 40px;
    margin-bottom: 28px;
    position: relative;
    overflow: hidden;
  }}
  .hero::before {{
    content: "";
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 6px;
    background: linear-gradient(90deg, var(--primary), var(--accent));
  }}
  .hero-top {{
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 16px;
  }}
  .hero-logo {{
    display: flex;
    align-items: center;
    gap: 12px;
  }}
  .hero-logo img {{
    height: 40px;
    border-radius: 8px;
  }}
  .badge-pill {{
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: var(--accent-soft);
    border: 1px solid var(--accent-border);
    color: var(--primary);
    font-size: 12.5px;
    font-weight: 700;
    padding: 5px 14px;
    border-radius: 999px;
  }}
  .hero h1 {{
    margin: 0 0 10px;
    font-size: 30px;
    line-height: 1.3;
    color: var(--ink);
  }}
  .hero p.lead {{
    margin: 0 0 22px;
    font-size: 15.5px;
    color: var(--ink-2);
  }}
  .pillar-grid {{
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 12px;
  }}
  .pillar {{
    background: rgba(255, 255, 255, 0.85);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 13px 14px;
  }}
  .pillar strong {{
    display: block;
    color: var(--primary);
    font-size: 14px;
    margin-bottom: 4px;
  }}
  .pillar span {{
    font-size: 12.5px;
    color: var(--ink-2);
    line-height: 1.45;
  }}

  /* Sections */
  section.chapter {{
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 22px;
    padding: 32px 36px;
    margin-bottom: 24px;
    box-shadow: 0 2px 14px rgba(46, 31, 20, 0.03);
  }}
  .chapter-tag {{
    display: inline-block;
    font-size: 12px;
    font-weight: 700;
    color: var(--primary);
    background: var(--accent-soft);
    border: 1px solid var(--accent-border);
    padding: 3px 12px;
    border-radius: 999px;
    margin-bottom: 10px;
  }}
  section.chapter h2 {{
    margin: 0 0 14px;
    font-size: 23px;
    color: var(--ink);
    line-height: 1.35;
  }}
  section.chapter h3 {{
    margin: 26px 0 10px;
    font-size: 17px;
    color: var(--primary-dark);
    display: flex;
    align-items: center;
    gap: 8px;
  }}
  section.chapter p {{
    margin: 0 0 12px;
    font-size: 14.8px;
    color: var(--ink-2);
  }}
  ul, ol {{
    margin: 0 0 16px;
    padding-left: 22px;
    color: var(--ink-2);
    font-size: 14.5px;
  }}
  li {{ margin-bottom: 6px; }}
  li strong {{ color: var(--ink); }}

  /* Callouts */
  .tip {{
    background: var(--accent-soft);
    border: 1px solid var(--accent-border);
    border-left: 4px solid var(--primary);
    border-radius: 14px;
    padding: 13px 16px;
    margin: 14px 0 18px;
    font-size: 14px;
    color: var(--ink);
  }}
  .note {{
    background: var(--tint);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 13px 16px;
    margin: 14px 0 18px;
    font-size: 14px;
    color: var(--ink-2);
  }}

  /* Figures / Real Screenshots */
  figure.shot {{
    margin: 18px 0 22px;
    background: var(--tint);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 12px;
  }}
  figure.shot img {{
    display: block;
    width: 100%;
    height: auto;
    border-radius: 10px;
    border: 1px solid rgba(46, 31, 20, 0.10);
    box-shadow: 0 6px 20px rgba(46, 31, 20, 0.07);
    background: #fff;
  }}
  figure.shot.narrow img {{
    max-width: 680px;
    margin: 0 auto;
  }}
  figure.shot figcaption {{
    margin-top: 10px;
    text-align: center;
    font-size: 13px;
    color: var(--ink-muted);
    font-weight: 600;
  }}

  /* Mobile Phone Gallery */
  .phone-grid {{
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 16px;
    margin: 18px 0 10px;
  }}
  .phone-card {{
    background: var(--tint);
    border: 1px solid var(--border);
    border-radius: 18px;
    padding: 10px;
    text-align: center;
  }}
  .phone-card img {{
    display: block;
    width: 100%;
    height: auto;
    border-radius: 14px;
    border: 2px solid #2E1F14;
    box-shadow: 0 8px 18px rgba(46, 31, 20, 0.12);
    background: #fff;
  }}
  .phone-card .phone-step {{
    display: inline-block;
    margin-top: 10px;
    font-size: 12.5px;
    font-weight: 700;
    color: var(--primary);
  }}
  .phone-card p {{
    margin: 4px 0 2px;
    font-size: 12px;
    color: var(--ink-2);
    line-height: 1.45;
  }}

  /* Tables */
  table {{
    width: 100%;
    border-collapse: collapse;
    margin: 14px 0 18px;
    font-size: 14px;
    overflow: hidden;
    border-radius: 12px;
    border: 1px solid var(--border);
  }}
  th, td {{
    text-align: left;
    padding: 10px 14px;
    border-bottom: 1px solid var(--border);
  }}
  th {{
    background: var(--tint);
    color: var(--primary-dark);
    font-weight: 700;
  }}
  tr:last-child td {{ border-bottom: none; }}

  /* Code / Kbd */
  code {{
    background: var(--tint);
    border: 1px solid var(--border);
    padding: 1px 6px;
    border-radius: 6px;
    font-family: Consolas, "JetBrains Mono", monospace;
    font-size: 12.8px;
    color: var(--primary-dark);
  }}
  kbd {{
    display: inline-block;
    background: #FFFFFF;
    border: 1px solid #CFCBC0;
    border-bottom-width: 2px;
    border-radius: 6px;
    padding: 1px 7px;
    font-family: Consolas, "JetBrains Mono", monospace;
    font-size: 12.5px;
    font-weight: 700;
    color: var(--primary);
  }}

  .faq-item {{
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 15px 18px;
    margin-bottom: 12px;
    background: #FCFBF8;
  }}
  .faq-item strong.q {{
    display: block;
    color: var(--primary-dark);
    font-size: 15px;
    margin-bottom: 6px;
  }}
  .faq-item p {{
    margin: 0;
    font-size: 14px;
  }}

  footer {{
    text-align: center;
    color: var(--ink-muted);
    font-size: 12.5px;
    margin-top: 24px;
  }}

  /* Responsive */
  @media (max-width: 960px) {{
    .shell {{ grid-template-columns: 1fr; padding: 18px 14px 60px; }}
    aside.toc {{ position: static; }}
    .pillar-grid {{ grid-template-columns: repeat(2, 1fr); }}
    .phone-grid {{ grid-template-columns: repeat(2, 1fr); }}
    section.chapter {{ padding: 22px 20px; }}
    .hero {{ padding: 26px 22px; }}
  }}

  /* Print / Save to PDF */
  @media print {{
    body {{ background: #FFFFFF; }}
    .shell {{ display: block; max-width: 100%; padding: 0; }}
    aside.toc, .print-btn {{ display: none !important; }}
    section.chapter, .hero {{
      box-shadow: none;
      border: 1px solid #DDD;
      page-break-inside: avoid;
      break-inside: avoid;
    }}
    figure.shot, .phone-grid, .faq-item {{
      page-break-inside: avoid;
      break-inside: avoid;
    }}
  }}
</style>
</head>
<body>
<div class="shell">
  <aside class="toc">
    <div class="toc-brand">
      <img src="{logo_uri}" alt="SOIL Logo" />
      <span>使用說明書 v0.4.3</span>
    </div>
    <p class="toc-title">章節導覽</p>
    <nav>
      <a href="#ch-ppt">1. PowerPoint 標章增益集</a>
      <a href="#ch-start">2. 啟動與 Gemini AI 設定</a>
      <a href="#ch-overlay">3. 懸浮工具列與 QR 進場</a>
      <a href="#ch-snip">4. 核心：截圖即出題</a>
      <a href="#ch-results">5. 即時統計與 AI 歸納</a>
      <a href="#ch-tools">6. 輔助工具與快捷鍵</a>
      <a href="#ch-student">7. 學生手機端操作畫面</a>
      <a href="#ch-faq">8. 大班建議與常見問題</a>
    </nav>
    <button type="button" class="print-btn" onclick="window.print()">列印 / 另存 PDF</button>
  </aside>

  <main>
    <header class="hero">
      <div class="hero-top">
        <div class="hero-logo">
          <img src="{logo_uri}" alt="SOIL Brand Logo" />
        </div>
        <span class="badge-pill">SOIL Class v0.4.4・真實軟體截圖教學</span>
      </div>
      <h1>SOIL Class 完整使用說明書</h1>
      <p class="lead">
        「截圖即出題」跨軟體課堂即時互動工具＋Windows PowerPoint 純向量 SVG 標章增益集，從備課、上課出題到學生手機作答一篇掌握。
      </p>
      <div class="pillar-grid">
        <div class="pillar">
          <strong>免安裝・免資料庫</strong>
          <span>單一 Windows <code>.exe</code> 點兩下即跑，資料存本機記憶體、下課自動清空。</span>
        </div>
        <div class="pillar">
          <strong>跨所有簡報軟體</strong>
          <span>PPT、Word、PDF、Canva 或網頁，按 <kbd>Alt+A</kbd> 框選即出題。</span>
        </div>
        <div class="pillar">
          <strong>AI 優先辨識原題</strong>
          <span>Gemini 自動抓原題與選項；純圖表絕不硬猜，退回給老師決定。</span>
        </div>
        <div class="pillar">
          <strong>手機掃碼免裝 App</strong>
          <span>內建 4G/5G 公開通道與區網備援，學生掃 QR Code 立即作答。</span>
        </div>
      </div>
    </header>

    <!-- Chapter 1: PowerPoint Add-in -->
    <section class="chapter" id="ch-ppt">
      <span class="chapter-tag">第一章・課前備課（選用）</span>
      <h2>PowerPoint 純向量 SVG 標章增益集</h2>
      <p>
        就算完全不貼標章，SOIL Class 上課一樣能隨時截圖出題；但如果您平常使用 <strong>Windows 桌面版 PowerPoint</strong> 製作簡報，安裝這套極輕量離線增益集後，只要點一下就能把柔和淺灰的題型標章貼到簡報上——不搶版面主角、學生一目了然，上課截圖時更能幫助 Gemini AI 秒判題型。
      </p>

      <h3>安裝與移除（只需做一次）</h3>
      <ol>
        <li>先<strong>關閉所有 PowerPoint 視窗</strong>。</li>
        <li>點兩下 <code>ppt-addin/安裝 PowerPoint 增益集.bat</code> 完成自動安裝。</li>
        <li>重新開啟 PowerPoint，功能區<strong>最右側</strong>即會出現 <strong>「SOIL Class」</strong> 分頁（若想移除，關閉 PowerPoint 後點 <code>移除 PowerPoint 增益集.bat</code> 即可）。</li>
      </ol>

      <figure class="shot">
        <img src="{shots['s01']}" alt="PowerPoint 功能區 SOIL Class 分頁與插入 SVG 標章" />
        <figcaption>圖 1｜PowerPoint 功能區最右側的「SOIL Class」分頁與 7 顆柔和淺灰按鈕，點擊即可在投影片插入純向量 SVG 標章</figcaption>
      </figure>

      <ul>
        <li><strong>純向量 SVG（文字已轉外框）</strong>：採用微軟正黑體粗體轉向量路徑，換到任何教室電腦播放都不會缺字型或跑版。</li>
        <li><strong>柔和淺灰百搭設計</strong>：淡暖灰底（<code>#EBEBE6</code>）＋深炭灰字（<code>#3A3F3C</code>）＋細邊框，不論淺底或深底簡報都清楚且不搶主角。</li>
        <li><strong>後續自由改色</strong>：對標章按右鍵 → <strong>「轉換為圖案」</strong>，就能自由更換底色、邊框與圖示顏色。</li>
      </ul>
    </section>

    <!-- Chapter 2: Startup & AI Settings -->
    <section class="chapter" id="ch-start">
      <span class="chapter-tag">第二章・開啟程式與設定</span>
      <h2>極簡啟動主視窗與 Gemini AI 設定</h2>
      <p>
        點兩下免安裝便攜版 <code>SOIL-Class-Portable-0.4.3.exe</code> 即可開啟主視窗（若 Windows SmartScreen 出現提示，點「其他資訊」→「仍要執行」即可）。
      </p>

      <figure class="shot narrow">
        <img src="{shots['s02']}" alt="SOIL Class 啟動主視窗" />
        <figcaption>圖 2｜SOIL Class 極簡啟動主視窗：確認課堂名稱、投影螢幕與 4G/5G 通道綠燈就緒後，點「開始上課」</figcaption>
      </figure>

      <ol>
        <li><strong>課堂名稱</strong>：會顯示在學生手機頁最上方。</li>
        <li><strong>懸浮工具列顯示螢幕</strong>：接上投影機或雙螢幕時，選取要投影給全班看的螢幕。</li>
        <li><strong>抽籤備用名單（選填）</strong>：可展開貼上學生名單；沒填也沒關係，預設直接抽已連線的學生。</li>
        <li><strong>背景預熱綠燈</strong>：程式啟動後即自動在背景預熱 4G/5G 公開通道，看到綠燈顯示「已就緒」再按 <strong>「開始上課」</strong> 即可秒出 QR Code。</li>
      </ol>

      <h3>設定 Gemini API Key（選用）</h3>
      <p>
        點選主視窗 AI 區塊右側的 <strong>「設定」</strong> 開啟設定視窗。金鑰僅儲存於您本機電腦的 <code>%APPDATA%\\SOIL Class\\data\\settings.json</code>，不會上傳至任何第三方伺服器。
      </p>

      <figure class="shot narrow">
        <img src="{shots['s03']}" alt="Gemini AI 設定視窗" />
        <figcaption>圖 3｜Gemini AI 課堂助理設定：貼上 Google AI Studio 金鑰，提供 Gemini Helium（預設）與 Gemini 3.5 Flash-Lite 兩款模型（圖示為舊版）</figcaption>
      </figure>

      <div class="tip">
        <strong>沒填 API Key 也能上課！</strong>若暫時不想申請 Gemini API Key，截圖後點選「免 AI 直接發送」依然能正常使用全部七種互動題型，僅少了 AI 自動辨識原題、看圖新出題與簡答歸納功能。
      </div>
    </section>

    <!-- Chapter 3: Floating Dock & QR -->
    <section class="chapter" id="ch-overlay">
      <span class="chapter-tag">第三章・上課進場</span>
      <h2>透明懸浮工具列與 QR Code 掃碼進場</h2>
      <p>
        點「開始上課」後，螢幕上會疊加一層透明懸浮工具列與右上角 QR 掃碼卡片。空白處皆可點擊穿透，完全不干擾您切換 PowerPoint 簡報或操作網頁。
      </p>

      <figure class="shot">
        <img src="{shots['s04']}" alt="透明懸浮工具列與右上角 QR 掃碼卡片" />
        <figcaption>圖 4｜實機上課畫面：右上角滿版高解析度 QR 掃碼卡片（附 4 位數課堂代碼與 4G/5G 切換）＋底部單行懸浮工具列</figcaption>
      </figure>

      <ul>
        <li><strong>所有卡片皆可拖曳</strong>：按住卡片空白處或左側拖曳把手，可任意移到不擋教材的位置。</li>
        <li><strong>QR 卡片隨時開關</strong>：學生都進場後點右上角 <code>×</code> 收起，若有遲到同學再按工具列「QR 掃碼」或 <kbd>Alt+Q</kbd> 一鍵叫回。</li>
      </ul>
    </section>

    <!-- Chapter 4: Snip to Question -->
    <section class="chapter" id="ch-snip">
      <span class="chapter-tag">第四章・核心流程</span>
      <h2>截圖即出題（3 秒送給全班互動）</h2>

      <h3>步驟一：按 <kbd>Alt+A</kbd> 框選投影片畫面</h3>
      <p>
        按下全域快捷鍵 <kbd>Alt+A</kbd> 或點底部綠色 <strong>「✂ 截圖出題」</strong>，系統會自動隱藏懸浮工具列並進入框選模式。可拖曳框選題目區，或點上方 <strong>「直接截整頁」</strong> 一鍵截全畫面。
      </p>

      <figure class="shot">
        <img src="{shots['s05']}" alt="框選截圖模式" />
        <figcaption>圖 5｜Win+Shift+S 風格框選截圖：拖曳選取題目與選項區域，或點上方「直接截整頁」</figcaption>
      </figure>

      <h3>步驟二 A：投影片有原題 → AI 自動判讀並進入右下角審題小卡</h3>
      <p>
        當截圖內有老師寫好的題目與選項時，Gemini AI 會自動抓出題幹、選項與正解，並於<strong>右下角彈出無遮罩審題小卡</strong>（投影片正中央全程不被蓋住）。確認後點 <strong>「▶ 馬上送出互動」</strong> 立即發給全班！
      </p>

      <figure class="shot">
        <img src="{shots['s06']}" alt="右下角 AI 審題小卡" />
        <figcaption>圖 6｜零遮擋右下角審題小卡：支援 7 題型一鍵切換、修改文字、勾選正解與檢視講評參考</figcaption>
      </figure>

      <h3>步驟二 B：純圖表、多題或免 AI → 自動退回底部選題膠囊列</h3>
      <p>
        若畫面為純圖表、教材文字或同時有多題，AI 絕不硬猜，會自動退回底部無遮罩單行選題膠囊列，並高亮推薦題型與保留提問原句。老師可選擇 <strong>「AI 協助」</strong>（看圖新出題）或切換 <strong>「直接發送」</strong>（免 AI 秒送）。
      </p>

      <figure class="shot">
        <img src="{shots['s07']}" alt="底部無遮罩選題膠囊列" />
        <figcaption>圖 7｜資訊不足時自動退回底部選題膠囊列：高亮 AI 推薦題型（點圖、簡答），可自由選題或免 AI 直接發送</figcaption>
      </figure>

      <h3>七大即時互動題型一覽</h3>
      <table>
        <thead>
          <tr><th style="width:92px;">題型</th><th style="width:230px;">適用課堂情境</th><th>核心功能亮點</th></tr>
        </thead>
        <tbody>
          <tr><td><strong>是非</strong></td><td>快速觀念檢核與迷思測試</td><td>固定 <code>O 是／X 否</code> 兩選項，支援正解切換與再做一次對照</td></tr>
          <tr><td><strong>單選</strong></td><td>概念辨析、簡報選擇題</td><td>忠實保留原選項數量（2–6 項）、即時百分比長條圖與講評參考</td></tr>
          <tr><td><strong>多選</strong></td><td>複選條件、多面向判斷</td><td>學生可勾選多項，即時呈現各選項選取人數</td></tr>
          <tr><td><strong>點圖</strong></td><td>圖表找重點、地圖／象限表態</td><td>學生在截圖上點選位置，老師端將全班標點即時疊回原圖（可顯姓名）</td></tr>
          <tr><td><strong>手繪</strong></td><td>圈重點、連連看、手寫推導</td><td>學生直接在截圖塗鴉回傳，老師端畫廊大圖展示並可全螢幕放大</td></tr>
          <tr><td><strong>文字雲</strong></td><td>破冰聯想、關鍵字聚焦</td><td>即時收集全班關鍵字，高頻詞自動放大呈現在大螢幕</td></tr>
          <tr><td><strong>簡答</strong></td><td>開放式提問、反思回饋</td><td>文字卡片牆＋單卡放大＋<strong>Gemini AI 一鍵歸納核心觀點與迷思</strong></td></tr>
        </tbody>
      </table>
    </section>

    <!-- Chapter 5: Live Results & AI Summary -->
    <section class="chapter" id="ch-results">
      <span class="chapter-tag">第五章・即時回饋與講評</span>
      <h2>零遮擋收答、大畫面統計與 AI 全班歸納</h2>

      <h3>送出題目後預設不擋簡報（單列極簡收合工具列）</h3>
      <p>
        按「送出互動」後不會自動彈出大視窗遮住投影片。點擊工具列 <code>∨</code> 收合後，會縮成右下角一條清爽的單行膠囊（v0.4.3 起，收合狀態截圖出題後也會維持收合），即時顯示作答人數，等同學答完再一鍵展開結果。
      </p>

      <figure class="shot">
        <img src="{shots['s08']}" alt="單列極簡收合工具列" />
        <figcaption>圖 8｜派題中零遮擋畫面：右下角單行收合工具列即時顯示「已答 24/28・顯示結果」，不干擾學生閱讀題目</figcaption>
      </figure>

      <h3>選擇題即時長條圖與「同題再做一次」</h3>
      <figure class="shot">
        <img src="{shots['s09']}" alt="單選題即時統計長條圖" />
        <figcaption>圖 9｜點擊「顯示結果」展開高可讀性大畫面統計：支援一鍵揭曉正解、講評參考與「再做一次」前後輪對照</figcaption>
      </figure>

      <h3>簡答題文字卡片牆 ＋ Gemini AI 一鍵歸納</h3>
      <p>
        收到幾十份開放式回答時，按右上角 <strong>「✨ AI 歸納」</strong>，幾秒鐘就能把全班回答整理成「整體趨勢、核心觀點群組與比例、常見迷思提醒與現場講評切入點」，讓老師現場講評超省力。
      </p>

      <figure class="shot">
        <img src="{shots['s10']}" alt="簡答題卡片牆與 Gemini AI 歸納" />
        <figcaption>圖 10｜簡答題大畫面卡片牆＋Gemini AI 全班觀點即時歸納摘要</figcaption>
      </figure>
    </section>

    <!-- Chapter 6: Tools & Shortcuts -->
    <section class="chapter" id="ch-tools">
      <span class="chapter-tag">第六章・課堂小工具</span>
      <h2>倒數計時、隨機抽籤、螢幕畫筆與快捷鍵</h2>
      <p>
        底部工具列內建三款高頻教學輔助工具，全部都可以自由拖曳擺放，並支援全域快捷鍵一秒呼叫：
      </p>

      <figure class="shot">
        <img src="{shots['s11']}" alt="倒數計時器與隨機抽籤視窗" />
        <figcaption>圖 11｜左下角可拖曳倒數計時器（Alt+T）與隨機抽籤點名視窗（Alt+R，支援不重複模式與線上／名單切換）</figcaption>
      </figure>

      <table>
        <thead>
          <tr><th style="width:140px;">全域快捷鍵</th><th>功能說明</th></tr>
        </thead>
        <tbody>
          <tr><td><kbd>Alt + A</kbd></td><td>框選截圖出題（自動隱藏懸浮視窗，不留殘影）</td></tr>
          <tr><td><kbd>Alt + S</kbd></td><td>停止目前題目作答</td></tr>
          <tr><td><kbd>Alt + D</kbd></td><td>開啟／關閉全螢幕透明畫筆與螢光筆標註</td></tr>
          <tr><td><kbd>Alt + T</kbd></td><td>開啟／關閉倒數計時器（內建 30s / 1m / 3m / 5m 與提示音）</td></tr>
          <tr><td><kbd>Alt + R</kbd></td><td>開啟／關閉隨機抽籤點名視窗</td></tr>
          <tr><td><kbd>Alt + Q</kbd></td><td>顯示／隱藏右上角 QR Code 掃碼卡片</td></tr>
        </tbody>
      </table>
    </section>

    <!-- Chapter 7: Student Mobile View -->
    <section class="chapter" id="ch-student">
      <span class="chapter-tag">第七章・學生手機端體驗</span>
      <h2>手機掃碼即答，免裝 App、下課自動結束</h2>
      <p>
        學生用手機相機掃描投影幕 QR Code（4G/5G 行動網路皆可直連），系統會自動帶入 4 位數課堂代碼；輸入姓名即可進入課堂，所有題目皆附老師截圖且可點擊放大檢視。
      </p>

      <div class="phone-grid">
        <div class="phone-card">
          <img src="{shots['s12']}" alt="學生掃碼進入課堂" />
          <span class="phone-step">① 掃碼輸入姓名</span>
          <p>自動帶入課堂代碼 5826，填完姓名按「進入課堂」免註冊。</p>
        </div>
        <div class="phone-card">
          <img src="{shots['s13']}" alt="學生單選題作答畫面" />
          <span class="phone-step">② 單選／是非作答</span>
          <p>附老師簡報縮圖（可點放大），停止作答前可隨時修改答案。</p>
        </div>
        <div class="phone-card">
          <img src="{shots['s14']}" alt="學生圖上點選畫面" />
          <span class="phone-step">③ 圖上點選／手繪</span>
          <p>直接在手機截圖上點擊位置或塗鴉，即時疊回大螢幕。</p>
        </div>
        <div class="phone-card">
          <img src="{shots['s15']}" alt="下課囉本堂課已結束" />
          <span class="phone-step">④ 優雅下課通知</span>
          <p>老師結束上課或關程式時，手機自動顯示本堂課已結束。</p>
        </div>
      </div>
    </section>

    <!-- Chapter 8: Practical Tips & FAQ -->
    <section class="chapter" id="ch-faq">
      <span class="chapter-tag">第八章・實戰建議與 FAQ</span>
      <h2>大班使用建議與常見問題排解</h2>

      <div class="note">
        <strong>建議安全人數（v0.4.3）</strong>：單堂課建議 <strong>100 人以內</strong>。若為 80–100 人大班，建議提前 1–2 分鐘顯示 QR Code 讓同學陸續進場；「截圖手繪」題因回傳圖檔較大，大班建議採分組代表作答或於 50 人以內使用。
      </div>

      <div class="faq-item">
        <strong class="q">Q1：這套軟體需要架設資料庫或雲端伺服器嗎？</strong>
        <p>完全不需要！所有課堂互動與作答資料都只存在老師電腦當次的記憶體（RAM）中，下課關閉程式即自動清空，學生資料不外流；僅個人設定與 API Key 存於本機 <code>settings.json</code>。</p>
      </div>

      <div class="faq-item">
        <strong class="q">Q2：連續上兩節課，第二節重開課堂需要重新等公網預熱嗎？</strong>
        <p>不用！按下「結束上課」會發送下課通知、中斷舊學生連線並自動換發新 4 位數代碼，同時在背景保留已就緒的熱通道直到關閉整個程式，第二節按「開始上課」即可 <strong>0 秒秒開 QR Code</strong>。</p>
      </div>

      <div class="faq-item">
        <strong class="q">Q3：4G/5G 公開通道預熱等待較久，或教室無法連外部網路怎麼辦？</strong>
        <p>主畫面預熱滿 10 秒會顯示 <strong>「換新網址」</strong> 按鈕可手動重抽（滿 35 秒系統亦會自動重抽）；若師生都在同一間教室 Wi-Fi 下，可直接切換 QR 卡片左下角為 <strong>「區域網路」</strong> 模式。</p>
      </div>

      <div class="faq-item">
        <strong class="q">Q4：第一次點兩下 .exe 時 Windows 跳出 SmartScreen 警告怎麼辦？</strong>
        <p>因便攜版未購買商業程式碼簽章，屬 Windows 預設提醒；點選警告畫面中的 <strong>「其他資訊」</strong> → <strong>「仍要執行」</strong> 即可正常啟動。</p>
      </div>
    </section>

    <footer>
      SOIL Class v0.4.3 使用說明書・SOIL 互動教學工具・單檔離線版（支援瀏覽器直接閱讀與 Ctrl+P 匯出 PDF）
    </footer>
  </main>
</div>
</body>
</html>
"""

    OUT_HTML.write_text(html, encoding="utf-8")
    size_kb = OUT_HTML.stat().st_size / 1024.0
    print(f"Wrote {OUT_HTML.relative_to(ROOT)} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    build()
