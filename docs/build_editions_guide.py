#!/usr/bin/env python3
"""Build standalone offline HTML 3-edition showcase: docs/SOIL-Class-三大版本亮點介紹.html."""

import base64
import io
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
SHOTS = DOCS / "screenshots"
PLUS = SHOTS / "plus"
LOGO = ROOT / "assets" / "logo" / "soil-class-logo-horizontal.png"
CLOUD_ARCH = ROOT / "assets" / "cards" / "card-3-cloud-architecture.png"
OUT_HTML = DOCS / "SOIL-Class-三大版本亮點介紹.html"


def to_webp_uri(path: Path, max_w: int = 1360, q: int = 86) -> str:
    im = Image.open(path)
    if im.width > max_w:
        im = im.resize((max_w, int(round(im.height * max_w / im.width))), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, format="WEBP", quality=q, method=6)
    return "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def build() -> None:
    img = {
        "logo": to_webp_uri(LOGO, 480, 92),
        "ppt": to_webp_uri(SHOTS / "01-ppt-ribbon-soil-tab.png", 1320),
        "s02": to_webp_uri(SHOTS / "02-dashboard-ready.png", 900),
        "s05": to_webp_uri(SHOTS / "05-overlay-snip-crop.png", 1100),
        "s06": to_webp_uri(SHOTS / "06-overlay-ai-review-card.png", 1100),
        "s08": to_webp_uri(SHOTS / "08-overlay-collapsed-dock.png", 1100),
        "s09": to_webp_uri(SHOTS / "09-overlay-results-mcq.png", 1100),
        "s10": to_webp_uri(SHOTS / "10-overlay-results-short-ai.png", 1100),
        "s16": to_webp_uri(SHOTS / "16-overlay-results-wordcloud.png", 1100),
        "cloud_arch": to_webp_uri(CLOUD_ARCH, 1320),
        "p00": to_webp_uri(PLUS / "plus-00-supabase-setup.png", 860),
        "p01": to_webp_uri(PLUS / "plus-01-dashboard.png", 860),
        "p02": to_webp_uri(PLUS / "plus-02-danmaku-live.png", 1320),
        "p03": to_webp_uri(PLUS / "plus-03-danmaku-wall.png", 1100),
        "p04": to_webp_uri(PLUS / "plus-04-lowkey-scores.png", 1100),
        "p05": to_webp_uri(PLUS / "plus-05-presence-away.png", 1100),
        "p06": to_webp_uri(PLUS / "plus-06-end-class-export.png", 1100),
        "p07": to_webp_uri(PLUS / "plus-07-student-plus.png", 720),
    }

    html = f"""<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>SOIL Class 三大版本亮點介紹（實機截圖總覽）</title>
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
    --ink-2: #5A4F46;
    --muted: #8B7F75;
  }}
  * {{ box-sizing: border-box; }}
  html {{ scroll-behavior: smooth; }}
  body {{
    margin: 0;
    background: var(--bg);
    color: var(--ink);
    font-family: "Microsoft JhengHei", "Noto Sans TC", -apple-system, "Segoe UI", sans-serif;
    line-height: 1.7;
  }}
  .layout {{
    max-width: 1200px;
    margin: 0 auto;
    display: grid;
    grid-template-columns: 246px minmax(0, 1fr);
    gap: 28px;
    padding: 28px 22px 80px;
  }}
  aside.toc {{
    position: sticky;
    top: 22px;
    align-self: start;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 18px;
    padding: 20px 18px;
    box-shadow: 0 4px 16px rgba(46, 31, 20, 0.04);
  }}
  .toc-logo {{ display: block; width: 170px; margin-bottom: 14px; }}
  .toc-label {{ font-size: 11px; font-weight: 800; letter-spacing: 0.08em; color: var(--muted); margin: 0 0 8px; }}
  .toc nav a {{
    display: block; padding: 7px 10px; margin: 2px 0; border-radius: 10px;
    color: var(--ink-2); text-decoration: none; font-size: 13.5px; font-weight: 600;
  }}
  .toc nav a:hover {{ background: var(--accent-soft); color: var(--primary); }}
  .btn-print {{
    margin-top: 14px; width: 100%; border: 1px solid var(--border); background: var(--tint);
    color: var(--primary); font-family: inherit; font-weight: 700; font-size: 13px;
    padding: 9px 12px; border-radius: 999px; cursor: pointer;
  }}
  .btn-print:hover {{ background: var(--accent-soft); border-color: var(--accent-border); }}

  main {{ min-width: 0; }}
  .hero {{
    background: linear-gradient(135deg, #FFFFFF 0%, #F2F8EC 100%);
    border: 1px solid var(--border);
    border-radius: 24px;
    padding: 34px 38px;
    margin-bottom: 24px;
    position: relative;
    overflow: hidden;
  }}
  .hero::before {{
    content: ""; position: absolute; top: 0; left: 0; right: 0; height: 6px;
    background: linear-gradient(90deg, var(--primary), var(--accent));
  }}
  .hero-top {{ display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px; margin-bottom: 16px; }}
  .hero-top img {{ height: 46px; }}
  .pill {{
    display: inline-flex; align-items: center; gap: 6px; padding: 5px 14px; border-radius: 999px;
    background: var(--accent-soft); border: 1px solid var(--accent-border); color: var(--primary);
    font-size: 12.5px; font-weight: 700;
  }}
  .hero h1 {{ margin: 0 0 10px; font-size: 30px; color: var(--primary-dark); line-height: 1.3; }}
  .hero p.lead {{ margin: 0 0 22px; font-size: 15.5px; color: var(--ink-2); }}

  .trio {{
    display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px;
  }}
  .trio-card {{
    background: #FFFFFF; border: 1.5px solid var(--border); border-radius: 18px;
    padding: 18px 18px 16px; display: flex; flex-direction: column;
  }}
  .trio-card.featured {{
    border-color: var(--primary);
    box-shadow: 0 8px 22px rgba(14, 97, 53, 0.09);
  }}
  .trio-badge {{
    display: inline-block; align-self: flex-start; font-size: 11.5px; font-weight: 800;
    padding: 3px 10px; border-radius: 999px; margin-bottom: 8px;
    background: var(--tint); color: var(--ink-2);
  }}
  .trio-card.featured .trio-badge {{ background: var(--primary); color: #FFF; }}
  .trio-card h3 {{ margin: 0 0 6px; font-size: 18px; color: var(--primary-dark); }}
  .trio-card p {{ margin: 0 0 10px; font-size: 13.5px; color: var(--ink-2); line-height: 1.5; }}
  .trio-card ul {{ margin: 0; padding-left: 18px; font-size: 13px; color: var(--ink-2); }}
  .trio-card li {{ margin-bottom: 4px; }}

  section.block {{
    background: var(--card); border: 1px solid var(--border); border-radius: 22px;
    padding: 30px 34px; margin-bottom: 24px;
    box-shadow: 0 2px 14px rgba(46, 31, 20, 0.03);
  }}
  .sec-tag {{
    display: inline-block; font-size: 12px; font-weight: 800; color: var(--primary);
    background: var(--accent-soft); border: 1px solid var(--accent-border);
    padding: 3px 12px; border-radius: 999px; margin-bottom: 10px;
  }}
  .sec-tag.dark {{ background: var(--primary); color: #FFF; border-color: var(--primary); }}
  section.block h2 {{ margin: 0 0 10px; font-size: 24px; color: var(--ink); line-height: 1.3; }}
  section.block p {{ margin: 0 0 14px; font-size: 14.8px; color: var(--ink-2); }}
  section.block ul {{ margin: 0 0 18px; padding-left: 20px; font-size: 14.5px; color: var(--ink-2); }}
  section.block li {{ margin-bottom: 6px; }}
  section.block li strong {{ color: var(--ink); }}

  table {{
    width: 100%; border-collapse: collapse; margin: 14px 0 8px; font-size: 13.8px;
    border: 1px solid var(--border); border-radius: 12px; overflow: hidden;
  }}
  th, td {{ text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--border); vertical-align: top; }}
  th {{ background: var(--tint); color: var(--primary-dark); font-weight: 700; }}
  tr:last-child td {{ border-bottom: none; }}

  .shot-grid {{
    display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 16px 0;
  }}
  .shot-grid.asymmetric {{
    grid-template-columns: 1.38fr 0.62fr; align-items: start;
  }}
  figure.shot {{
    margin: 16px 0; background: var(--tint); border: 1px solid var(--border);
    border-radius: 16px; padding: 10px;
  }}
  .shot-grid figure.shot {{ margin: 0; }}
  figure.shot img {{
    display: block; width: 100%; height: auto; border-radius: 10px;
    border: 1px solid rgba(46, 31, 20, 0.10); background: #FFF;
  }}
  figure.shot.narrow img {{ max-width: 620px; margin: 0 auto; }}
  figure.shot.phone img {{ max-width: 280px; margin: 0 auto; border: 2px solid #2E1F14; border-radius: 20px; }}
  figure.shot figcaption {{
    margin-top: 8px; text-align: center; font-size: 12.8px; color: var(--muted); font-weight: 600;
  }}

  .metric-bar {{
    display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 14px 0 18px;
  }}
  .metric {{
    background: var(--accent-soft); border: 1px solid var(--accent-border);
    border-radius: 14px; padding: 12px 14px; text-align: center;
  }}
  .metric strong {{ display: block; font-size: 20px; color: var(--primary-dark); }}
  .metric span {{ font-size: 12.5px; color: var(--ink-2); }}

  .agent-banner {{
    background: linear-gradient(135deg, #0E6135 0%, #0A4A28 100%);
    color: #FFFFFF; border-radius: 18px; padding: 22px 26px; margin-bottom: 18px;
  }}
  .agent-banner h3 {{ margin: 0 0 8px; font-size: 19px; color: #C1F286; }}
  .agent-banner p {{ margin: 0; color: rgba(255, 255, 255, 0.94); font-size: 14.5px; }}

  .prompt-grid {{ display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }}
  .prompt-card {{
    background: #FCFBF8; border: 1px solid var(--border); border-radius: 14px; padding: 15px 17px;
  }}
  .prompt-card strong {{ display: block; color: var(--primary-dark); font-size: 14.5px; margin-bottom: 6px; }}
  .prompt-card code {{
    display: block; background: var(--tint); border: 1px solid var(--border); border-radius: 10px;
    padding: 10px 12px; font-family: "Microsoft JhengHei", sans-serif; font-size: 13px;
    color: var(--ink); line-height: 1.55; white-space: normal;
  }}

  kbd {{
    display: inline-block; background: #FFF; border: 1px solid #CFCBC0; border-bottom-width: 2px;
    border-radius: 6px; padding: 1px 6px; font-family: Consolas, monospace;
    font-size: 12px; font-weight: 700; color: var(--primary);
  }}
  a.dl {{ color: var(--primary); font-weight: 700; text-decoration: none; }}
  a.dl:hover {{ text-decoration: underline; }}

  footer {{ text-align: center; font-size: 12.5px; color: var(--muted); margin-top: 22px; }}

  @media (max-width: 960px) {{
    .layout {{ grid-template-columns: 1fr; }}
    aside.toc {{ position: static; }}
    .trio, .shot-grid, .shot-grid.asymmetric, .metric-bar, .prompt-grid {{ grid-template-columns: 1fr; }}
  }}
  @media print {{
    body {{ background: #FFF; }}
    .layout {{ display: block; max-width: 100%; padding: 0; }}
    aside.toc, .btn-print {{ display: none !important; }}
    section.block, .hero, figure.shot {{ break-inside: avoid; box-shadow: none; }}
  }}
</style>
</head>
<body>
<div class="layout">
  <aside class="toc">
    <img class="toc-logo" src="{img['logo']}" alt="SOIL Class Logo" />
    <p class="toc-label">三版亮點導覽</p>
    <nav>
      <a href="#compare">總覽：三版怎麼選？</a>
      <a href="#ed-small">1. 小班本機版 v0.4.7</a>
      <a href="#ed-large">2. 大班雲端版 v0.6.2</a>
      <a href="#ed-plus">3. 雲端加分版 v0.7.1（旗艦）</a>
      <a href="#ppt-addin">附贈：PowerPoint 標章外掛</a>
      <a href="#agent-diy">AI Agent 自主改裝指南</a>
    </nav>
    <button type="button" class="btn-print" onclick="window.print()">列印 / 另存 PDF</button>
  </aside>

  <main>
    <header class="hero">
      <div class="hero-top">
        <img src="{img['logo']}" alt="SOIL Class" />
        <span class="pill">三大正式定案版本・實機軟體截圖介紹</span>
      </div>
      <h1>SOIL Class 三大版本亮點總介紹</h1>
      <p class="lead">
        不挑簡報軟體、按 <kbd>Alt+A</kbd> 截圖即出題、學生手機免裝 App 掃碼作答。依班級規模與教學需求，SOIL Class 聚焦定案三個純粹穩定的版本；其餘客製化需求皆開放原始碼，交由您的 <strong>AI Agent</strong> 隨時自由改裝！
      </p>
      <div class="trio">
        <div class="trio-card">
          <span class="trio-badge">版本一｜免資料庫</span>
          <h3>小班本機版 v0.4.7</h3>
          <p>單一執行檔點兩下開講，免申請任何雲端帳號。</p>
          <ul>
            <li>100 人內實測零失敗</li>
            <li>Cloudflare / Pinggy 雙通道切換</li>
            <li>下課記憶體清空，零設定負擔</li>
          </ul>
        </div>
        <div class="trio-card">
          <span class="trio-badge">版本二｜300 人純互動</span>
          <h3>大班雲端版 v0.6.2</h3>
          <p>連接教師自有免費 Supabase，專為百人以上大教室打造。</p>
          <ul>
            <li>300 人含手繪實測零失敗</li>
            <li>內建一鍵部署，免打指令</li>
            <li>純粹專注 7 大題型即時互動</li>
          </ul>
        </div>
        <div class="trio-card featured">
          <span class="trio-badge">版本三｜旗艦完整版</span>
          <h3>雲端加分版 v0.7.1</h3>
          <p>彈幕、課堂看板計分、逐字稿／翻譯字幕與下課三檔封存一次搞定。</p>
          <ul>
            <li>全螢幕匿名彈幕＋課堂看板（Alt+L）</li>
            <li>低調計分獎章＋AI 盲評＋開課自動短網址</li>
            <li>逐字稿／5 語字幕＋下課三檔封存自清雲端</li>
          </ul>
        </div>
      </div>
    </header>

    <section class="block" id="compare">
      <span class="sec-tag">快速對照</span>
      <h2>一表看懂三個版本的差異與下載</h2>
      <p>三版皆內建：7 大互動題型（是非／單選／多選／點圖／手繪／文字雲限 3 詞防重複／簡答＋AI 歸納）、貼標章口頭直發、貼底零遮擋工具列、畫筆／計時／抽籤與 PowerPoint SVG 標章外掛。</p>
      <table>
        <thead>
          <tr><th>比較維度</th><th>小班本機版 v0.4.7</th><th>大班雲端版 v0.6.2</th><th>雲端加分版 v0.7.1</th></tr>
        </thead>
        <tbody>
          <tr><td><strong>適合對象</strong></td><td>100 人內課堂、演講、研習</td><td>100–300 人大班純互動</td><td>需要彈幕、計分、逐字稿與課後紀錄的課程</td></tr>
          <tr><td><strong>雲端設定</strong></td><td><strong>完全免設定</strong>（免資料庫）</td><td>免費 Supabase 一鍵部署（一次）</td><td>免費 Supabase 一鍵部署（v0.6/v0.7.0 相容）</td></tr>
          <tr><td><strong>彈幕與課堂看板</strong></td><td>—</td><td>—</td><td>✅ 8 軌道匿名彈幕（<kbd>Alt+B</kbd>）＋課堂看板（<kbd>Alt+L</kbd>）</td></tr>
          <tr><td><strong>計分與離開偵測</strong></td><td>—</td><td>—</td><td>✅ 低調積分獎章＋背景 AI 盲評＋離開偵測不扣分</td></tr>
          <tr><td><strong>逐字稿與翻譯字幕</strong></td><td>—</td><td>—</td><td>✅ 本機靜默逐字稿（<kbd>Alt+N</kbd>）＋5 語單列翻譯（<kbd>Alt+C</kbd>）＋自動短網址</td></tr>
          <tr><td><strong>課後存檔與清理</strong></td><td>下課自動清空記憶體</td><td>課後一鍵清空雲端</td><td>✅ 產出 6～7 分頁 <code>.xlsx</code>＋離線 <code>.html</code>＋<code>.md</code> 並自清雲端</td></tr>
          <tr><td><strong>GitHub 下載</strong></td>
            <td><a class="dl" href="https://github.com/chunyifish/SOIL-Class/releases/tag/v0.4.7" target="_blank">v0.4.7 Release</a></td>
            <td><a class="dl" href="https://github.com/chunyifish/SOIL-Class/releases/tag/v0.6.2" target="_blank">v0.6.2 Release</a></td>
            <td><a class="dl" href="https://github.com/chunyifish/SOIL-Class/releases/tag/v0.7.1" target="_blank">v0.7.1 Release</a></td>
          </tr>
        </tbody>
      </table>
    </section>

    <!-- Edition 1 -->
    <section class="block" id="ed-small">
      <span class="sec-tag">版本一｜最輕量・免資料庫</span>
      <h2>小班本機版 v0.4.7：單一執行檔點兩下，教室立即開講</h2>
      <p>完全不需要資料庫或雲端帳號，適合日常授課、受邀演講與教師研習。內建 Cloudflare 主通道與 Pinggy 443 備援，並將題目底圖壓縮至平均 44 KB 搭配手機錯峰載圖，兼顧極簡啟動與高穩定度。</p>
      <div class="metric-bar">
        <div class="metric"><strong>0 設定</strong><span>免資料庫、免註冊帳號</span></div>
        <div class="metric"><strong>100 / 100</strong><span>Cloudflare 實測含手繪零失敗</span></div>
        <div class="metric"><strong>44 KB</strong><span>瘦身底圖＋手機錯峰重試</span></div>
      </div>
      <figure class="shot narrow">
        <img src="{img['s02']}" alt="小班版主視窗" />
        <figcaption>實機畫面｜小班版主視窗：確認課堂名稱、螢幕與 4G/5G 通道綠燈就緒，按下即開課</figcaption>
      </figure>
      <div class="shot-grid">
        <figure class="shot"><img src="{img['s05']}" alt="框選截圖" /><figcaption>按 Alt+A 框選任一簡報／PDF／網頁畫面</figcaption></figure>
        <figure class="shot"><img src="{img['s06']}" alt="AI 審題小卡" /><figcaption>右下角無遮罩 AI 審題小卡，中央簡報全程清晰</figcaption></figure>
        <figure class="shot"><img src="{img['s08']}" alt="貼底收合列" /><figcaption>v0.4.7 貼底單列收合膠囊，完全不擋投影片註腳</figcaption></figure>
        <figure class="shot"><img src="{img['s16']}" alt="文字雲大畫面" /><figcaption>文字雲每人限 3 詞防重複＋貼標章口頭提問直發</figcaption></figure>
      </div>
    </section>

    <!-- Edition 2 -->
    <section class="block" id="ed-large">
      <span class="sec-tag">版本二｜300 人大教室純互動</span>
      <h2>大班雲端版 v0.6.2：教師自有 Supabase 一鍵部署，穩撐 300 人</h2>
      <p>百人以上通識課或演講廳不想受限於講台筆電上傳頻寬？大班雲端版讓學生透過公開託管頁連接您自己的免費 Supabase 專案，內建免指令一鍵部署，專心提供最流暢的 7 大題型大班即時互動。</p>
      <div class="metric-bar">
        <div class="metric"><strong>300 人 0 失敗</strong><span>入班、手繪與 16,056 次輪詢全過</span></div>
        <div class="metric"><strong>&lt; 1% 額度</strong><span>300 人一堂課僅佔免費月額度 0.65%</span></div>
        <div class="metric"><strong>30 秒一鍵部署</strong><span>單檔自動建表、建儲存區與驗收</span></div>
      </div>
      <div class="shot-grid asymmetric">
        <figure class="shot"><img src="{img['cloud_arch']}" alt="大班雲端版架構圖" /><figcaption>大班雲端架構：師生透過 Supabase 交換題目、底圖與手繪作品，不吃教師筆電頻寬</figcaption></figure>
        <figure class="shot"><img src="{img['p00']}" alt="Supabase 一鍵部署" /><figcaption>程式內建「一鍵部署」介面，貼入短效權杖自動建置完成</figcaption></figure>
      </div>
      <div class="shot-grid">
        <figure class="shot"><img src="{img['s09']}" alt="單選長條圖" /><figcaption>滿版即時長條圖、正解講評與「再做一次」前後輪對照</figcaption></figure>
        <figure class="shot"><img src="{img['s10']}" alt="簡答 AI 歸納" /><figcaption>大班數百份簡答由 Gemini AI 3 秒抓出核心觀點與迷思</figcaption></figure>
      </div>
    </section>

    <!-- Edition 3 -->
    <section class="block" id="ed-plus">
      <span class="sec-tag dark">版本三｜旗艦完整版（v0.7.1）</span>
      <h2>雲端加分版 v0.7.1：匿名彈幕 × 課堂看板 × 逐字稿／翻譯字幕 × 下課三檔自清</h2>
      <p>保留前兩版所有優點，全面升級為適合整學期經營的課堂互動與教學歷程系統（既有 v0.6.x 專案一鍵升級，v0.7.0 免重部署）：</p>
      <ul>
        <li><strong>全螢幕匿名彈幕（<kbd>Alt+B</kbd>）＋課堂看板（<kbd>Alt+L</kbd>）</strong>：8 軌道防追撞、預設匿名讓學生敢發問、4 秒防洗版；課堂看板整合搜尋大字投影、低調計分與在線檢視，底部亦換上 macOS Dock 風格純圖示膠囊。</li>
        <li><strong>低調計分＋4 枚獎章＋背景 Gemini AI 盲評</strong>：不列排名避免焦慮，自動累計作答、答對、前 3 名搶先、彈幕與 4 枚獎章（🏅⚡🎯💬）；簡答與文字雲收題後由 AI 在背景靜默盲評給 <code>+0/+1/+3</code> 參考品質分。</li>
        <li><strong>離開畫面偵測（不扣分）＋開課自動短網址</strong>：即時反映學生切頁或鎖屏狀態且絕不扣分；開課自動產生免註冊短網址（is.gd／tinyurl.com）方便筆電手打入班。</li>
        <li><strong>雙引擎逐字稿（<kbd>Alt+N</kbd>）＋5 語單列翻譯字幕（<kbd>Alt+C</kbd>）</strong>：共用 Gemini API Key、資料全留本機；中文課背景靜默錄記、國際班一鍵開啟繁中／英／日／越／泰單列即時字幕。</li>
        <li><strong>下課三檔封存並自動清空雲端</strong>：一鍵下載 6～7 分頁 <code>互動與成績明細.xlsx</code>（含名冊出席比對與逐字稿）＋單檔離線 <code>課堂精華回顧.html</code>（內嵌截圖與手繪）＋純文字 <code>課堂逐字稿.md</code>，確認本機寫檔成功才自動清除雲端，免費空間永不爆量！</li>
      </ul>

      <figure class="shot">
        <img src="{img['p02']}" alt="全螢幕匿名彈幕" />
        <figcaption>實機畫面｜全螢幕零遮擋匿名彈幕（Alt+B）：8 條軌道自動防追撞，底部工具列同步顯示在線 25/28 人</figcaption>
      </figure>

      <div class="shot-grid">
        <figure class="shot"><img src="{img['p03']}" alt="完整彈幕牆" /><figcaption>彈幕牆（Alt+L）：搜尋整堂彈幕、一鍵大字聚焦投影、默默加分</figcaption></figure>
        <figure class="shot"><img src="{img['p04']}" alt="低調計分與獎章" /><figcaption>低調計分：依姓名排序不列排名，含 4 枚獎章、AI 參考分與手動加減分</figcaption></figure>
        <figure class="shot"><img src="{img['p05']}" alt="在線檢視離開偵測" /><figcaption>在線檢視：即時顯示離開畫面或鎖屏的同學（標明不扣分）</figcaption></figure>
        <figure class="shot"><img src="{img['p06']}" alt="下課三檔封存" /><figcaption>下課一鍵存出 .xlsx＋離線 .html＋.md 逐字稿，確認寫檔後自動清空 Supabase 雲端</figcaption></figure>
      </div>

      <div class="shot-grid asymmetric">
        <figure class="shot"><img src="{img['p01']}" alt="雲端加分版主畫面" /><figcaption>雲端加分版主視窗：內建背景 AI 回答品質加分開關，與防呆「雲端暫存課堂」補下載清理清單</figcaption></figure>
        <figure class="shot phone"><img src="{img['p07']}" alt="雲端加分版學生手機畫面" /><figcaption>學生手機端：頂部低調顯示個人積分與獎章（不排名），底部隨時發匿名彈幕</figcaption></figure>
      </div>
    </section>

    <!-- PowerPoint Add-in -->
    <section class="block" id="ppt-addin">
      <span class="sec-tag">三版通用加值工具</span>
      <h2>附贈 Windows PowerPoint 純向量 SVG 標章增益集</h2>
      <p>執行 <code>ppt-addin/安裝 PowerPoint 增益集.bat</code> 後，PowerPoint 最右側即出現 <strong>SOIL Class</strong> 分頁。點一下插入柔和淺灰純向量 SVG 標章——不搶簡報主角、跨電腦零跑版、右鍵可「轉換為圖案」改色，上課截圖更能觸發 AI 秒判題型與口頭直發！</p>
      <figure class="shot">
        <img src="{img['ppt']}" alt="PowerPoint SOIL Class 分頁" />
        <figcaption>實機畫面｜PowerPoint 最右側「SOIL Class」分頁與投影片右上角選取中的純向量 SVG 標章</figcaption>
      </figure>
    </section>

    <!-- AI Agent DIY -->
    <section class="block" id="agent-diy">
      <span class="sec-tag dark">開放客製・AI Agent 時代的維護哲學</span>
      <h2>目前就定案這三個版本——其餘專屬需求，交給 AI Agent 幫您改！</h2>
      <div class="agent-banner">
        <h3>為什麼只做這三個版本？</h3>
        <p>為了讓每一版都保持乾淨、穩定、在教室裡零出錯，SOIL Class 正式聚焦維護「小班本機版」、「大班雲端版」與「雲端加分版」。因為完整原始碼與測試腳本皆已開源於 GitHub（學校教學與個人講師免費授權），任何老師只要把儲存庫交給自己的 AI Agent（Antigravity、Codex、Claude Code、Cursor 等），幾分鐘內就能改出最貼合自己課程的客製版本！</p>
      </div>
      <div class="prompt-grid">
        <div class="prompt-card">
          <strong>🍎 想要 macOS 版本</strong>
          <code>請幫我 clone https://github.com/chunyifish/SOIL-Class，檢查 macOS 螢幕錄製權限與快捷鍵適配，在這台 Mac 本機建置啟動 SOIL Class。</code>
        </div>
        <div class="prompt-card">
          <strong>🏆 調整加分權重與獎章門檻</strong>
          <code>請幫我修改 src/shared/scoring.ts，將答對改為 +10、搶答擴大到前 5 名、彈幕上限改 10 分，驗證通過後重新打包免安裝 .exe。</code>
        </div>
        <div class="prompt-card">
          <strong>📊 客製學校專用 Excel 成績單</strong>
          <code>請修改 electron/reportExporter.ts，在匯出的「互動與成績明細.xlsx」依本校教務系統格式加入學號欄位與平時成績換算公式。</code>
        </div>
        <div class="prompt-card">
          <strong>🎨 新增專屬題型或系所配色</strong>
          <code>請參考 .stitch/DESIGN.md，幫我新增「5 星李克特量表」題型，並把介面主色改為我們系所的品牌深藍色。</code>
        </div>
      </div>
    </section>

    <footer>
      SOIL Class 三大版本亮點介紹（v0.4.7 / v0.6.2 / v0.7.1）｜作者：李俊儀｜https://github.com/chunyifish/SOIL-Class
    </footer>
  </main>
</div>
</body>
</html>
"""
    OUT_HTML.write_text(html, encoding="utf-8")
    print(f"Wrote {OUT_HTML.relative_to(ROOT)} ({OUT_HTML.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    build()
