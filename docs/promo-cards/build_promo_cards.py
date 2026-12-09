#!/usr/bin/env python3
"""Render 6 high-resolution SOIL Class promotional info cards (PNG) with real screenshots."""

import base64
import io
import os
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent.parent
SHOTS_DIR = ROOT / "docs" / "screenshots"
SVG_DIR = ROOT / "assets" / "badges" / "svg"
LOGO_PATH = ROOT / "assets" / "soil-logo.jpg"
OUT_DIR = ROOT / "docs" / "promo-cards"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def file_to_data_uri(path: Path, mime: str) -> str:
    b64 = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{b64}"


def png_to_webp_uri(path: Path, max_w: int = 1600) -> str:
    im = Image.open(path)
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
    padding: 46px 60px 44px;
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
    padding-bottom: 18px;
    border-bottom: 1.5px solid #E6E3D8;
    margin-bottom: 26px;
    flex-shrink: 0;
  }
  .brand-left {
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .brand-left img {
    height: 44px;
    border-radius: 8px;
  }
  .brand-meta {
    font-size: 18px;
    font-weight: 700;
    color: #5E534A;
    letter-spacing: 0.1em;
    border-left: 2px solid #D9D5C8;
    padding-left: 16px;
  }
  .top-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    background: #0E6135;
    color: #FFFFFF;
    font-size: 16px;
    font-weight: 700;
    padding: 9px 22px;
    border-radius: 999px;
    letter-spacing: 0.03em;
  }
  .top-pill.soft {
    background: #EEF6E3;
    color: #0E6135;
    border: 1.5px solid #CDE3B2;
  }
  h1.title {
    font-size: 44px;
    font-weight: 800;
    color: #0A4A28;
    line-height: 1.22;
    letter-spacing: -0.01em;
    margin-bottom: 10px;
  }
  p.subtitle {
    font-size: 21px;
    color: #5E534A;
    line-height: 1.48;
    margin-bottom: 24px;
  }
  .shot-frame {
    background: #FFFFFF;
    border: 1.5px solid #DFDCD0;
    border-radius: 20px;
    padding: 10px;
    box-shadow: 0 18px 42px rgba(46, 31, 20, 0.10);
    overflow: hidden;
  }
  .shot-frame img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: 12px;
    border: 1px solid #EAE7DC;
  }
  .phone-frame {
    background: #231C16;
    border-radius: 28px;
    padding: 9px;
    box-shadow: 0 20px 44px rgba(46, 31, 20, 0.22);
  }
  .phone-frame img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: 20px;
  }
  .footer-strip {
    margin-top: auto;
    background: #0A4A28;
    color: #FFFFFF;
    border-radius: 16px;
    padding: 15px 28px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 17px;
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
    border-bottom-width: 3px;
    border-radius: 8px;
    padding: 1px 10px;
    font-family: Consolas, monospace;
    font-weight: 800;
    font-size: 0.9em;
    vertical-align: 1px;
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


def build_cards_html(logo: str, shots: dict, svgs: list[str]) -> list[tuple[str, str]]:
    cards: list[tuple[str, str]] = []

    # ------------------------------------------------------------------
    # CARD 01: Hero Value Proposition
    # ------------------------------------------------------------------
    c1_css = """
      .hero-grid {
        display: grid;
        grid-template-columns: 590px 1fr;
        gap: 38px;
        align-items: center;
        flex: 1;
        min-height: 0;
      }
      .kicker {
        display: inline-block;
        background: #EEF6E3;
        color: #0E6135;
        border: 1.5px solid #CDE3B2;
        font-size: 16px;
        font-weight: 800;
        padding: 6px 16px;
        border-radius: 999px;
        margin-bottom: 16px;
      }
      .hero-h1 {
        font-size: 46px;
        font-weight: 900;
        color: #0A4A28;
        line-height: 1.24;
        margin-bottom: 16px;
      }
      .hero-h1 span {
        color: #2E1F14;
      }
      .hero-desc {
        font-size: 20px;
        color: #5E534A;
        line-height: 1.55;
        margin-bottom: 24px;
      }
      .stat-row {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 14px;
        margin-bottom: 20px;
      }
      .stat-box {
        background: #FFFFFF;
        border: 1.5px solid #E6E3D8;
        border-radius: 16px;
        padding: 16px 14px;
        text-align: center;
      }
      .stat-box .num {
        display: block;
        font-size: 30px;
        font-weight: 900;
        color: #0E6135;
        line-height: 1.15;
        margin-bottom: 4px;
      }
      .stat-box .lbl {
        font-size: 14px;
        font-weight: 700;
        color: #5E534A;
      }
      .check-list {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px 16px;
        font-size: 16px;
        font-weight: 700;
        color: #2E1F14;
      }
      .check-list div::before {
        content: "✓ ";
        color: #0E6135;
        font-weight: 900;
      }
      .visual-stage {
        position: relative;
        height: 100%;
        display: flex;
        align-items: center;
      }
      .desktop-main {
        width: 720px;
        margin-left: 0;
        transform: translateY(-28px);
      }
      .phone-float {
        position: absolute;
        right: -6px;
        bottom: 6px;
        width: 196px;
      }
      .float-tag {
        position: absolute;
        left: 16px;
        bottom: 14px;
        background: rgba(10, 74, 40, 0.94);
        color: #FFFFFF;
        padding: 10px 18px;
        border-radius: 999px;
        font-size: 15px;
        font-weight: 700;
        box-shadow: 0 10px 24px rgba(10, 74, 40, 0.25);
      }
    """
    c1 = f"""
    <div class="card">
      <div class="top-bar">
        <div class="brand-left">
          <img src="{logo}" alt="SOIL" />
          <span class="brand-meta">SOIL CLASS・產品亮點 01 / 06</span>
        </div>
        <span class="top-pill">零備課・截圖即出題 v0.4.3</span>
      </div>

      <div class="hero-grid">
        <div>
          <span class="kicker">告別課前熬夜重打互動題庫</span>
          <h1 class="hero-h1">打開原有簡報，<br/><span>3 秒變全班即時互動！</span></h1>
          <p class="hero-desc">
            不必把教材搬進特定平台、不必租雲端主機或建資料庫。<br/>
            上課用 PowerPoint、Word、PDF 或網頁，按 <span class="kbd">Alt+A</span> 框選畫面，Gemini AI 立即辨識原題送給全班手機作答。
          </p>
          <div class="stat-row">
            <div class="stat-box"><span class="num">3 秒</span><span class="lbl">截圖立即出題</span></div>
            <div class="stat-box"><span class="num">0 元</span><span class="lbl">免伺服器免資料庫</span></div>
            <div class="stat-box"><span class="num">100 人</span><span class="lbl">大班實測順暢</span></div>
          </div>
          <div class="check-list">
            <div>單一 EXE 免安裝即用</div>
            <div>學生免裝 App 掃碼秒答</div>
            <div>7 大互動題型一次滿足</div>
            <div>附 PowerPoint SVG 標章外掛</div>
          </div>
        </div>

        <div class="visual-stage">
          <div class="shot-frame desktop-main">
            <img src="{shots['s04']}" alt="SOIL Class 實機介面" />
          </div>
          <div class="phone-frame phone-float">
            <img src="{shots['s13']}" alt="學生手機端實機作答" />
          </div>
          <div class="float-tag">實機畫面：透明懸浮工具列 × 手機 4G/5G 即時同步</div>
        </div>
      </div>

      <div class="footer-strip">
        <div><span class="hl">✦ 老師零負擔：</span>單一便攜檔帶進任何教室點兩下就開課</div>
        <div><span class="hl">✦ 隱私最安心：</span>作答資料只留本機記憶體，下課自動清空</div>
      </div>
    </div>
    """
    cards.append(("promo-01-hero.png", wrap_card(c1, c1_css)))

    # ------------------------------------------------------------------
    # CARD 02: Zero-Prep Snip-to-Question + AI Smart Routing
    # ------------------------------------------------------------------
    c2_css = """
      .flow-grid {
        display: grid;
        grid-template-columns: 1fr 52px 1fr;
        gap: 16px;
        align-items: center;
        flex: 1;
        min-height: 0;
        margin-bottom: 18px;
      }
      .step-card {
        background: #FFFFFF;
        border: 1.5px solid #E6E3D8;
        border-radius: 22px;
        padding: 18px 20px 20px;
        display: flex;
        flex-direction: column;
        height: 100%;
        box-shadow: 0 10px 28px rgba(46, 31, 20, 0.05);
      }
      .step-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 12px;
      }
      .step-num {
        background: #0E6135;
        color: #FFFFFF;
        font-size: 14px;
        font-weight: 800;
        padding: 4px 14px;
        border-radius: 999px;
      }
      .step-title {
        font-size: 21px;
        font-weight: 800;
        color: #2E1F14;
        margin-bottom: 6px;
      }
      .step-sub {
        font-size: 15px;
        color: #5E534A;
        margin-bottom: 14px;
        line-height: 1.45;
      }
      .step-img {
        flex: 1;
        display: flex;
        align-items: center;
        overflow: hidden;
        border-radius: 12px;
        border: 1.5px solid #E6E3D8;
        background: #F3F1EA;
      }
      .step-img img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        background: #FAF9F5;
      }
      .arrow-mid {
        width: 52px;
        height: 52px;
        border-radius: 999px;
        background: #EEF6E3;
        border: 2px solid #7CB33B;
        color: #0E6135;
        font-size: 28px;
        font-weight: 900;
        display: flex;
        align-items: center;
        justify-content: center;
      }
    """
    c2 = f"""
    <div class="card">
      <div class="top-bar">
        <div class="brand-left">
          <img src="{logo}" alt="SOIL" />
          <span class="brand-meta">核心賣點 02 / 06・投影片即題庫</span>
        </div>
        <span class="top-pill soft">Gemini AI 雙軌極速判讀</span>
      </div>

      <h1 class="title">按 <span class="kbd">Alt+A</span> 框選畫面，AI 讀懂原題秒送全班</h1>
      <p class="subtitle">不挑 PowerPoint、Word、PDF、Canva 或網頁——有現成題目 AI 自動抓取；純圖表絕不硬猜，退回給老師自由選題或免 AI 秒發。</p>

      <div class="flow-grid">
        <div class="step-card">
          <div class="step-head">
            <span class="step-num">STEP 1｜框選或一鍵截整頁</span>
            <span style="font-size:14px;font-weight:700;color:#0E6135;">自動隱藏工具列・零殘影</span>
          </div>
          <div class="step-title">像 Win+Shift+S 一樣直覺拖拉框選</div>
          <div class="step-sub">支援框選局部題目或一鍵「直接截整頁」，上課講到哪一頁，隨時把教材變成互動題。</div>
          <div class="step-img"><img src="{shots['s05']}" alt="框選截圖" /></div>
        </div>

        <div class="arrow-mid">➜</div>

        <div class="step-card">
          <div class="step-head">
            <span class="step-num">STEP 2｜右下角無遮罩審題小卡</span>
            <span style="font-size:14px;font-weight:700;color:#0E6135;">極速模型 2.5–4 倍提速</span>
          </div>
          <div class="step-title">AI 忠實辨識原題、選項與正解參考</div>
          <div class="step-sub">中央投影片全程不被遮住！可一鍵切換 7 題型或微調文字，按「馬上送出互動」即同步全班手機。</div>
          <div class="step-img"><img src="{shots['s06']}" alt="AI 審題小卡" /></div>
        </div>
      </div>

      <div class="footer-strip">
        <div><span class="hl">✦ 資訊不足不硬猜：</span>遇純圖表或多題時，自動退回底部選題膠囊列並高亮推薦題型</div>
        <div><span class="hl">✦ 免 AI 也能用：</span>未設 API Key 同樣可一鍵發圖互動</div>
      </div>
    </div>
    """
    cards.append(("promo-02-zero-prep-ai.png", wrap_card(c2, c2_css)))

    # ------------------------------------------------------------------
    # CARD 03: 7 Question Types + Live Bar Chart & AI Short-Answer Summary
    # ------------------------------------------------------------------
    c3_css = """
      .badge-strip {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
        background: #FFFFFF;
        border: 1.5px solid #E6E3D8;
        border-radius: 18px;
        padding: 14px 22px;
        margin-bottom: 22px;
      }
      .badge-strip img {
        height: 52px;
        width: auto;
      }
      .dual-shots {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 26px;
        flex: 1;
        min-height: 0;
        margin-bottom: 18px;
      }
      .feature-panel {
        background: #FFFFFF;
        border: 1.5px solid #E6E3D8;
        border-radius: 22px;
        padding: 18px 20px;
        display: flex;
        flex-direction: column;
        box-shadow: 0 10px 28px rgba(46, 31, 20, 0.05);
      }
      .fp-tag {
        display: inline-block;
        align-self: flex-start;
        background: #EEF6E3;
        color: #0E6135;
        font-size: 13.5px;
        font-weight: 800;
        padding: 4px 12px;
        border-radius: 999px;
        margin-bottom: 8px;
      }
      .fp-title {
        font-size: 20px;
        font-weight: 800;
        color: #2E1F14;
        margin-bottom: 12px;
      }
      .fp-img {
        flex: 1;
        border-radius: 12px;
        overflow: hidden;
        border: 1.5px solid #E6E3D8;
      }
      .fp-img img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        background: #FFFFFF;
      }
    """
    svg_imgs_html = "\n".join(f'<img src="{u}" alt="題型標章" />' for u in svgs)
    c3 = f"""
    <div class="card">
      <div class="top-bar">
        <div class="brand-left">
          <img src="{logo}" alt="SOIL" />
          <span class="brand-meta">核心賣點 03 / 06・七大題型 × AI 歸納</span>
        </div>
        <span class="top-pill soft">大班講評神器</span>
      </div>

      <h1 class="title">七大互動題型全收錄，百人簡答 AI 3 秒抓重點！</h1>
      <p class="subtitle">從是非、單多選、圖上點選、截圖手繪到文字雲與簡答——收答後即時大圖統計，大班開放題一鍵歸納全班觀點與迷思。</p>

      <div class="badge-strip">
        {svg_imgs_html}
      </div>

      <div class="dual-shots">
        <div class="feature-panel">
          <span class="fp-tag">選擇題 / 是非題｜即時長條圖＋同題再做一次</span>
          <div class="fp-title">滿版高對比長條圖・支援前後輪對照討論</div>
          <div class="fp-img"><img src="{shots['s09']}" alt="單選題結果長條圖" /></div>
        </div>
        <div class="feature-panel">
          <span class="fp-tag">簡答題卡片牆｜Gemini AI 一鍵歸納全班觀點</span>
          <div class="fp-title">自動分群比例＋提醒常見迷思＋講評切入建議</div>
          <div class="fp-img"><img src="{shots['s10']}" alt="簡答題 AI 歸納" /></div>
        </div>
      </div>

      <div class="footer-strip">
        <div><span class="hl">✦ 同儕教學（Peer Instruction）最佳拍檔：</span>點「再做一次」直接比對討論前後答對率變化</div>
        <div><span class="hl">✦ 大班不卡關：</span>幾十則簡答免逐條唸，AI 秒整核心脈絡</div>
      </div>
    </div>
    """
    cards.append(("promo-03-seven-types-ai.png", wrap_card(c3, c3_css)))

    # ------------------------------------------------------------------
    # CARD 04: Zero-Obstruction Live Teaching + Classroom Tools
    # ------------------------------------------------------------------
    c4_css = """
      .split-grid {
        display: grid;
        grid-template-columns: 1.05fr 0.95fr;
        gap: 26px;
        flex: 1;
        min-height: 0;
        margin-bottom: 18px;
      }
      .pane {
        background: #FFFFFF;
        border: 1.5px solid #E6E3D8;
        border-radius: 22px;
        padding: 18px 20px;
        display: flex;
        flex-direction: column;
        box-shadow: 0 10px 28px rgba(46, 31, 20, 0.05);
      }
      .pane-title {
        font-size: 20px;
        font-weight: 800;
        color: #0A4A28;
        margin-bottom: 6px;
      }
      .pane-desc {
        font-size: 15px;
        color: #5E534A;
        margin-bottom: 12px;
        line-height: 1.45;
      }
      .pane-img {
        flex: 1;
        border-radius: 12px;
        overflow: hidden;
        border: 1.5px solid #E6E3D8;
      }
      .pane-img img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        background: #FAF9F5;
      }
      .shortcut-pills {
        display: flex;
        flex-wrap: nowrap;
        justify-content: space-between;
        gap: 6px;
        margin-top: 12px;
      }
      .sc-pill {
        background: #F3F1EA;
        border: 1px solid #E2DED0;
        border-radius: 10px;
        padding: 5px 9px;
        font-size: 13px;
        font-weight: 700;
        color: #2E1F14;
        white-space: nowrap;
      }
    """
    c4 = f"""
    <div class="card">
      <div class="top-bar">
        <div class="brand-left">
          <img src="{logo}" alt="SOIL" />
          <span class="brand-meta">核心賣點 04 / 06・專為教室講台打造</span>
        </div>
        <span class="top-pill soft">全程零遮擋 × 課堂工具箱</span>
      </div>

      <h1 class="title">把大螢幕完整留給教材，該出現時一鍵展開</h1>
      <p class="subtitle">派題後預設不彈出結果窗擋住題目，右下角單行收合膠囊安靜顯示作答人數；內建計時、抽籤、畫筆全部可拖曳。</p>

      <div class="split-grid">
        <div class="pane">
          <div class="pane-title">① 單列極簡收合工具列（截圖後持續保持縮合）</div>
          <div class="pane-desc">右下角小小一條膠囊整合「截圖出題｜已答 24/28・顯示結果｜QR 人數」，完全不打斷學生閱讀投影片。</div>
          <div class="pane-img"><img src="{shots['s08']}" alt="單列收合工具列" /></div>
        </div>

        <div class="pane">
          <div class="pane-title">② 課堂三寶：倒數計時 × 不重複抽籤 × 螢幕畫筆</div>
          <div class="pane-desc">任何簡報或網頁中直接按快捷鍵喚出，計時附提示音、抽籤支援已連線學生與預設名單。</div>
          <div class="pane-img"><img src="{shots['s11']}" alt="倒數計時與隨機抽籤" /></div>
          <div class="shortcut-pills">
            <span class="sc-pill"><span class="kbd">Alt+A</span> 截圖出題</span>
            <span class="sc-pill"><span class="kbd">Alt+D</span> 畫筆</span>
            <span class="sc-pill"><span class="kbd">Alt+T</span> 計時</span>
            <span class="sc-pill"><span class="kbd">Alt+R</span> 抽籤</span>
            <span class="sc-pill"><span class="kbd">Alt+Q</span> QR 掃碼</span>
          </div>
        </div>
      </div>

      <div class="footer-strip">
        <div><span class="hl">✦ 二次開課 0 秒秒開：</span>下課保留已預熱公網通道並自動換發新代碼，下一節課免等待</div>
        <div><span class="hl">✦ 全卡片自由拖曳：</span>配合各款簡報版面不擋重點</div>
      </div>
    </div>
    """
    cards.append(("promo-04-zero-obstruction.png", wrap_card(c4, c4_css)))

    # ------------------------------------------------------------------
    # CARD 05: Student Mobile Zero-Friction Experience
    # ------------------------------------------------------------------
    c5_css = """
      .phones-row {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 28px;
        flex: 1;
        align-items: center;
        margin-bottom: 16px;
      }
      .phone-col {
        display: flex;
        flex-direction: column;
        align-items: center;
      }
      .phone-wrap {
        width: 222px;
        background: #231C16;
        border-radius: 30px;
        padding: 9px;
        box-shadow: 0 18px 36px rgba(46, 31, 20, 0.16);
        margin-bottom: 14px;
      }
      .phone-wrap img {
        display: block;
        width: 100%;
        height: auto;
        border-radius: 22px;
      }
      .p-badge {
        background: #0E6135;
        color: #FFFFFF;
        font-size: 15px;
        font-weight: 800;
        padding: 4px 16px;
        border-radius: 999px;
        margin-bottom: 6px;
      }
      .p-cap {
        font-size: 14.5px;
        color: #5E534A;
        text-align: center;
        font-weight: 600;
        line-height: 1.4;
      }
    """
    c5 = f"""
    <div class="card">
      <div class="top-bar">
        <div class="brand-left">
          <img src="{logo}" alt="SOIL" />
          <span class="brand-meta">核心賣點 05 / 06・學生端極簡體驗</span>
        </div>
        <span class="top-pill soft">4G / 5G 直連・免裝 App</span>
      </div>

      <h1 class="title">學生手機掃碼秒答，不用下載 App、不用註冊帳號</h1>
      <p class="subtitle">內建免費 4G/5G 公開通道＋區域網路雙備援，所有題目自動附帶老師簡報截圖且可放大檢視，下課自動顯示結束畫面。</p>

      <div class="phones-row">
        <div class="phone-col">
          <div class="phone-wrap"><img src="{shots['s12']}" alt="掃碼進場" /></div>
          <span class="p-badge">① 掃碼自動帶代碼</span>
          <p class="p-cap">填完姓名點「進入課堂」<br/>3 秒完成全班進場</p>
        </div>
        <div class="phone-col">
          <div class="phone-wrap"><img src="{shots['s13']}" alt="單選作答" /></div>
          <span class="p-badge">② 看截圖直接選答</span>
          <p class="p-cap">手機附簡報縮圖可點放大<br/>停止作答前可隨時改答案</p>
        </div>
        <div class="phone-col">
          <div class="phone-wrap"><img src="{shots['s14']}" alt="圖上點選" /></div>
          <span class="p-badge">③ 觸控點圖與手繪</span>
          <p class="p-cap">直接在截圖標點或塗鴉<br/>全班即時疊回大螢幕</p>
        </div>
        <div class="phone-col">
          <div class="phone-wrap"><img src="{shots['s15']}" alt="下課結束" /></div>
          <span class="p-badge">④ 下課自動優雅結束</span>
          <p class="p-cap">老師結束課堂或關程式<br/>全班手機同步顯示下課囉</p>
        </div>
      </div>

      <div class="footer-strip">
        <div><span class="hl">✦ 跨電信無痛連線：</span>不必連同一組教室 Wi-Fi，權威 DNS 無污染預熱掃碼不卡關</div>
        <div><span class="hl">✦ 零個資留存：</span>免登入、免雲端資料庫</div>
      </div>
    </div>
    """
    cards.append(("promo-05-student-mobile.png", wrap_card(c5, c5_css)))

    # ------------------------------------------------------------------
    # CARD 06: PowerPoint SVG Badge Add-in + Final CTA
    # ------------------------------------------------------------------
    c6_css = """
      .ppt-grid {
        display: grid;
        grid-template-columns: 1.25fr 0.75fr;
        gap: 32px;
        flex: 1;
        min-height: 0;
        align-items: center;
        margin-bottom: 18px;
      }
      .ppt-shot {
        background: #FFFFFF;
        border: 1.5px solid #DFDCD0;
        border-radius: 20px;
        padding: 10px;
        box-shadow: 0 18px 40px rgba(46, 31, 20, 0.10);
      }
      .ppt-shot img {
        display: block;
        width: 100%;
        border-radius: 12px;
        border: 1px solid #EAE7DC;
      }
      .right-col {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .perk {
        background: #FFFFFF;
        border: 1.5px solid #E6E3D8;
        border-radius: 18px;
        padding: 18px 22px;
      }
      .perk strong {
        display: block;
        font-size: 19px;
        color: #0E6135;
        margin-bottom: 6px;
      }
      .perk p {
        font-size: 15.5px;
        color: #5E534A;
        line-height: 1.5;
      }
      .cta-box {
        background: linear-gradient(135deg, #0E6135 0%, #0A4A28 100%);
        color: #FFFFFF;
        border-radius: 18px;
        padding: 20px 24px;
      }
      .cta-box strong {
        display: block;
        font-size: 20px;
        margin-bottom: 6px;
        color: #B7EE7A;
      }
      .cta-box p {
        font-size: 15px;
        line-height: 1.55;
        color: rgba(255, 255, 255, 0.94);
      }
    """
    c6 = f"""
    <div class="card">
      <div class="top-bar">
        <div class="brand-left">
          <img src="{logo}" alt="SOIL" />
          <span class="brand-meta">獨家加值 06 / 06・PowerPoint 標章增益集</span>
        </div>
        <span class="top-pill">備課 × 上課一條龍</span>
      </div>

      <h1 class="title">附贈 PowerPoint 標章外掛：點一下插入柔和淺灰 SVG</h1>
      <p class="subtitle">專為 Windows PowerPoint 打造的離線單檔增益集，備課時一鍵貼上純向量題型標章，不搶簡報主角、上課 AI 秒判題型！</p>

      <div class="ppt-grid">
        <div class="ppt-shot">
          <img src="{shots['s01']}" alt="PowerPoint SOIL Class 功能區" />
        </div>

        <div class="right-col">
          <div class="perk">
            <strong>① 柔和淺灰設計・完全不搶簡報焦點</strong>
            <p>低彩度暖灰底配深炭灰字與細框，白底簡報極簡耐看、深底簡報同樣清晰，一套通吃所有簡報模板。</p>
          </div>
          <div class="perk">
            <strong>② 純向量 SVG・跨電腦零跑版可改色</strong>
            <p>文字已轉為微軟正黑體向量外框，放大投影不失真；右鍵「轉換為圖案」還能隨心改色與調整尺寸。</p>
          </div>
          <div class="cta-box">
            <strong>馬上把 SOIL Class 帶進下一堂課！</strong>
            <p>✔ 主程式：點兩下免安裝版 <b>.exe</b> 立即開講<br/>✔ 簡報外掛：執行一鍵 <b>.bat</b> 即現 SOIL Class 分頁</p>
          </div>
        </div>
      </div>

      <div class="footer-strip">
        <div><span class="hl">SOIL Class v0.4.3</span>｜零備課・截圖即出題跨軟體課堂即時互動工具</div>
        <div><span class="hl">✦ 完整真實截圖說明書：</span>附單檔離線 HTML 手冊，老師點開即上手</div>
      </div>
    </div>
    """
    cards.append(("promo-06-ppt-addin.png", wrap_card(c6, c6_css)))

    return cards


def build_gallery_html(card_files: list[str]) -> str:
    items = "\n".join(
        f'<figure><img src="{fname}" alt="{fname}" /><figcaption>{i+1}. {fname}</figcaption></figure>'
        for i, fname in enumerate(card_files)
    )
    return f"""<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8" />
<title>SOIL Class 產品推廣圖卡總覽（6 張）</title>
<style>
  body {{ margin: 0; padding: 36px 24px 64px; background: #FAF9F5; color: #2E1F14; font-family: "Microsoft JhengHei", sans-serif; }}
  .wrap {{ max-width: 1120px; margin: 0 auto; }}
  h1 {{ color: #0A4A28; margin: 0 0 8px; font-size: 28px; }}
  p.lead {{ color: #5E534A; margin: 0 0 28px; }}
  figure {{ margin: 0 0 28px; background: #FFF; border: 1px solid #E6E3D8; border-radius: 18px; padding: 14px; box-shadow: 0 6px 20px rgba(46,31,20,0.05); }}
  figure img {{ display: block; width: 100%; height: auto; border-radius: 10px; }}
  figcaption {{ margin-top: 10px; text-align: center; font-size: 13.5px; color: #7C7066; font-weight: 700; }}
</style>
</head>
<body>
<div class="wrap">
  <h1>SOIL Class 特色推廣圖卡（共 6 張高解析度 PNG）</h1>
  <p class="lead">可直接貼入簡報、Facebook / LINE 教師社群、工作坊海報或推銷介紹頁。</p>
  {items}
</div>
</body>
</html>
"""


def main() -> None:
    logo_uri = file_to_data_uri(LOGO_PATH, "image/jpeg")
    shots = {
        f"s{i:02d}": png_to_webp_uri(next(SHOTS_DIR.glob(f"{i:02d}-*.png")), max_w=1600)
        for i in range(1, 16)
    }
    svgs = [
        file_to_data_uri(p, "image/svg+xml")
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

        filenames = []
        for fname, html in cards:
            page.set_content(html, wait_until="load")
            page.wait_for_timeout(150)
            out_path = OUT_DIR / fname
            page.screenshot(path=str(out_path))
            size_kb = out_path.stat().st_size / 1024.0
            print(f"Rendered {out_path.relative_to(ROOT)} ({size_kb:.1f} KB)")
            filenames.append(fname)

        ctx.close()
        browser.close()

    gallery = OUT_DIR / "index.html"
    gallery.write_text(build_gallery_html(filenames), encoding="utf-8")
    print(f"Wrote {gallery.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
