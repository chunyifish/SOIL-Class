#!/usr/bin/env python3
"""Render 6 high-resolution SOIL Class v0.4.4 promotional info cards (PNG) with real screenshots."""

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


def png_to_uri(path: Path, max_w: int = 1600) -> str:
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
    margin-bottom: 24px;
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
    letter-spacing: 0.08em;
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
    font-size: 42px;
    font-weight: 800;
    color: #0A4A28;
    line-height: 1.22;
    letter-spacing: -0.01em;
    margin-bottom: 10px;
  }
  p.subtitle {
    font-size: 20px;
    color: #5E534A;
    line-height: 1.48;
    margin-bottom: 22px;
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
    font-size: 16.5px;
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
    # CARD 01: Hero Value Proposition (v0.4.4)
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
      .hero-h1 span { color: #2E1F14; }
      .hero-desc {
        font-size: 19.5px;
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
        padding: 15px 12px;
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
          <span class="brand-meta">SOIL CLASS・產品推薦 01 / 06</span>
        </div>
        <span class="top-pill">截圖即出題 v0.4.4・教學免費開放</span>
      </div>

      <div class="hero-grid">
        <div>
          <span class="kicker">不換簡報軟體、不重打互動題庫</span>
          <h1 class="hero-h1">打開原有簡報，<br/><span>3 秒變全班即時互動！</span></h1>
          <p class="hero-desc">
            免安裝、免租雲端主機、免架資料庫。<br/>
            上課用 PowerPoint、Word、PDF 或網頁，按 <span class="kbd">Alt+A</span> 框選畫面，Gemini AI 辨識原題或依標章一鍵直發全班手機作答！
          </p>
          <div class="stat-row">
            <div class="stat-box"><span class="num">3 秒</span><span class="lbl">截圖立即出題</span></div>
            <div class="stat-box"><span class="num">0 元</span><span class="lbl">免伺服器免資料庫</span></div>
            <div class="stat-box"><span class="num">100 人</span><span class="lbl">雙通道大班順暢</span></div>
          </div>
          <div class="check-list">
            <div>單一 EXE 點兩下即開講</div>
            <div>學生免裝 App 4G/5G 秒答</div>
            <div>7 大題型 × AI 觀點歸納</div>
            <div>附 PowerPoint SVG 標章外掛</div>
          </div>
        </div>

        <div class="visual-stage">
          <div class="shot-frame desktop-main">
            <img src="{shots['s04']}" alt="SOIL Class v0.4.4 實機介面" />
          </div>
          <div class="phone-frame phone-float">
            <img src="{shots['s13']}" alt="學生手機端實機作答" />
          </div>
          <div class="float-tag">v0.4.4 實機畫面：貼底透明工具列 × 4G/5G 即時同步</div>
        </div>
      </div>

      <div class="footer-strip">
        <div><span class="hl">✦ 教學與個人講師免費開放：</span>歡迎課堂教學、受邀演講與研習使用（作者：李俊儀）</div>
        <div><span class="hl">✦ 隱私最安心：</span>資料只留本機記憶體，下課清空</div>
      </div>
    </div>
    """
    cards.append(("promo-01-hero.png", wrap_card(c1, c1_css)))

    # ------------------------------------------------------------------
    # CARD 02: Snip-to-Question + Badge-Only Oral Direct Launch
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
        padding: 18px 20px 18px;
        display: flex;
        flex-direction: column;
        height: 100%;
        box-shadow: 0 10px 28px rgba(46, 31, 20, 0.05);
      }
      .step-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 10px;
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
        font-size: 20px;
        font-weight: 800;
        color: #2E1F14;
        margin-bottom: 6px;
      }
      .step-sub {
        font-size: 14.8px;
        color: #5E534A;
        margin-bottom: 12px;
        line-height: 1.45;
      }
      .step-img {
        flex: 1;
        display: flex;
        align-items: center;
        overflow: hidden;
        border-radius: 12px;
        border: 1.5px solid #E6E3D8;
        background: #FAF9F5;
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
          <span class="brand-meta">亮點 02 / 06・投影片即題庫 × 口頭直發</span>
        </div>
        <span class="top-pill soft">Gemini AI 雙軌極速判讀</span>
      </div>

      <h1 class="title">按 <span class="kbd">Alt+A</span> 框選畫面：AI 辨識原題，貼標章口頭也能直發！</h1>
      <p class="subtitle">不挑 PowerPoint、Word、PDF 或網頁——有題目自動抓選項；只貼標章沒打題目，v0.4.4 自動以「請依講者提問作答」秒發不亂編！</p>

      <div class="flow-grid">
        <div class="step-card">
          <div class="step-head">
            <span class="step-num">STEP 1｜像 Win+Shift+S 框選截圖</span>
            <span style="font-size:14px;font-weight:700;color:#0E6135;">自動隱藏工具列・零殘影</span>
          </div>
          <div class="step-title">拖拉框選局部題目，或一鍵「直接截整頁」</div>
          <div class="step-sub">支援辨識投影片原題與 SOIL 標章；就算沒設定 Gemini API Key，也可免 AI 直接發圖互動。</div>
          <div class="step-img"><img src="{shots['s05']}" alt="框選截圖" /></div>
        </div>

        <div class="arrow-mid">➜</div>

        <div class="step-card">
          <div class="step-head">
            <span class="step-num">STEP 2｜右下角無遮罩審題小卡</span>
            <span style="font-size:14px;font-weight:700;color:#0E6135;">極速模型 2.5–4 倍提速</span>
          </div>
          <div class="step-title">中央投影片 100% 不遮擋，確認即送全班</div>
          <div class="step-sub">忠實保留原選項與正解參考；遇純圖表或多題絕不硬猜，自動退回底部選題膠囊列並高亮推薦題型。</div>
          <div class="step-img"><img src="{shots['s06']}" alt="AI 審題小卡" /></div>
        </div>
      </div>

      <div class="footer-strip">
        <div><span class="hl">✦ v0.4.4 新亮點：</span>投影片只貼「文字雲／點圖／手繪／是非／簡答」標章時，口頭提問截圖即秒發</div>
        <div><span class="hl">✦ 精準防誤判：</span>不讓 AI 亂編假題</div>
      </div>
    </div>
    """
    cards.append(("promo-02-zero-prep-ai.png", wrap_card(c2, c2_css)))

    # ------------------------------------------------------------------
    # CARD 03: 7 Question Types + v0.4.4 Word Cloud & AI Short-Answer Summary
    # ------------------------------------------------------------------
    c3_css = """
      .badge-strip {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
        background: #FFFFFF;
        border: 1.5px solid #E6E3D8;
        border-radius: 16px;
        padding: 10px 22px;
        margin-bottom: 16px;
        flex-shrink: 0;
      }
      .badge-strip img {
        height: 44px;
        width: auto;
      }
      .dual-shots {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 24px;
        flex: 1;
        min-height: 0;
        margin-bottom: 16px;
      }
      .feature-panel {
        background: #FFFFFF;
        border: 1.5px solid #E6E3D8;
        border-radius: 22px;
        padding: 14px 18px 16px;
        display: flex;
        flex-direction: column;
        min-height: 0;
        overflow: hidden;
        box-shadow: 0 10px 28px rgba(46, 31, 20, 0.05);
      }
      .fp-tag {
        display: inline-block;
        align-self: flex-start;
        background: #EEF6E3;
        color: #0E6135;
        font-size: 13px;
        font-weight: 800;
        padding: 3px 12px;
        border-radius: 999px;
        margin-bottom: 6px;
        flex-shrink: 0;
      }
      .fp-title {
        font-size: 18.5px;
        font-weight: 800;
        color: #2E1F14;
        margin-bottom: 8px;
        flex-shrink: 0;
      }
      .fp-img {
        flex: 1;
        min-height: 0;
        border-radius: 12px;
        overflow: hidden;
        border: 1.5px solid #E6E3D8;
        background: #FFFFFF;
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
          <span class="brand-meta">亮點 03 / 06・七大題型 × 文字雲防洗版 × AI 歸納</span>
        </div>
        <span class="top-pill soft">大班討論講評神器</span>
      </div>

      <h1 class="title">七大題型全收錄：文字雲限 3 詞防洗版、百人簡答 AI 3 秒歸納</h1>
      <p class="subtitle">是非、單選、多選、點圖、手繪、文字雲、簡答一次到齊——文字雲精準顯示不重複作答人數，簡答牆一鍵整理觀點與迷思。</p>

      <div class="badge-strip">
        {svg_imgs_html}
      </div>

      <div class="dual-shots">
        <div class="feature-panel">
          <span class="fp-tag">v0.4.4 升級｜文字雲每人限 3 詞＋擋重複＋貼標章口頭直發</span>
          <div class="fp-title">標題直顯「已回答 24/28 人・共 63 詞」，關鍵字動態放大</div>
          <div class="fp-img"><img src="{shots['s16']}" alt="文字雲大畫面結果" /></div>
        </div>
        <div class="feature-panel">
          <span class="fp-tag">大班救星｜簡答卡片牆＋Gemini AI 一鍵歸納全班觀點</span>
          <div class="fp-title">自動分群比例＋提醒常見迷思＋現場延伸講評建議</div>
          <div class="fp-img"><img src="{shots['s10']}" alt="簡答題 AI 歸納" /></div>
        </div>
      </div>

      <div class="footer-strip">
        <div><span class="hl">✦ 公平不灌票：</span>文字雲重複同詞自動擋下不扣次數，重整網頁也保留剩餘額度</div>
        <div><span class="hl">✦ 同題再做一次：</span>下一輪自動重置額度並並列前後輪對照</div>
      </div>
    </div>
    """
    cards.append(("promo-03-seven-types-ai.png", wrap_card(c3, c3_css)))

    # ------------------------------------------------------------------
    # CARD 04: Bottom-0 Flush Dock + MCQ Bar Chart + Resilient Dual Tunnel
    # ------------------------------------------------------------------
    c4_css = """
      .split-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 24px;
        flex: 1;
        min-height: 0;
        margin-bottom: 18px;
      }
      .pane {
        background: #FFFFFF;
        border: 1.5px solid #E6E3D8;
        border-radius: 22px;
        padding: 16px 20px 16px;
        display: flex;
        flex-direction: column;
        box-shadow: 0 10px 28px rgba(46, 31, 20, 0.05);
      }
      .pane-title {
        font-size: 19.5px;
        font-weight: 800;
        color: #0A4A28;
        margin-bottom: 6px;
      }
      .pane-desc {
        font-size: 14.5px;
        color: #5E534A;
        margin-bottom: 10px;
        line-height: 1.45;
      }
      .pane-img {
        flex: 1;
        border-radius: 12px;
        overflow: hidden;
        border: 1.5px solid #E6E3D8;
        background: #FAF9F5;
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
        margin-top: 10px;
      }
      .sc-pill {
        background: #F3F1EA;
        border: 1px solid #E2DED0;
        border-radius: 10px;
        padding: 5px 8px;
        font-size: 12.8px;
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
          <span class="brand-meta">亮點 04 / 06・貼底零遮擋 × 大畫面統計</span>
        </div>
        <span class="top-pill soft">專為教室講台打磨</span>
      </div>

      <h1 class="title">工具列貼齊最底不擋註腳，該揭曉時一鍵展開大畫面！</h1>
      <p class="subtitle">v0.4.4 懸浮列下移貼底並精簡高度，收合截圖後全程維持縮合；內建螢幕畫筆、倒數計時與不重複隨機抽籤。</p>

      <div class="split-grid">
        <div class="pane">
          <div class="pane-title">① 貼底單列收合膠囊（絕不蓋住簡報參考文獻）</div>
          <div class="pane-desc">派題後預設不彈結果窗，右下角即時顯示「已答 24/28・顯示結果」，不打斷學生看題目。</div>
          <div class="pane-img"><img src="{shots['s08']}" alt="v0.4.4 貼底單列收合工具列" /></div>
        </div>

        <div class="pane">
          <div class="pane-title">② 高對比即時長條圖＋正解講評＋課堂快捷工具</div>
          <div class="pane-desc">一鍵展開滿版長條圖與正解解析，支援「同題再做一次」前後輪對照討論。</div>
          <div class="pane-img"><img src="{shots['s09']}" alt="單選題即時長條圖" /></div>
          <div class="shortcut-pills">
            <span class="sc-pill"><span class="kbd">Alt+A</span> 截圖</span>
            <span class="sc-pill"><span class="kbd">Alt+D</span> 畫筆</span>
            <span class="sc-pill"><span class="kbd">Alt+T</span> 計時</span>
            <span class="sc-pill"><span class="kbd">Alt+R</span> 抽籤</span>
            <span class="sc-pill"><span class="kbd">Alt+Q</span> QR碼</span>
          </div>
        </div>
      </div>

      <div class="footer-strip">
        <div><span class="hl">✦ 雙通道不斷線（v0.4.4）：</span>遇 Cloudflare 429 限流立即冷卻並秒切 Pinggy 443 備援</div>
        <div><span class="hl">✦ 下課留熱通道：</span>下節課 0 秒秒開 QR Code</div>
      </div>
    </div>
    """
    cards.append(("promo-04-zero-obstruction.png", wrap_card(c4, c4_css)))

    # ------------------------------------------------------------------
    # CARD 05: Student Mobile Zero-Friction Experience (with v0.4.4 Word Cloud!)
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
        width: 220px;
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
          <span class="brand-meta">亮點 05 / 06・學生手機端實機體驗</span>
        </div>
        <span class="top-pill soft">4G / 5G 直連・免裝 App 免註冊</span>
      </div>

      <h1 class="title">學生手機掃碼即答，全題型滑順直覺、免載 App！</h1>
      <p class="subtitle">內建免費 4G/5G 雙公網通道＋區網備援，題目自動附老師截圖可點擊放大，下課自動切換「下課囉！本堂課已結束」。</p>

      <div class="phones-row">
        <div class="phone-col">
          <div class="phone-wrap"><img src="{shots['s12']}" alt="掃碼進場" /></div>
          <span class="p-badge">① 掃碼自動帶代碼</span>
          <p class="p-cap">輸入姓名點「進入課堂」<br/>3 秒完成全班進場</p>
        </div>
        <div class="phone-col">
          <div class="phone-wrap"><img src="{shots['s13']}" alt="單選作答" /></div>
          <span class="p-badge">② 單多選附截圖放大</span>
          <p class="p-cap">點縮圖放大看清細節<br/>截止前皆可隨時修改</p>
        </div>
        <div class="phone-col">
          <div class="phone-wrap"><img src="{shots['s17']}" alt="文字雲 3 詞上限" /></div>
          <span class="p-badge">③ 文字雲限 3 詞防重</span>
          <p class="p-cap">即時顯示已送清單與額度<br/>重整頁面也不會歸零</p>
        </div>
        <div class="phone-col">
          <div class="phone-wrap"><img src="{shots['s14']}" alt="圖上點選" /></div>
          <span class="p-badge">④ 觸控點圖與手繪</span>
          <p class="p-cap">手機直接標點或塗鴉<br/>全班即時疊回大螢幕</p>
        </div>
      </div>

      <div class="footer-strip">
        <div><span class="hl">✦ 跨電信無痛掃碼：</span>免連教室 Wi-Fi，Cloudflare 權威 DNS 無污染預熱＋Pinggy 443 秒切備援</div>
        <div><span class="hl">✦ 優雅下課通知：</span>關程式自動通知本堂結束</div>
      </div>
    </div>
    """
    cards.append(("promo-05-student-mobile.png", wrap_card(c5, c5_css)))

    # ------------------------------------------------------------------
    # CARD 06: PowerPoint SVG Badge Add-in + Free Educational License CTA
    # ------------------------------------------------------------------
    c6_css = """
      .ppt-grid {
        display: grid;
        grid-template-columns: 1.24fr 0.76fr;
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
        gap: 14px;
      }
      .perk {
        background: #FFFFFF;
        border: 1.5px solid #E6E3D8;
        border-radius: 18px;
        padding: 16px 20px;
      }
      .perk strong {
        display: block;
        font-size: 18.5px;
        color: #0E6135;
        margin-bottom: 5px;
      }
      .perk p {
        font-size: 15px;
        color: #5E534A;
        line-height: 1.48;
      }
      .cta-box {
        background: linear-gradient(135deg, #0E6135 0%, #0A4A28 100%);
        color: #FFFFFF;
        border-radius: 18px;
        padding: 18px 22px;
      }
      .cta-box strong {
        display: block;
        font-size: 19px;
        margin-bottom: 6px;
        color: #B7EE7A;
      }
      .cta-box p {
        font-size: 14.8px;
        line-height: 1.55;
        color: rgba(255, 255, 255, 0.95);
      }
    """
    c6 = f"""
    <div class="card">
      <div class="top-bar">
        <div class="brand-left">
          <img src="{logo}" alt="SOIL" />
          <span class="brand-meta">亮點 06 / 06・PowerPoint 標章外掛 × 免費授權</span>
        </div>
        <span class="top-pill">備課 × 上課一條龍</span>
      </div>

      <h1 class="title">附贈 PowerPoint 標章增益集：點一下插柔和淺灰 SVG，口頭也能秒發！</h1>
      <p class="subtitle">Windows PowerPoint 離線單檔外掛，一鍵貼入純向量標章不搶主角；搭配 v0.4.4，簡報不印問句也能口頭提問直發！</p>

      <div class="ppt-grid">
        <div class="ppt-shot">
          <img src="{shots['s01']}" alt="PowerPoint SOIL Class 功能區" />
        </div>

        <div class="right-col">
          <div class="perk">
            <strong>① 柔和淺灰純向量 SVG・跨電腦零跑版</strong>
            <p>低調暖灰底配深炭灰字，淺深簡報皆百搭；文字已轉外框、右鍵「轉換為圖案」可自由改色。</p>
          </div>
          <div class="perk">
            <strong>② 貼標章即觸發口頭提問一鍵直發</strong>
            <p>投影片只要貼上題型標章，上課口頭出題按 Alt+A 截圖，系統立刻送給全班作答，絕不亂編題。</p>
          </div>
          <div class="cta-box">
            <strong>教學、演講與開箱分享完全免費開放！</strong>
            <p>✔ 主程式：單檔免安裝 <b>SOIL-Class-Portable-0.4.4.exe</b><br/>✔ 簡報外掛：一鍵 <b>.bat</b> 即現 PowerPoint 最右側分頁<br/>✔ 作者：李俊儀｜附完整真實截圖離線使用說明書</p>
          </div>
        </div>
      </div>

      <div class="footer-strip">
        <div><span class="hl">SOIL Class v0.4.4</span>｜各級學校教學、個人講師演講研習與開箱推廣免費使用</div>
        <div><span class="hl">✦ 商業導入或合作授權：</span>請透過 GitHub 聯繫作者李俊儀</div>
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
<title>SOIL Class v0.4.4 產品推薦圖卡總覽（6 張）</title>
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
  <h1>SOIL Class v0.4.4 特色推薦圖卡（共 6 張高解析度 PNG）</h1>
  <p class="lead">全數採用 v0.4.4 真實軟體截圖，可直接貼入簡報、Facebook / LINE 教師社群、部落格或工作坊海報。</p>
  {items}
</div>
</body>
</html>
"""


def main() -> None:
    logo_uri = file_to_data_uri(LOGO_PATH, "image/jpeg")
    shots = {}
    for i in range(1, 18):
        matches = list(SHOTS_DIR.glob(f"{i:02d}-*.png"))
        if matches:
            shots[f"s{i:02d}"] = png_to_uri(matches[0], max_w=1600)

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
