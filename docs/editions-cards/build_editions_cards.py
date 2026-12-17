#!/usr/bin/env python3
"""Render 6 high-resolution SOIL Class Three-Edition highlight cards (2400x1350 PNG) with real screenshots and the official F3 Logo."""

import base64
import io
import os
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent.parent
SHOTS_DIR = ROOT / "docs" / "screenshots"
PLUS_DIR = SHOTS_DIR / "plus"
SVG_DIR = ROOT / "assets" / "badges" / "svg"
LOGO_PATH = ROOT / "assets" / "logo" / "soil-class-logo-horizontal.png"
OUT_DIR = ROOT / "docs" / "editions-cards"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def file_to_data_uri(path: Path, mime: str) -> str:
    b64 = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{b64}"


def png_to_uri(path: Path, max_w: int = 1600, crop_box: tuple[int, int, int, int] | None = None) -> str:
    im = Image.open(path)
    if crop_box is not None:
        im = im.crop(crop_box)
    if im.width > max_w:
        im = im.resize((max_w, int(round(im.height * max_w / im.width))), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, format="PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


COMMON_CSS = """
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1600px;
    height: 900px;
    overflow: hidden;
    font-family: "Microsoft JhengHei", "Noto Sans TC", "Segoe UI", sans-serif;
    color: #2E1F14;
    background: #FAF9F5;
    -webkit-font-smoothing: antialiased;
  }
  .card {
    width: 1600px;
    height: 900px;
    position: relative;
    padding: 36px 54px 34px;
    display: flex;
    flex-direction: column;
    background:
      radial-gradient(circle at 96% 8%, rgba(124, 179, 59, 0.14) 0%, rgba(124, 179, 59, 0) 36%),
      radial-gradient(circle at 4% 96%, rgba(14, 97, 53, 0.08) 0%, rgba(14, 97, 53, 0) 34%),
      #FAF9F5;
  }
  .top-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 14px;
    border-bottom: 1.5px solid #E6E3D8;
    margin-bottom: 18px;
    flex-shrink: 0;
  }
  .brand-left {
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .brand-left img {
    height: 44px;
    width: auto;
    display: block;
  }
  .brand-meta {
    font-size: 16.5px;
    font-weight: 800;
    color: #5A4F46;
    letter-spacing: 0.06em;
    border-left: 2px solid #D9D5C8;
    padding-left: 16px;
  }
  .top-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    background: #0E6135;
    color: #FFFFFF;
    font-size: 15.5px;
    font-weight: 800;
    padding: 8px 20px;
    border-radius: 999px;
    letter-spacing: 0.03em;
  }
  .top-pill.soft {
    background: #EEF6E3;
    color: #0E6135;
    border: 1.5px solid #CDE3B2;
  }
  .top-pill.accent {
    background: linear-gradient(135deg, #0E6135 0%, #589427 100%);
    color: #FFFFFF;
  }
  .header-block {
    margin-bottom: 16px;
    flex-shrink: 0;
  }
  h1.title {
    font-size: 36px;
    font-weight: 900;
    color: #0A4A28;
    line-height: 1.2;
    letter-spacing: -0.01em;
    margin-bottom: 6px;
  }
  p.subtitle {
    font-size: 18px;
    color: #5A4F46;
    line-height: 1.45;
  }
  .shot-frame {
    background: #FFFFFF;
    border: 1.5px solid #DFDCD0;
    border-radius: 16px;
    padding: 8px;
    box-shadow: 0 12px 28px rgba(46, 31, 20, 0.08);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .shot-frame img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    border-radius: 10px;
    background: #FFFFFF;
    min-height: 0;
  }
  .phone-frame {
    background: #231C16;
    border-radius: 28px;
    padding: 9px;
    box-shadow: 0 18px 38px rgba(46, 31, 20, 0.22);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }
  .phone-frame img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    border-radius: 20px;
  }
  .footer-strip {
    margin-top: 16px;
    background: #0A4A28;
    color: #FFFFFF;
    border-radius: 14px;
    padding: 13px 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 15.5px;
    font-weight: 600;
    flex-shrink: 0;
  }
  .footer-strip .hl {
    color: #B7EE7A;
    font-weight: 800;
  }
  .kbd {
    display: inline-block;
    background: #FFFFFF;
    color: #0E6135;
    border: 1.5px solid #CDE3B2;
    border-bottom-width: 2.5px;
    border-radius: 7px;
    padding: 0px 8px;
    font-family: Consolas, monospace;
    font-weight: 800;
    font-size: 0.88em;
    vertical-align: 1px;
  }
  .tag {
    display: inline-flex;
    align-items: center;
    background: #EEF6E3;
    color: #0E6135;
    border: 1px solid #CDE3B2;
    font-size: 13.5px;
    font-weight: 800;
    padding: 4px 11px;
    border-radius: 999px;
    white-space: nowrap;
  }
  .tag.warm {
    background: #F3F1EA;
    color: #2E1F14;
    border-color: #DFDCD0;
  }
  .tag.dark {
    background: #0E6135;
    color: #FFFFFF;
    border-color: #0E6135;
  }
"""


def wrap_card(body_html: str, extra_css: str = "") -> str:
    return f"""<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8" />
<style>{COMMON_CSS}\n{extra_css}</style>
</head>
<body>
{body_html}
</body>
</html>"""


def build_cards_html(logo: str, shots: dict[str, str], svgs: list[tuple[str, str]]) -> list[tuple[str, str]]:
    cards: list[tuple[str, str]] = []

    # ==================================================================
    # CARD 01: Three-Edition Overview & 1-Second Selector
    # ==================================================================
    c1_css = """
      .ed-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 22px;
        flex: 1;
        min-height: 0;
      }
      .ed-col {
        background: #FFFFFF;
        border: 1.8px solid #E2DFD3;
        border-radius: 22px;
        padding: 20px 22px 18px;
        display: flex;
        flex-direction: column;
        box-shadow: 0 12px 30px rgba(46, 31, 20, 0.06);
        min-height: 0;
      }
      .ed-col.featured {
        border-color: #7CB33B;
        background: linear-gradient(180deg, #F8FCF3 0%, #FFFFFF 36%);
        box-shadow: 0 16px 36px rgba(14, 97, 53, 0.12);
      }
      .ed-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 10px;
      }
      .ed-num {
        font-size: 14px;
        font-weight: 800;
        color: #0E6135;
        background: #EEF6E3;
        border: 1px solid #CDE3B2;
        padding: 4px 12px;
        border-radius: 999px;
      }
      .ed-ver {
        font-family: Consolas, monospace;
        font-size: 14.5px;
        font-weight: 800;
        color: #5A4F46;
        background: #F3F1EA;
        padding: 4px 10px;
        border-radius: 8px;
      }
      .ed-title {
        font-size: 27px;
        font-weight: 900;
        color: #0A4A28;
        margin-bottom: 4px;
      }
      .ed-sub {
        font-size: 15.5px;
        font-weight: 700;
        color: #5A4F46;
        margin-bottom: 12px;
      }
      .ed-shot {
        height: 220px;
        background: #F6F5F0;
        border: 1.2px solid #E6E3D8;
        border-radius: 13px;
        padding: 5px;
        margin-bottom: 14px;
        overflow: hidden;
        flex-shrink: 0;
      }
      .ed-shot img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        border-radius: 8px;
        display: block;
      }
      .ed-scale {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 12px;
      }
      .ed-list {
        list-style: none;
        display: flex;
        flex-direction: column;
        gap: 8px;
        font-size: 15.5px;
        line-height: 1.42;
        color: #2E1F14;
      }
      .ed-list li {
        padding-left: 20px;
        position: relative;
      }
      .ed-list li::before {
        content: "●";
        color: #7CB33B;
        position: absolute;
        left: 0;
        top: 0;
        font-size: 13px;
      }
      .ed-list strong {
        color: #0A4A28;
      }
      .ed-best {
        margin-top: auto;
        padding-top: 10px;
        border-top: 1px dashed #DFDCD0;
        font-size: 14px;
        font-weight: 800;
        color: #0E6135;
      }
    """
    c1 = f"""
    <div class="card">
      <div class="top-bar">
        <div class="brand-left">
          <img src="{logo}" alt="SOIL Class" />
          <span class="brand-meta">三大版本亮點指南 01 / 06</span>
        </div>
        <span class="top-pill accent">三版正式定案・教學研究完全免費</span>
      </div>
      <div class="header-block">
        <h1 class="title">SOIL Class 三大版本總覽：一秒選對最適合的課堂工具</h1>
        <p class="subtitle">共同核心：免綁簡報 <span class="kbd">Alt+A</span> 截圖即出題 × 7 大題型 × Gemini AI 辨識彙整 × 學生掃碼免裝 App</p>
      </div>
      <div class="ed-grid">
        <div class="ed-col">
          <div class="ed-head">
            <span class="ed-num">版本一・最輕量</span>
            <span class="ed-ver">v0.4.7</span>
          </div>
          <div class="ed-title">小班本機版</div>
          <div class="ed-sub">免帳號・免資料庫・點兩下即開講</div>
          <div class="ed-shot"><img src="{shots['s04']}" alt="小班本機版實機畫面" /></div>
          <div class="ed-scale">
            <span class="tag">≤ 100 人實測零失敗</span>
            <span class="tag warm">單檔免安裝 .exe</span>
          </div>
          <ul class="ed-list">
            <li><strong>零雲端門檻</strong>：本機伺服器＋雙通道（Cloudflare / Pinggy）自動連線。</li>
            <li><strong>底圖極致瘦身</strong>：截圖底圖壓至 44 KB，小頻寬一樣順暢。</li>
            <li><strong>完整七大題型</strong>：含點圖、手繪、文字雲與 AI 觀點彙整。</li>
          </ul>
          <div class="ed-best">👉 最適合：10–100 人一般班級、研習工作坊、想零設定立刻體驗</div>
        </div>

        <div class="ed-col">
          <div class="ed-head">
            <span class="ed-num">版本二・純互動大班</span>
            <span class="ed-ver">v0.6.2</span>
          </div>
          <div class="ed-title">大班雲端版</div>
          <div class="ed-sub">教師自有免費雲端・300 人純互動零干擾</div>
          <div class="ed-shot"><img src="{shots['s09']}" alt="大班雲端版即時統計畫面" /></div>
          <div class="ed-scale">
            <span class="tag">300 人零失敗實測</span>
            <span class="tag warm">免費額度 &lt; 1%</span>
          </div>
          <ul class="ed-list">
            <li><strong>Supabase 一鍵部署</strong>：教師用自己免費帳號 3 分鐘完成建置。</li>
            <li><strong>專注純粹互動</strong>：沒有分數或彈幕干擾，畫面最乾淨清爽。</li>
            <li><strong>資料完全自主</strong>：課後一鍵清空雲端，無個資外洩疑慮。</li>
          </ul>
          <div class="ed-best">👉 最適合：100–300 人大學階梯教室、全校講座、大型論壇</div>
        </div>

        <div class="ed-col featured">
          <div class="ed-head">
            <span class="ed-num">版本三・完全體</span>
            <span class="ed-ver">v0.7.1</span>
          </div>
          <div class="ed-title">雲端加分版</div>
          <div class="ed-sub">彈幕 × 課堂看板 × 逐字稿字幕 × 三檔封存</div>
          <div class="ed-shot"><img src="{shots['p02']}" alt="雲端加分版全螢幕匿名彈幕畫面" /></div>
          <div class="ed-scale">
            <span class="tag dark">8 軌道彈幕＋課堂看板</span>
            <span class="tag">逐字稿／5 語字幕</span>
          </div>
          <ul class="ed-list">
            <li><strong>彈幕＋課堂看板</strong>：<span class="kbd">Alt+B</span> 飛越螢幕、<span class="kbd">Alt+L</span> 看板計分／獎章／AI 盲評。</li>
            <li><strong>逐字稿與 5 語字幕</strong>：<span class="kbd">Alt+N</span> 靜默逐字稿、<span class="kbd">Alt+C</span> 即時翻譯＋自動短網址。</li>
            <li><strong>下課三檔自動清雲端</strong>：匯出 6～7 分頁 .xlsx＋離線 .html＋.md 逐字稿。</li>
          </ul>
          <div class="ed-best">👉 最適合：需平時參與成績、鼓勵提問互動與課後教學留檔的課堂</div>
        </div>
      </div>
      <div class="footer-strip">
        <div><span class="hl">✦ 官方版本定案：</span>目前就專心維護此三版，穩定純粹不膨脹</div>
        <div><span class="hl">✦ 專屬進階需求：</span>歡迎將開源 Repo 交給自己的 AI Agent 自由客製</div>
      </div>
    </div>
    """
    cards.append(("editions-01-overview.png", wrap_card(c1, c1_css)))

    # ==================================================================
    # CARD 02: Edition 1 - Small Class Local v0.4.7
    # ==================================================================
    c2_css = """
      .body-grid {
        display: grid;
        grid-template-columns: 500px 1fr;
        gap: 26px;
        flex: 1;
        min-height: 0;
      }
      .feat-stack {
        display: flex;
        flex-direction: column;
        gap: 13px;
        min-height: 0;
      }
      .feat-card {
        background: #FFFFFF;
        border: 1.5px solid #E6E3D8;
        border-left: 5px solid #0E6135;
        border-radius: 15px;
        padding: 15px 18px;
        box-shadow: 0 6px 18px rgba(46, 31, 20, 0.04);
      }
      .feat-card h3 {
        font-size: 19px;
        font-weight: 900;
        color: #0A4A28;
        margin-bottom: 5px;
      }
      .feat-card p {
        font-size: 15.2px;
        color: #4A3E36;
        line-height: 1.48;
      }
      .shots-col {
        display: flex;
        flex-direction: column;
        gap: 14px;
        min-height: 0;
      }
      .shot-main {
        flex: 1.25;
        position: relative;
        min-height: 0;
      }
      .shot-row {
        flex: 1;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 14px;
        min-height: 0;
      }
      .cap {
        margin-top: 6px;
        font-size: 13.5px;
        font-weight: 800;
        color: #0E6135;
        text-align: center;
        flex-shrink: 0;
      }
      .pill-overlay {
        position: absolute;
        top: 18px;
        left: 18px;
        background: rgba(10, 74, 40, 0.92);
        color: #FFFFFF;
        font-size: 14px;
        font-weight: 800;
        padding: 6px 14px;
        border-radius: 999px;
        box-shadow: 0 6px 14px rgba(0, 0, 0, 0.22);
      }
    """
    c2 = f"""
    <div class="card">
      <div class="top-bar">
        <div class="brand-left">
          <img src="{logo}" alt="SOIL Class" />
          <span class="brand-meta">三大版本亮點指南 02 / 06</span>
        </div>
        <span class="top-pill">版本一｜小班本機版 v0.4.7</span>
      </div>
      <div class="header-block">
        <h1 class="title">零雲端門檻！下載單一 .exe 點兩下，30 秒開班互動</h1>
        <p class="subtitle">不需申請任何資料庫帳號，靠筆電本機＋雙公網穿透通道即可支援百人教室即時作答</p>
      </div>
      <div class="body-grid">
        <div class="feat-stack">
          <div class="feat-card">
            <h3>1. 免安裝、免資料庫、零帳號</h3>
            <p>隨身碟帶著走！內建本機伺服器與本地 JSON 儲存，開機點兩下立刻產生課堂 QR Code，所有作答紀錄直接留在老師電腦。</p>
          </div>
          <div class="feat-card">
            <h3>2. 雙通道備援 × 44 KB 極致瘦身</h3>
            <p>內建 Cloudflare Quick Tunnel，若校園防火牆阻擋可一鍵改切 Pinggy；截圖底圖自動轉為約 44 KB WebP，實測 100 人同時掃碼零失敗。</p>
          </div>
          <div class="feat-card">
            <h3>3. 全透明懸浮，真正零遮擋</h3>
            <p>不綁 PowerPoint——Word、PDF、網頁與雙螢幕皆支援；待機自動收合為右下角迷你按鈕，滑鼠直接穿透操作簡報。</p>
          </div>
          <div class="feat-card">
            <h3>4. 截圖即出題 × 完整七大題型</h3>
            <p>按 <span class="kbd">Alt+A</span> 框選畫面即可由 Gemini AI 判讀出題（免填金鑰也能手動發圖），涵蓋是非、單多選、點圖、手繪、文字雲與 AI 彙整簡答。</p>
          </div>
        </div>

        <div class="shots-col">
          <div class="shot-frame shot-main">
            <img src="{shots['s05']}" alt="Alt+A 框選截圖出題" />
            <div class="pill-overlay">實機畫面｜Alt+A 框選任一教材直接送出互動</div>
          </div>
          <div class="shot-row">
            <div class="shot-frame">
              <img src="{shots['s08']}" alt="收合待機不遮擋投影片" />
              <div class="cap">待機自動收合右下角・簡報畫面 100% 完整</div>
            </div>
            <div class="shot-frame">
              <img src="{shots['s16']}" alt="即時文字雲與 AI 觀點彙整" />
              <div class="cap">七大題型全支援・即時文字雲與 AI 重點彙整</div>
            </div>
          </div>
        </div>
      </div>
      <div class="footer-strip">
        <div><span class="hl">✦ 推薦情境：</span>10–100 人一般課程、教師研習、外出演講（免依賴額外帳號）</div>
        <div><span class="hl">✦ 交付檔名：</span>SOIL-Class-Portable-0.4.7.exe</div>
      </div>
    </div>
    """
    cards.append(("editions-02-small-v047.png", wrap_card(c2, c2_css)))

    # ==================================================================
    # CARD 03: Edition 2 - Large Class Cloud v0.6.2
    # ==================================================================
    c3_css = """
      .body-grid {
        display: grid;
        grid-template-columns: 500px 1fr;
        gap: 26px;
        flex: 1;
        min-height: 0;
      }
      .left-shot {
        display: flex;
        flex-direction: column;
        min-height: 0;
      }
      .left-shot .shot-frame {
        flex: 1;
        min-height: 0;
      }
      .left-cap {
        margin-top: 8px;
        background: #EEF6E3;
        border: 1px solid #CDE3B2;
        border-radius: 12px;
        padding: 10px 14px;
        font-size: 14px;
        font-weight: 700;
        color: #0A4A28;
        line-height: 1.45;
        flex-shrink: 0;
      }
      .right-col {
        display: flex;
        flex-direction: column;
        gap: 14px;
        min-height: 0;
      }
      .metrics-row {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 14px;
        flex-shrink: 0;
      }
      .metric-box {
        background: #FFFFFF;
        border: 1.5px solid #E2DFD3;
        border-radius: 16px;
        padding: 14px 16px;
        text-align: center;
      }
      .metric-box .num {
        font-size: 30px;
        font-weight: 900;
        color: #0E6135;
        line-height: 1.1;
      }
      .metric-box .lbl {
        margin-top: 4px;
        font-size: 14.5px;
        font-weight: 800;
        color: #5A4F46;
      }
      .pair-shots {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 14px;
        flex: 1;
        min-height: 0;
      }
      .pair-shots .cap {
        margin-top: 6px;
        font-size: 14px;
        font-weight: 800;
        color: #0E6135;
        text-align: center;
        flex-shrink: 0;
      }
      .callout-box {
        background: #FFFFFF;
        border: 1.5px solid #CDE3B2;
        border-left: 6px solid #7CB33B;
        border-radius: 16px;
        padding: 16px 20px;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px 24px;
        flex-shrink: 0;
      }
      .callout-item strong {
        display: block;
        font-size: 16.5px;
        color: #0A4A28;
        margin-bottom: 3px;
      }
      .callout-item span {
        font-size: 14.5px;
        color: #4A3E36;
        line-height: 1.42;
      }
    """
    c3 = f"""
    <div class="card">
      <div class="top-bar">
        <div class="brand-left">
          <img src="{logo}" alt="SOIL Class" />
          <span class="brand-meta">三大版本亮點指南 03 / 06</span>
        </div>
        <span class="top-pill">版本二｜大班雲端版 v0.6.2</span>
      </div>
      <div class="header-block">
        <h1 class="title">純互動、高併發：300 人同時交卷零失敗，免費額度不到 1%</h1>
        <p class="subtitle">專為大型課堂與演講設計——只留最純粹的 7 大題型與 AI 彙整，將高流量的壓力交給教師自有 Supabase 雲端</p>
      </div>
      <div class="body-grid">
        <div class="left-shot">
          <div class="shot-frame">
            <img src="{shots['p00_crop']}" alt="Supabase 一鍵部署介面" />
          </div>
          <div class="left-cap">
            實機畫面｜內建「一鍵部署」精靈：貼上 Supabase 短效權杖即自動建表與部署 Edge Function（權杖絕不存檔，用完可立即撤銷）。
          </div>
        </div>

        <div class="right-col">
          <div class="metrics-row">
            <div class="metric-box">
              <div class="num">300 人</div>
              <div class="lbl">同時作答實測 0% 失敗</div>
            </div>
            <div class="metric-box">
              <div class="num">&lt; 1%</div>
              <div class="lbl">Supabase 免費額度實耗</div>
            </div>
            <div class="metric-box">
              <div class="num">0 干擾</div>
              <div class="lbl">無彈幕、無計分最清爽</div>
            </div>
          </div>

          <div class="pair-shots">
            <div class="shot-frame">
              <img src="{shots['s09']}" alt="300 人選擇題即時長條圖" />
              <div class="cap">數百人同時交卷・長條圖毫秒更新</div>
            </div>
            <div class="shot-frame">
              <img src="{shots['s10']}" alt="簡答題 AI 觀點自動彙整" />
              <div class="cap">海量簡答交給 AI 自動收斂亮點與迷思</div>
            </div>
          </div>

          <div class="callout-box">
            <div class="callout-item">
              <strong>🔐 資料 100% 在老師名下</strong>
              <span>不經第三方商業主機，連上自己的免費 Supabase 專案，課後一鍵清空雲端零殘留。</span>
            </div>
            <div class="callout-item">
              <strong>🧳 換教室只需貼上網址＋授權碼</strong>
              <span>只需初次部署一次，之後帶免安裝主程式到任何電腦，填上網址與教師授權碼立刻開講。</span>
            </div>
          </div>
        </div>
      </div>
      <div class="footer-strip">
        <div><span class="hl">✦ 推薦情境：</span>100–300 人階梯教室、大型演講、不想被分數與彈幕分散注意力的課堂</div>
        <div><span class="hl">✦ 交付套組：</span>SOIL-Class-Teacher-Kit-0.6.2.zip</div>
      </div>
    </div>
    """
    cards.append(("editions-03-large-v062.png", wrap_card(c3, c3_css)))

    # ==================================================================
    # CARD 04: Edition 3 - Plus v0.7.1 Part 1 (Danmaku + Classroom Board + Low-key Scoring + Presence)
    # ==================================================================
    c4_css = """
      .plus-grid {
        display: grid;
        grid-template-columns: 600px 1fr;
        gap: 20px;
        flex: 1;
        min-height: 0;
      }
      .danmaku-col {
        display: flex;
        flex-direction: column;
        gap: 14px;
        min-height: 0;
      }
      .danmaku-shot {
        flex: 1.25;
        min-height: 0;
        position: relative;
      }
      .pill-overlay {
        position: absolute;
        top: 16px;
        left: 16px;
        background: rgba(10, 74, 40, 0.92);
        color: #FFFFFF;
        font-size: 13.5px;
        font-weight: 800;
        padding: 5px 13px;
        border-radius: 999px;
      }
      .danmaku-notes {
        background: #FFFFFF;
        border: 1.5px solid #CDE3B2;
        border-left: 5px solid #0E6135;
        border-radius: 16px;
        padding: 15px 18px;
        display: flex;
        flex-direction: column;
        gap: 9px;
        flex-shrink: 0;
      }
      .danmaku-notes h3 {
        font-size: 18px;
        font-weight: 900;
        color: #0A4A28;
      }
      .danmaku-notes p {
        font-size: 14.8px;
        color: #3E332B;
        line-height: 1.46;
      }
      .danmaku-notes strong { color: #0A4A28; }
      .trio-panels {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 14px;
        min-height: 0;
      }
      .p-card {
        background: #FFFFFF;
        border: 1.5px solid #DFDCD0;
        border-radius: 18px;
        padding: 9px 10px 11px;
        display: flex;
        flex-direction: column;
        box-shadow: 0 10px 24px rgba(46, 31, 20, 0.06);
        min-height: 0;
      }
      .p-img {
        flex: 1;
        min-height: 0;
        border-radius: 11px;
        overflow: hidden;
        background: #FFFFFF;
        border: 1px solid #EAE7DC;
      }
      .p-img img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        display: block;
      }
      .p-meta {
        margin-top: 9px;
        display: flex;
        flex-direction: column;
        gap: 5px;
        flex-shrink: 0;
      }
      .p-badge {
        align-self: flex-start;
        background: #0E6135;
        color: #FFFFFF;
        font-size: 13px;
        font-weight: 800;
        padding: 3px 10px;
        border-radius: 999px;
      }
      .p-badge.soft {
        background: #EEF6E3;
        color: #0E6135;
        border: 1px solid #CDE3B2;
      }
      .p-text {
        font-size: 13.8px;
        color: #2E1F14;
        line-height: 1.38;
      }
      .p-text strong { color: #0A4A28; }
    """
    c4 = f"""
    <div class="card">
      <div class="top-bar">
        <div class="brand-left">
          <img src="{logo}" alt="SOIL Class" />
          <span class="brand-meta">三大版本亮點指南 04 / 06</span>
        </div>
        <span class="top-pill accent">版本三｜雲端加分版 v0.7.1（彈幕・課堂看板・逐字稿字幕）</span>
      </div>
      <div class="header-block">
        <h1 class="title">全螢幕匿名彈幕 × 課堂看板計分 × 逐字稿／5 語翻譯字幕</h1>
        <p class="subtitle">延續大班版 300 人雲端穩定度，專為「炒熱發問氣氛、留存平時加分、同步逐字稿字幕」的課堂打造</p>
      </div>
      <div class="plus-grid">
        <div class="danmaku-col">
          <div class="shot-frame danmaku-shot">
            <img src="{shots['p02']}" alt="8 軌道全螢幕匿名彈幕" />
            <div class="pill-overlay">Alt+B｜8 軌道全螢幕匿名彈幕（v0.7.1 升級極簡純圖示 Dock）</div>
          </div>
          <div class="danmaku-notes">
            <h3>💬 匿名彈幕 × 本機雙引擎逐字稿與 5 語字幕</h3>
            <p><strong>8 軌道匿名彈幕＋AI 盲評</strong>：投影片畫面上永遠匿名，<span class="kbd">Alt+B</span> 一鍵開關；簡答與文字雲背景自動 AI 品質盲評 <strong>+0/+1/+3</strong>。</p>
            <p><strong>v0.7.1 逐字稿與翻譯字幕</strong>：<span class="kbd">Alt+N</span> 背景靜默逐字稿、<span class="kbd">Alt+C</span> 底端單列 5 語翻譯字幕（繁中/英/日/越/泰），資料全留本機。</p>
          </div>
        </div>

        <div class="trio-panels">
          <div class="p-card">
            <div class="p-img"><img src="{shots['p03_panel']}" alt="課堂看板與完整彈幕放大展示" /></div>
            <div class="p-meta">
              <span class="p-badge">Alt+L 課堂看板・彈幕</span>
              <div class="p-text"><strong>搜尋＋全螢幕放大展示</strong>：完整留存每則發言，老師可一鍵送出 <strong>+2 / +5</strong> 鼓勵。</div>
            </div>
          </div>

          <div class="p-card">
            <div class="p-img"><img src="{shots['p04_panel']}" alt="低調計分與 4 成就獎章" /></div>
            <div class="p-meta">
              <span class="p-badge soft">低調計分・不列排名</span>
              <div class="p-text"><strong>依姓名排序＋4 獎章</strong>：免除排行壓力，含自動積分與手動 <strong>+1/+2/+5/-1</strong>。</div>
            </div>
          </div>

          <div class="p-card">
            <div class="p-img"><img src="{shots['p05_panel']}" alt="在線檢視與離開畫面偵測" /></div>
            <div class="p-meta">
              <span class="p-badge soft">離開畫面・絕不扣分</span>
              <div class="p-text"><strong>即時辨識切頁狀態</strong>：標示切出畫面的學生與時長，僅供關懷與點名參考。</div>
            </div>
          </div>
        </div>
      </div>
      <div class="footer-strip">
        <div><span class="hl">✦ 溫和設計哲學：</span>所有加分與彈幕皆可一鍵暫停／關閉，讓互動服務教學而非喧賓奪主</div>
        <div><span class="hl">✦ 4 大獎章：</span>🏅全勤參與 · ⚡手快搶答 · 🎯精準作答 · 💬熱心發問</div>
      </div>
    </div>
    """
    cards.append(("editions-04-plus-danmaku-score.png", wrap_card(c4, c4_css)))

    # ==================================================================
    # CARD 05: Edition 3 - Plus v0.7.1 Part 2 (End-of-Class 3-File Archive + Short URL + Student Mobile)
    # ==================================================================
    c5_css = """
      .split-grid {
        display: grid;
        grid-template-columns: 1fr 330px;
        gap: 28px;
        flex: 1;
        min-height: 0;
      }
      .left-col {
        display: flex;
        flex-direction: column;
        gap: 14px;
        min-height: 0;
      }
      .archive-main {
        flex: 1.25;
        min-height: 0;
        position: relative;
      }
      .pill-overlay {
        position: absolute;
        top: 16px;
        left: 16px;
        background: rgba(10, 74, 40, 0.92);
        color: #FFFFFF;
        font-size: 14px;
        font-weight: 800;
        padding: 6px 14px;
        border-radius: 999px;
      }
      .bottom-row {
        flex: 0.9;
        display: grid;
        grid-template-columns: 1.15fr 1fr;
        gap: 14px;
        min-height: 0;
      }
      .recovery-shot .cap {
        margin-top: 6px;
        font-size: 13.5px;
        font-weight: 800;
        color: #0E6135;
        text-align: center;
        flex-shrink: 0;
      }
      .spec-list {
        background: #FFFFFF;
        border: 1.5px solid #E2DFD3;
        border-radius: 16px;
        padding: 15px 18px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 8px;
      }
      .spec-item strong {
        display: block;
        font-size: 16px;
        color: #0A4A28;
        margin-bottom: 2px;
      }
      .spec-item span {
        font-size: 14px;
        color: #4A3E36;
        line-height: 1.38;
      }
      .right-phone-col {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
        min-height: 0;
      }
      .phone-wrap {
        flex: 1;
        width: 266px;
        min-height: 0;
      }
      .phone-notes {
        width: 100%;
        background: #FFFFFF;
        border: 1.5px solid #CDE3B2;
        border-radius: 14px;
        padding: 11px 14px;
        display: flex;
        flex-direction: column;
        gap: 5px;
        font-size: 13.8px;
        font-weight: 700;
        color: #2E1F14;
        flex-shrink: 0;
      }
      .phone-notes span::before {
        content: "✓ ";
        color: #0E6135;
        font-weight: 900;
      }
    """
    c5 = f"""
    <div class="card">
      <div class="top-bar">
        <div class="brand-left">
          <img src="{logo}" alt="SOIL Class" />
          <span class="brand-meta">三大版本亮點指南 05 / 06</span>
        </div>
        <span class="top-pill accent">版本三｜雲端加分版 v0.7.1（三檔封存・短網址・學生端）</span>
      </div>
      <div class="header-block">
        <h1 class="title">下課三檔落地封存自動清雲端 × 開課自動短網址與學生端</h1>
        <p class="subtitle">完整保留成績明細、離線精華回顧與課堂逐字稿 .md，同時確保免費 Supabase 資料庫永遠輕量</p>
      </div>
      <div class="split-grid">
        <div class="left-col">
          <div class="shot-frame archive-main">
            <img src="{shots['p06']}" alt="下課三檔封存並自動清理雲端視窗" />
            <div class="pill-overlay">實機畫面｜下課一鍵匯出 .xlsx ＋ 離線回顧 .html ＋ 逐字稿 .md，確認落盤才清雲端</div>
          </div>
          <div class="bottom-row">
            <div class="shot-frame recovery-shot">
              <img src="{shots['p01_crop']}" alt="課堂中斷自動補救提醒卡片" />
              <div class="cap">防呆補救機制｜誤關或斷電，下次開啟自動提示補下載並清雲端</div>
            </div>
            <div class="spec-list">
              <div class="spec-item">
                <strong>📊 6～7 分頁專業 Excel (.xlsx)</strong>
                <span>含課堂總覽、學生加分獎章、各題作答、文字雲、彈幕、AI 盲評，有錄音再附第 7 分頁「課堂逐字稿」。</span>
              </div>
              <div class="spec-item">
                <strong>🌐 離線回顧 (.html) ＋ 純文字逐字稿 (.md)</strong>
                <span>單檔 .html 內嵌截圖與手繪免連網重溫；獨立 .md 逐字稿穿插出題時間軸，直接貼入 NotebookLM／Word。</span>
              </div>
              <div class="spec-item">
                <strong>🧹 確認寫入才清雲端（兼顧免費 &lt; 1%）</strong>
                <span>檔案未成功落地絕不誤刪，開課再附免註冊自動短網址（is.gd／tinyurl.com）方便筆電手打入班。</span>
              </div>
            </div>
          </div>
        </div>

        <div class="right-phone-col">
          <div class="phone-frame phone-wrap">
            <img src="{shots['p07']}" alt="雲端加分版學生手機端實機畫面" />
          </div>
          <div class="phone-notes">
            <span>掃碼或短網址入班、免裝 App</span>
            <span>個人積分與獎章僅學生自己可見</span>
            <span>底部隨時發匿名彈幕、切頁不扣分</span>
          </div>
        </div>
      </div>
      <div class="footer-strip">
        <div><span class="hl">✦ 一鍵完成課後整理：</span>成績登錄開 .xlsx、歷程留 .html、講述整理貼 .md</div>
        <div><span class="hl">✦ 交付檔名：</span>SOIL-Class-Plus-Portable-0.7.1.exe</div>
      </div>
    </div>
    """
    cards.append(("editions-05-plus-archive-mobile.png", wrap_card(c5, c5_css)))

    # ==================================================================
    # CARD 06: 3 Editions Finalized + PPT Add-in + AI Agent DIY Customization
    # ==================================================================
    badge_html = "".join(
        f'<div class="svg-chip"><img src="{uri}" alt="{name}" /></div>'
        for name, uri in svgs
    )
    c6_css = """
      .diy-grid {
        display: grid;
        grid-template-columns: 650px 1fr;
        gap: 26px;
        flex: 1;
        min-height: 0;
      }
      .left-col {
        display: flex;
        flex-direction: column;
        gap: 14px;
        min-height: 0;
      }
      .ppt-box {
        flex: 1.05;
        min-height: 0;
      }
      .ppt-box .cap {
        margin-top: 6px;
        font-size: 13.5px;
        font-weight: 800;
        color: #0E6135;
        text-align: center;
        flex-shrink: 0;
      }
      .svg-strip {
        background: #FFFFFF;
        border: 1.5px solid #E2DFD3;
        border-radius: 14px;
        padding: 10px 14px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-shrink: 0;
      }
      .svg-chip {
        flex: 1;
        height: 44px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #FAF9F5;
        border: 1px solid #EAE7DC;
        border-radius: 10px;
        padding: 4px 6px;
      }
      .svg-chip img {
        max-height: 32px;
        max-width: 100%;
        object-fit: contain;
      }
      .stance-box {
        background: #EEF6E3;
        border: 1.5px solid #CDE3B2;
        border-radius: 16px;
        padding: 15px 18px;
        flex-shrink: 0;
      }
      .stance-box h3 {
        font-size: 18px;
        font-weight: 900;
        color: #0A4A28;
        margin-bottom: 5px;
      }
      .stance-box p {
        font-size: 14.8px;
        color: #2E1F14;
        line-height: 1.48;
      }
      .right-col {
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-height: 0;
      }
      .agent-head {
        font-size: 20px;
        font-weight: 900;
        color: #0A4A28;
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
      }
      .agent-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
        flex: 1;
        min-height: 0;
      }
      .agent-card {
        background: #FFFFFF;
        border: 1.5px solid #E2DFD3;
        border-top: 4px solid #7CB33B;
        border-radius: 16px;
        padding: 15px 16px;
        display: flex;
        flex-direction: column;
        justify-content: center;
        box-shadow: 0 8px 20px rgba(46, 31, 20, 0.04);
      }
      .agent-card h4 {
        font-size: 17.5px;
        font-weight: 900;
        color: #0A4A28;
        margin-bottom: 6px;
      }
      .agent-card p {
        font-size: 14.5px;
        color: #4A3E36;
        line-height: 1.45;
      }
      .license-box {
        background: #FFFFFF;
        border: 1.5px solid #DFDCD0;
        border-left: 5px solid #0E6135;
        border-radius: 14px;
        padding: 13px 16px;
        font-size: 14.2px;
        color: #4A3E36;
        line-height: 1.48;
        flex-shrink: 0;
      }
      .license-box strong { color: #0A4A28; }
    """
    c6 = f"""
    <div class="card">
      <div class="top-bar">
        <div class="brand-left">
          <img src="{logo}" alt="SOIL Class" />
          <span class="brand-meta">三大版本亮點指南 06 / 06</span>
        </div>
        <span class="top-pill soft">三版定案 × PPT 外掛 × AI Agent 自主改裝</span>
      </div>
      <div class="header-block">
        <h1 class="title">官方就維護這三版——其餘專屬需求，請你的 AI Agent 動手改！</h1>
        <p class="subtitle">完整原始碼已開源於 GitHub，搭配三版通用的 PowerPoint 標章外掛，開箱即用也能無限延伸</p>
      </div>
      <div class="diy-grid">
        <div class="left-col">
          <div class="shot-frame ppt-box">
            <img src="{shots['s01']}" alt="Windows PowerPoint SOIL Class 標章外掛" />
            <div class="cap">三版通用加值｜Windows PowerPoint 標章增益集（一鍵插入去背低彩度 SVG 題型標章）</div>
          </div>
          <div class="svg-strip" title="七大題型極簡去背 SVG 標章">
            {badge_html}
          </div>
          <div class="stance-box">
            <h3>📌 為什麼目前只正式維護這三個版本？</h3>
            <p>小班免雲端、大班純互動、以及彈幕加分封存已涵蓋絕大多數教學現場。與其不斷堆疊複雜設定拖慢系統，我們選擇將三版打磨穩定並完整開源，把客製化的自由直接交回老師與 AI Agent 手上。</p>
          </div>
        </div>

        <div class="right-col">
          <div class="agent-head">🤖 帶著開源 Repo，直接請 AI Agent 幫你客製：</div>
          <div class="agent-grid">
            <div class="agent-card">
              <h4>🍎 編譯 macOS / Linux 版</h4>
              <p>請 Agent 依專案結構調整 Electron 打包與螢幕錄製權限設定，直接為自己的 Mac 產出原生應用。</p>
            </div>
            <div class="agent-card">
              <h4>⚖️ 調整計分與專屬獎章</h4>
              <p>客製早鳥加分、答題權重、AI 評分標準與 Prompt，或換上符合班級特色的創意稱號徽章。</p>
            </div>
            <div class="agent-card">
              <h4>📊 對接學校 Excel 欄位</h4>
              <p>修改下課匯出的 .xlsx 報表欄位順序與學號配對規則，一鍵匯入校務成績系統免手工複製。</p>
            </div>
            <div class="agent-card">
              <h4>🎨 換校徽、配色或增新題型</h4>
              <p>替換系所 Logo、視覺色系、新增專屬互動題型，或串接單位內部的自建 API 與資料庫。</p>
            </div>
          </div>
          <div class="license-box">
            <strong>授權說明（教學友善）：</strong>各級學校課堂教學、學術研究、非營利研習、受邀演講工作坊實務操作（含一般講師費）與教學推廣影片（含平台分潤）皆<strong>免費使用</strong>；商業販售、白牌包裝或機構商業導入請聯繫作者<strong>李俊儀</strong>取得書面授權。
          </div>
        </div>
      </div>
      <div class="footer-strip">
        <div><span class="hl">✦ GitHub 開源首頁與最新版下載：</span>https://github.com/chunyifish/SOIL-Class</div>
        <div><span class="hl">✦ 作者：</span>李俊儀（SOIL Class）</div>
      </div>
    </div>
    """
    cards.append(("editions-06-agent-diy.png", wrap_card(c6, c6_css)))

    return cards


def build_gallery_html(card_files: list[str], logo_uri: str) -> str:
    titles = [
        "01｜三大版本總覽與一秒選版指南",
        "02｜版本一：小班本機版 v0.4.7（免資料庫點兩下開講）",
        "03｜版本二：大班雲端版 v0.6.2（300 人純互動零失敗）",
        "04｜版本三：雲端加分版 v0.7.1（上）全螢幕匿名彈幕 × 課堂看板計分 × 逐字稿／5 語翻譯字幕",
        "05｜版本三：雲端加分版 v0.7.1（下）下課三檔封存自動清雲端 × 開課短網址 × 學生手機端",
        "06｜三版正式定案 × PowerPoint 標章外掛 × AI Agent 自主改裝指南",
    ]
    items = "\n".join(
        f'<figure><img src="{fname}" alt="{titles[i]}" /><figcaption>{titles[i]}（{fname}）</figcaption></figure>'
        for i, fname in enumerate(card_files)
    )
    return f"""<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>SOIL Class 三大版本亮點圖卡總覽（6 張）</title>
<style>
  body {{ margin: 0; padding: 36px 24px 64px; background: #FAF9F5; color: #2E1F14; font-family: "Microsoft JhengHei", "Noto Sans TC", sans-serif; }}
  .wrap {{ max-width: 1160px; margin: 0 auto; }}
  .hdr {{ display: flex; align-items: center; gap: 18px; margin-bottom: 10px; flex-wrap: wrap; }}
  .hdr img {{ height: 48px; }}
  h1 {{ color: #0A4A28; margin: 0; font-size: 28px; }}
  p.lead {{ color: #5A4F46; margin: 0 0 28px; font-size: 16px; line-height: 1.6; }}
  figure {{ margin: 0 0 28px; background: #FFF; border: 1px solid #E6E3D8; border-radius: 18px; padding: 14px; box-shadow: 0 6px 20px rgba(46,31,20,0.05); }}
  figure img {{ display: block; width: 100%; height: auto; border-radius: 10px; }}
  figcaption {{ margin-top: 10px; text-align: center; font-size: 14px; color: #5A4F46; font-weight: 700; }}
</style>
</head>
<body>
<div class="wrap">
  <div class="hdr">
    <img src="{logo_uri}" alt="SOIL Class Logo" />
    <h1>三大版本亮點圖卡總覽（共 6 張 2400×1350 高解析度 PNG）</h1>
  </div>
  <p class="lead">涵蓋小班本機版 v0.4.7、大班雲端版 v0.6.2、雲端加分版 v0.7.1 全數真實軟體截圖，搭配新版 F3 向量 Logo 與 AI Agent 客製指引，可直接貼入簡報、Facebook / LINE 教師社群或工作坊海報。</p>
  {items}
</div>
</body>
</html>
"""


def main() -> None:
    logo_uri = file_to_data_uri(LOGO_PATH, "image/png")

    shots = {
        "s01": png_to_uri(SHOTS_DIR / "01-ppt-ribbon-soil-tab.png", max_w=1344),
        "s04": png_to_uri(SHOTS_DIR / "04-overlay-qr-and-dock.png", max_w=1200),
        "s05": png_to_uri(SHOTS_DIR / "05-overlay-snip-crop.png", max_w=1500),
        "s08": png_to_uri(SHOTS_DIR / "08-overlay-collapsed-dock.png", max_w=1200),
        "s09": png_to_uri(SHOTS_DIR / "09-overlay-results-mcq.png", max_w=1200),
        "s10": png_to_uri(SHOTS_DIR / "10-overlay-results-short-ai.png", max_w=1200),
        "s16": png_to_uri(SHOTS_DIR / "16-overlay-results-wordcloud.png", max_w=1200),
        # Tight, crisp crop of the Supabase one-click deploy panel from plus-00-supabase-setup.png (1680x3036)
        "p00_crop": png_to_uri(PLUS_DIR / "plus-00-supabase-setup.png", max_w=1240, crop_box=(220, 1295, 1460, 2610)),
        # Crisp crop of pending cloud session recovery card from plus-01-dashboard.png (1680x2118)
        "p01_crop": png_to_uri(PLUS_DIR / "plus-01-dashboard.png", max_w=1240, crop_box=(220, 1412, 1460, 1682)),
        "p02": png_to_uri(PLUS_DIR / "plus-02-danmaku-live.png", max_w=1400),
        # Tight portrait crops of the LeaderboardPanel drawer (x: 32..932, y: 32..1366)
        "p03_panel": png_to_uri(PLUS_DIR / "plus-03-danmaku-wall.png", max_w=960, crop_box=(26, 26, 936, 1370)),
        "p04_panel": png_to_uri(PLUS_DIR / "plus-04-lowkey-scores.png", max_w=960, crop_box=(26, 26, 936, 1370)),
        "p05_panel": png_to_uri(PLUS_DIR / "plus-05-presence-away.png", max_w=960, crop_box=(26, 26, 936, 1370)),
        # Wide aspect crop around EndClassModal so it fills archive-main cleanly without side pillarboxes
        "p06": png_to_uri(PLUS_DIR / "plus-06-end-class-export.png", max_w=1600, crop_box=(160, 250, 2400, 1160)),
        "p07": png_to_uri(PLUS_DIR / "plus-07-student-plus.png", max_w=780),
    }

    svgs = [
        (p.stem, file_to_data_uri(p, "image/svg+xml"))
        for p in sorted(SVG_DIR.glob("0*.svg"))
    ]

    cards = build_cards_html(logo_uri, shots, svgs)
    edge_path = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=edge_path if os.path.exists(edge_path) else None,
            headless=True,
            args=["--no-proxy-server"],
        )
        ctx = browser.new_context(viewport={"width": 1600, "height": 900}, device_scale_factor=1.5)
        page = ctx.new_page()

        filenames: list[str] = []
        for fname, html in cards:
            page.set_content(html, wait_until="load")
            page.wait_for_timeout(180)
            out_path = OUT_DIR / fname
            page.screenshot(path=str(out_path))
            size_kb = out_path.stat().st_size / 1024.0
            print(f"Rendered {out_path.relative_to(ROOT)} ({size_kb:.1f} KB)")
            filenames.append(fname)

        ctx.close()
        browser.close()

    gallery = OUT_DIR / "index.html"
    gallery.write_text(build_gallery_html(filenames, logo_uri), encoding="utf-8")
    print(f"Wrote {gallery.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
