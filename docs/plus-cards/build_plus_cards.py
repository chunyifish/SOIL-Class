#!/usr/bin/env python3
"""Render SOIL Class Plus v0.7.0 5-page highlight cards (PNG), 5-page PDF, ZIP bundle, and standalone architecture diagram."""

import base64
import io
import os
import shutil
import zipfile
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent.parent
PLUS_SHOTS = ROOT / "docs" / "screenshots" / "plus"
LOGO_SVG = ROOT / "assets" / "logo" / "soil-class-logo-horizontal.svg"
LOGO_PNG = ROOT / "assets" / "logo" / "soil-class-logo-horizontal.png"
OUT_DIR = ROOT / "docs" / "plus-cards"
ASSETS_CARDS = ROOT / "assets" / "cards"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def file_to_data_uri(path: Path, mime: str) -> str:
    return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def png_to_uri(path: Path, max_w: int = 1600, crop_box: tuple[int, int, int, int] | None = None) -> str:
    im = Image.open(path)
    if crop_box is not None:
        im = im.crop(crop_box)
    if im.width > max_w:
        im = im.resize((max_w, int(round(im.height * max_w / im.width))), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, format="PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


BASE_CSS = """
  * { box-sizing: border-box; margin: 0; padding: 0; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  @page { size: 1600px 900px; margin: 0; }
  html, body {
    margin: 0;
    padding: 0;
    font-family: "Microsoft JhengHei", "Noto Sans TC", "Segoe UI", sans-serif;
    color: #163f34;
    background: #faf8ee;
    -webkit-font-smoothing: antialiased;
  }
  section.slide {
    width: 1600px;
    height: 900px;
    position: relative;
    overflow: hidden;
    padding: 44px 72px 86px;
    display: flex;
    flex-direction: column;
    background: #faf8ee;
    break-after: page;
    page-break-after: always;
  }
  section.slide:last-child {
    break-after: auto;
    page-break-after: auto;
  }
  header.s-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-shrink: 0;
    margin-bottom: 22px;
  }
  header.s-head img.logo {
    height: 52px;
    width: auto;
    display: block;
  }
  header.s-head .ver-label {
    font-size: 22px;
    font-weight: 800;
    letter-spacing: 1.5px;
    color: #163f34;
  }
  footer.s-foot {
    position: absolute;
    left: 72px;
    right: 72px;
    bottom: 28px;
    border-top: 2px solid rgba(22, 63, 52, 0.22);
    padding-top: 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 20px;
    font-weight: 700;
    color: #163f34;
  }
  footer.s-foot b {
    letter-spacing: 3px;
  }
  footer.s-foot a {
    color: inherit;
    text-decoration: none;
  }
  h1.s-title {
    font-size: 48px;
    font-weight: 900;
    line-height: 1.18;
    letter-spacing: -0.02em;
    color: #124c3c;
    margin-bottom: 8px;
    flex-shrink: 0;
  }
  p.s-lead {
    font-size: 21px;
    color: #3f5c52;
    line-height: 1.48;
    margin-bottom: 20px;
    flex-shrink: 0;
  }
  .kbd {
    display: inline-block;
    background: #ffffff;
    color: #0e6135;
    border: 1.5px solid #b9d7a0;
    border-bottom-width: 3px;
    border-radius: 8px;
    padding: 0 9px;
    font-family: Consolas, monospace;
    font-weight: 800;
    font-size: 0.9em;
    vertical-align: 1px;
  }
  .frame {
    background: #ffffff;
    border: 1.5px solid #d5e0d4;
    border-radius: 20px;
    padding: 10px;
    box-shadow: 0 12px 28px rgba(18, 76, 60, 0.08);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    min-height: 0;
  }
  .frame img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    border-radius: 12px;
    background: #ffffff;
    min-height: 0;
  }
  .note-bar {
    border-left: 7px solid #79ab40;
    padding-left: 20px;
    font-size: 21px;
    line-height: 1.5;
    color: #163f34;
    flex-shrink: 0;
  }
  .note-bar strong { color: #09643f; }

  /* ---------------- SLIDE 01: HERO ---------------- */
  section.hero {
    background:
      radial-gradient(circle at 86% 42%, rgba(166, 207, 99, 0.16) 0%, rgba(166, 207, 99, 0) 44%),
      #124c3c;
    color: #ffffff;
  }
  section.hero header.s-head img.logo {
    background: #faf8ee;
    border-radius: 14px;
    padding: 8px 16px;
    height: 58px;
  }
  section.hero header.s-head .ver-label {
    color: #e9f5dc;
  }
  section.hero footer.s-foot {
    border-color: rgba(255, 255, 255, 0.28);
    color: #e9f5dc;
  }
  .hero-body {
    display: grid;
    grid-template-columns: 790px 1fr;
    gap: 36px;
    align-items: center;
    flex: 1;
    min-height: 0;
  }
  .hero-kicker {
    display: inline-block;
    background: rgba(216, 244, 138, 0.18);
    border: 1.5px solid rgba(216, 244, 138, 0.55);
    color: #d8f48a;
    font-size: 18px;
    font-weight: 800;
    padding: 6px 18px;
    border-radius: 999px;
    margin-bottom: 18px;
  }
  .hero-h1 {
    font-size: 72px;
    font-weight: 900;
    line-height: 1.18;
    letter-spacing: -0.02em;
    color: #ffffff;
    margin-bottom: 18px;
  }
  .hero-h1 em {
    font-style: normal;
    color: #d8f48a;
  }
  .hero-p {
    font-size: 23px;
    line-height: 1.58;
    color: #e4f2e8;
    margin-bottom: 26px;
  }
  .hero-pills {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .hero-pill {
    background: rgba(255, 255, 255, 0.10);
    border: 1px solid rgba(255, 255, 255, 0.22);
    border-radius: 14px;
    padding: 13px 16px;
    font-size: 17.5px;
    line-height: 1.38;
    color: #ffffff;
  }
  .hero-pill strong {
    display: block;
    color: #d8f48a;
    font-size: 19px;
    margin-bottom: 2px;
  }
  .hero-visual {
    position: relative;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .orbit-ring {
    position: absolute;
    width: 520px;
    height: 520px;
    border-radius: 50%;
    background:
      radial-gradient(circle, rgba(166, 207, 99, 0.20) 0%, rgba(166, 207, 99, 0.20) 42%, transparent 43%),
      radial-gradient(circle, transparent 58%, rgba(187, 223, 154, 0.35) 58.4%, transparent 59%),
      radial-gradient(circle, transparent 74%, rgba(187, 223, 154, 0.28) 74.4%, transparent 75%);
  }
  .hero-phone {
    position: relative;
    z-index: 2;
    width: 264px;
    background: #0d322c;
    border: 4px solid rgba(216, 244, 138, 0.45);
    border-radius: 34px;
    padding: 9px;
    box-shadow: 14px 22px 40px rgba(3, 37, 31, 0.45);
  }
  .hero-phone img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: 24px;
  }
  .float-chip {
    position: absolute;
    z-index: 3;
    background: #faf8ee;
    color: #124c3c;
    border: 2px solid #b9d7a0;
    border-radius: 999px;
    padding: 10px 18px;
    font-size: 17px;
    font-weight: 900;
    box-shadow: 4px 8px 20px rgba(3, 37, 31, 0.35);
    white-space: nowrap;
  }
  .fc-1 { top: 24px; left: -36px; }
  .fc-2 { top: 205px; right: -16px; background: #d8f48a; border-color: #d8f48a; }
  .fc-3 { bottom: 68px; left: -24px; }
  .fc-4 { bottom: 16px; right: 4px; background: #e3eddc; }

  /* ---------------- SLIDE 02: DANMAKU ---------------- */
  .two-col-wide {
    display: grid;
    grid-template-columns: 1.28fr 0.72fr;
    gap: 24px;
    flex: 1;
    min-height: 0;
  }
  .col-stack {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-height: 0;
  }
  .shot-cap {
    margin-top: 8px;
    font-size: 16px;
    font-weight: 800;
    color: #124c3c;
    text-align: center;
    flex-shrink: 0;
  }
  .feature-cards-row {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
    flex-shrink: 0;
  }
  .mini-card {
    background: #e3eddc;
    border-radius: 16px;
    padding: 13px 16px;
  }
  .mini-card strong {
    display: block;
    font-size: 17.5px;
    color: #124c3c;
    margin-bottom: 4px;
  }
  .mini-card span {
    font-size: 15px;
    color: #274a3f;
    line-height: 1.42;
  }

  /* ---------------- SLIDE 03: SCORING + PRESENCE ---------------- */
  .score-layout {
    display: grid;
    grid-template-columns: 470px 1fr 1fr;
    gap: 20px;
    flex: 1;
    min-height: 0;
  }
  .rule-box {
    background: #ffffff;
    border: 1.5px solid #d5e0d4;
    border-radius: 20px;
    padding: 18px 20px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 12px;
  }
  .rule-group h3 {
    font-size: 19px;
    font-weight: 900;
    color: #124c3c;
    margin-bottom: 6px;
  }
  .rule-group p {
    font-size: 15.5px;
    color: #274a3f;
    line-height: 1.48;
  }
  .badge-chips {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-top: 6px;
  }
  .badge-chip {
    background: #eef6e3;
    border: 1px solid #c5dfa7;
    border-radius: 10px;
    padding: 7px 10px;
    font-size: 15px;
    font-weight: 800;
    color: #0e6135;
    text-align: center;
  }
  .away-callout {
    background: #fff7e6;
    border: 1.5px solid #f0cf85;
    border-radius: 14px;
    padding: 12px 14px;
    font-size: 15px;
    line-height: 1.45;
    color: #5b3d0c;
  }
  .away-callout strong { color: #8a5600; }

  /* ---------------- SLIDE 04: ARCHIVE + UPGRADE ---------------- */
  .archive-layout {
    display: grid;
    grid-template-columns: 1.18fr 0.82fr;
    gap: 24px;
    flex: 1;
    min-height: 0;
  }
  .archive-left {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-height: 0;
  }
  .archive-cards {
    display: flex;
    flex-direction: column;
    gap: 14px;
    justify-content: space-between;
  }
  .a-card {
    background: #ffffff;
    border: 1.5px solid #d5e0d4;
    border-left: 6px solid #124c3c;
    border-radius: 18px;
    padding: 16px 20px;
  }
  .a-card.highlight {
    background: #124c3c;
    color: #ffffff;
    border-color: #124c3c;
    border-left-color: #d8f48a;
  }
  .a-card h3 {
    font-size: 20px;
    font-weight: 900;
    color: #124c3c;
    margin-bottom: 6px;
  }
  .a-card.highlight h3 { color: #d8f48a; }
  .a-card p {
    font-size: 16px;
    line-height: 1.5;
    color: #274a3f;
  }
  .a-card.highlight p { color: #e9f5dc; }

  /* ---------------- SLIDE 05: ARCHITECTURE (MATCHING card-3-cloud-architecture.png) ---------------- */
  .arch-map {
    display: grid;
    grid-template-columns: 336px 128px 524px 128px 336px;
    align-items: center;
    margin: 18px 0 22px;
    text-align: center;
    flex: 1;
  }
  .arch-side {
    background: #e0ecdc;
    border-radius: 28px;
    padding: 26px 20px;
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .arch-side svg {
    height: 82px;
    display: block;
    margin: 0 auto 14px;
  }
  .arch-side h2 {
    font-size: 30px;
    font-weight: 900;
    color: #124c3c;
    margin-bottom: 10px;
  }
  .arch-side p {
    font-size: 20.5px;
    line-height: 1.55;
    color: #163f34;
  }
  .arch-side .local-pill {
    margin-top: 14px;
    background: #ffffff;
    border: 1.5px solid #b9d7a0;
    border-radius: 14px;
    padding: 9px 12px;
    font-size: 17px;
    font-weight: 800;
    color: #0e6135;
  }
  .arch-cloud {
    background: #104d3a;
    color: #ffffff;
    border-radius: 30px;
    padding: 22px 24px;
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .arch-cloud h2 {
    font-size: 30px;
    font-weight: 900;
    margin-bottom: 4px;
  }
  .arch-cloud .cloud-sub {
    font-size: 16.5px;
    color: #d8f48a;
    font-weight: 700;
    margin-bottom: 10px;
  }
  .arch-cloud .layer {
    background: #fffcf1;
    color: #164535;
    padding: 12px 14px;
    border-radius: 15px;
    margin-top: 11px;
    font-size: 19.5px;
    line-height: 1.4;
  }
  .arch-cloud .layer strong {
    display: block;
    color: #09643f;
    font-size: 21px;
    margin-bottom: 2px;
  }
  .arch-arrow {
    font-size: 18px;
    font-weight: 800;
    color: #163f34;
    line-height: 1.3;
  }
  .arch-arrow svg {
    display: block;
    margin: 10px auto;
  }
"""


def build_slides_html(logo_uri: str, shots: dict[str, str]) -> list[tuple[str, str]]:
    slides: list[tuple[str, str]] = []

    def make_section(idx: int, label: str, inner_html: str, extra_cls: str = "") -> str:
        return f"""
        <section class="slide {extra_cls}">
          <header class="s-head">
            <img class="logo" src="{logo_uri}" alt="SOIL Class" />
            <span class="ver-label">雲端加分版　 /　 v0.7.0</span>
          </header>
          {inner_html}
          <footer class="s-foot">
            <b>0{idx}　 /　 {label}</b>
            <a href="https://github.com/chunyifish/SOIL-Class/releases/tag/v0.7.0">下載雲端加分版免安裝執行檔　 ↗　 github.com/chunyifish/SOIL-Class</a>
          </footer>
        </section>
        """

    # 01 Hero
    s1 = make_section(
        1,
        "雲端加分版總覽",
        f"""
        <div class="hero-body">
          <div>
            <span class="hero-kicker">延續 300 人雲端穩定度 × 四大課堂新能力</span>
            <h1 class="hero-h1">課堂升溫，<br><em>不靠排榜</em></h1>
            <p class="hero-p">
              在七大題型與截圖即出題之上，加上全螢幕匿名彈幕、低調計分與 4 枚成就獎章、離開畫面溫和提醒，以及下課一鍵雙檔封存並自動清理雲端。
            </p>
            <div class="hero-pills">
              <div class="hero-pill"><strong>💬 8 軌道匿名彈幕</strong><span style="opacity:.92">Alt+B 飛越投影片、Alt+L 完整彈幕牆</span></div>
              <div class="hero-pill"><strong>🏅 低調計分無名次</strong><span style="opacity:.92">自動給分＋4 獎章＋Gemini 背景盲評</span></div>
              <div class="hero-pill"><strong>👀 離開畫面偵測</strong><span style="opacity:.92">即時掌握專注狀態、絕不扣分</span></div>
              <div class="hero-pill"><strong>📦 下課雙檔清雲端</strong><span style="opacity:.92">6 分頁 .xlsx＋離線 .html，免費額度 &lt;1%</span></div>
            </div>
          </div>
          <div class="hero-visual">
            <div class="orbit-ring"></div>
            <div class="hero-phone"><img src="{shots['p07']}" alt="雲端加分版學生手機端畫面" /></div>
            <div class="float-chip fc-1">🏅 全勤・⚡ 手快・🎯 神準</div>
            <div class="float-chip fc-2">💬 匿名彈幕即時發問</div>
            <div class="float-chip fc-3">個人積分僅自己可見</div>
            <div class="float-chip fc-4">GitHub Pages /plus/ 免裝 App</div>
          </div>
        </div>
        """,
        extra_cls="hero",
    )
    slides.append(("01-雲端加分版總覽.png", s1))

    # 02 Danmaku & Danmaku Wall
    s2 = make_section(
        2,
        "全螢幕彈幕與彈幕牆",
        f"""
        <h1 class="s-title">全螢幕匿名彈幕 × 完整彈幕牆即時加分</h1>
        <p class="s-lead">不打斷投影片講解，讓內向學生也能隨時匿名提問；精彩發言一鍵放大討論並默默加分。</p>
        <div class="two-col-wide">
          <div class="col-stack">
            <div class="frame" style="flex:1">
              <img src="{shots['p02']}" alt="8 軌道全螢幕匿名彈幕實機畫面" />
              <div class="shot-cap">實機畫面｜按 <span class="kbd">Alt+B</span> 開關全螢幕 8 軌道匿名彈幕（點空白處可暫停細看）</div>
            </div>
            <div class="feature-cards-row">
              <div class="mini-card">
                <strong>🛡️ 預設全程匿名</strong>
                <span>投影片上不顯示姓名，降低舉手恐懼；4 秒冷卻防止洗版。</span>
              </div>
              <div class="mini-card">
                <strong>🎯 8 軌道防追撞</strong>
                <span>自動錯開垂直軌道、高對比字牌，不遮擋核心投影片內容。</span>
              </div>
              <div class="mini-card">
                <strong>🔇 單人靜音保護</strong>
                <span>老師端保有實名對應，遇離題留言可一鍵靜音單一學生。</span>
              </div>
            </div>
          </div>
          <div class="frame">
            <img src="{shots['p03_panel']}" alt="完整彈幕牆實機畫面" />
            <div class="shot-cap">按 <span class="kbd">Alt+L</span> 開啟彈幕牆：搜尋、放大聚焦、一鍵 +2/+5</div>
          </div>
        </div>
        """,
    )
    slides.append(("02-匿名彈幕與彈幕牆.png", s2))

    # 03 Low-key Scoring + Gemini Blind Eval + Presence
    s3 = make_section(
        3,
        "低調計分與在線檢視",
        f"""
        <h1 class="s-title">低調計分、4 大獎章與離開畫面溫和提醒</h1>
        <p class="s-lead">依姓名排序不列排名，拿掉比較焦慮；AI 於背景靜默盲評作答品質，切頁偵測僅作關懷絕不扣分。</p>
        <div class="score-layout">
          <div class="rule-box">
            <div class="rule-group">
              <h3>✨ 自動得分規則</h3>
              <p>作答 <strong>+10</strong>、答對 <strong>+5</strong>、每題前 3 名搶先 <strong>+5</strong>、發彈幕 <strong>+2</strong>（每堂上限 20）；老師也可於計分牆或抽籤時手動 <strong>+1 / +2 / +5 / -1</strong>。</p>
            </div>
            <div class="rule-group">
              <h3>🤖 Gemini 背景盲評品質給分</h3>
              <p>簡答與文字雲收題後，自動於背景以 <strong>gemini-3.5-flash-lite</strong> 盲評（不送姓名、反字數偏誤）給予 <strong>+0 / +1 / +3</strong> 參考加分，零手動負擔。</p>
            </div>
            <div class="rule-group">
              <h3>🏅 4 枚成就獎章（每枚 +15）</h3>
              <div class="badge-chips">
                <div class="badge-chip">🏅 全勤參與</div>
                <div class="badge-chip">⚡ 手快搶答</div>
                <div class="badge-chip">🎯 神準作答</div>
                <div class="badge-chip">💬 熱烈發問</div>
              </div>
            </div>
            <div class="away-callout">
              <strong>👀 離開畫面偵測（絕不扣分）</strong><br>
              學生切分頁或鎖屏即時更新在線人數與狀態，僅作教學關懷與點名參考。
            </div>
          </div>
          <div class="frame">
            <img src="{shots['p04_panel']}" alt="低調計分與 4 獎章實機畫面" />
            <div class="shot-cap">積分加分分頁｜依姓名排序・不列排名</div>
          </div>
          <div class="frame">
            <img src="{shots['p05_panel']}" alt="在線檢視與離開畫面偵測實機畫面" />
            <div class="shot-cap">在線檢視分頁｜即時標示離開畫面（不扣分）</div>
          </div>
        </div>
        """,
    )
    slides.append(("03-低調計分與在線檢視.png", s3))

    # 04 End-of-Class Archive + Auto Cloud Purge + Upgrade
    s4 = make_section(
        4,
        "下課封存與自動清雲端",
        f"""
        <h1 class="s-title">下課一鍵雙檔封存，確認落盤才自動清雲端</h1>
        <p class="s-lead">成績明細與課堂畫面完整留在老師電腦，同時確保免費 Supabase 專案永遠維持輕量、不累積個資。</p>
        <div class="archive-layout">
          <div class="archive-left">
            <div class="frame" style="flex:1.25">
              <img src="{shots['p06']}" alt="下課雙檔封存視窗實機畫面" />
              <div class="shot-cap">下課確認視窗｜一次輸出 .xlsx ＋ 離線 .html，確認寫入才清除雲端</div>
            </div>
            <div class="frame" style="flex:0.75">
              <img src="{shots['p01_crop']}" alt="雲端未清理課堂防呆補下載提醒" />
              <div class="shot-cap">防呆補救清單｜誤關或斷電，下次開啟自動提示補下載並清雲端</div>
            </div>
          </div>
          <div class="archive-cards">
            <div class="a-card">
              <h3>📊 互動與成績明細.xlsx（6 大分頁）</h3>
              <p>一次整理課堂總覽、學生積分與獎章（含班級名單出席比對）、各題作答統計、簡答文字雲、完整彈幕紀錄與 AI 品質評分明細，直接銜接平時成績登錄。</p>
            </div>
            <div class="a-card">
              <h3>🌐 課堂精華回顧.html（單檔離線）</h3>
              <p>內嵌所有題目截圖、統計長條圖、手繪畫廊、點圖疊加與精選彈幕，免連網點兩下即開，還附一鍵「匿名展示模式」與 PDF 列印排版。</p>
            </div>
            <div class="a-card highlight">
              <h3>🔄 既有大班版 v0.6.x 一鍵無痛升級</h3>
              <p>直接沿用原本的 Supabase 專案與教師授權碼！在主畫面「Supabase 雲端設定」按「一鍵部署」，自動套用向下相容升級腳本即可開課，原 v0.6.2 也能照常使用。</p>
            </div>
          </div>
        </div>
        """,
    )
    slides.append(("04-下課雙檔封存與清雲端.png", s4))

    # 05 Architecture Diagram (Standalone card-3-plus-architecture.png)
    arrow_svg = '<svg width="114" height="26"><path d="M4 13H110 M16 3L4 13L16 23 M98 3L110 13L98 23" fill="none" stroke="#458650" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    s5 = make_section(
        5,
        "雲端加分版系統架構",
        f"""
        <h1 class="s-title">雲端即時互動，下課自動落地封存並清雲端</h1>
        <div class="arch-map">
          <div class="arch-side">
            <svg viewBox="0 0 120 100" stroke="#176446" stroke-width="5" fill="none" stroke-linecap="round">
              <rect x="7" y="8" width="106" height="70" rx="6"/>
              <path d="M60 78V93M37 93H83M25 56V29H61M95 32V58H62"/>
            </svg>
            <h2>教師電腦</h2>
            <p>Windows 免安裝程式<br>截圖派題・彈幕與計分<br>背景 Gemini 品質盲評</p>
            <div class="local-pill">下課自動存檔本機<br>.xlsx ＋ 離線 .html</div>
          </div>

          <div class="arch-arrow">
            派題・加分 →
            {arrow_svg}
            ← 統計・匯出<br>下課自動清空
          </div>

          <div class="arch-cloud">
            <h2>教師的 Supabase 專案</h2>
            <div class="cloud-sub">向下相容 v0.6.x・一鍵部署升級・免費額度 &lt; 1%</div>
            <div class="layer">
              <strong>Edge Function · soil-class</strong>
              開課、入班、交卷、彈幕、加分、匯出與自動清理
            </div>
            <div class="layer">
              <strong>PostgreSQL 資料庫</strong>
              暫存題目、作答、彈幕、在線狀態與積分獎章
            </div>
            <div class="layer">
              <strong>私有 Storage</strong>
              暫存題目底圖與手繪筆跡（下課落盤即清空）
            </div>
          </div>

          <div class="arch-arrow">
            ← 作答・彈幕<br>在線心跳
            {arrow_svg}
            題目・積分 →
          </div>

          <div class="arch-side">
            <svg viewBox="0 0 120 100" stroke="#176446" stroke-width="5" fill="none" stroke-linecap="round">
              <rect x="33" y="4" width="54" height="92" rx="10"/>
              <path d="M53 14H67M54 85H66M47 48L57 58L75 37"/>
            </svg>
            <h2>學生手機</h2>
            <p>掃碼開 GitHub Pages<br>（/plus/ 免裝 App）<br>作答、匿名彈幕、看獎章</p>
            <div class="local-pill">切分頁自動回報在線<br>個人積分不列排名</div>
          </div>
        </div>
        <p class="note-bar">
          <strong>資料生命週期閉環：</strong>上課中由教師自有 Supabase 承載 300 人高併發；下課一鍵下載 <strong>6 分頁 .xlsx</strong> 與 <strong>離線 .html</strong> 並確認寫檔成功後，自動清除雲端資料列與圖片，長期使用不爆量、不殘留個資。
        </p>
        """,
    )
    slides.append(("05-雲端加分版系統架構.png", s5))

    return slides


def wrap_doc(body_sections: str, title: str = "SOIL Class 雲端加分版 v0.7.0 亮點介紹") -> str:
    return f"""<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8" />
<title>{title}</title>
<style>{BASE_CSS}</style>
</head>
<body>
{body_sections}
</body>
</html>"""


def build_gallery_html(card_files: list[str], logo_uri: str) -> str:
    titles = [
        "01｜雲端加分版總覽（課堂升溫，不靠排榜）",
        "02｜全螢幕 8 軌道匿名彈幕 × 完整彈幕牆",
        "03｜低調計分、4 成就獎章、Gemini 背景盲評與離開畫面偵測",
        "04｜下課一鍵雙檔封存、自動清雲端與 v0.6.x 一鍵升級",
        "05｜雲端加分版系統架構與資料生命週期閉環",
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
<title>SOIL Class 雲端加分版 v0.7.0 亮點圖卡總覽（5 張）</title>
<style>
  body {{ margin: 0; padding: 36px 24px 64px; background: #faf8ee; color: #163f34; font-family: "Microsoft JhengHei", "Noto Sans TC", sans-serif; }}
  .wrap {{ max-width: 1160px; margin: 0 auto; }}
  .hdr {{ display: flex; align-items: center; gap: 18px; margin-bottom: 10px; flex-wrap: wrap; }}
  .hdr img {{ height: 48px; }}
  h1 {{ color: #124c3c; margin: 0; font-size: 28px; }}
  p.lead {{ color: #3f5c52; margin: 0 0 24px; font-size: 16px; line-height: 1.6; }}
  .dl-row {{ display: flex; gap: 12px; flex-wrap: wrap; margin-bottom: 28px; }}
  .dl-btn {{ display: inline-block; background: #124c3c; color: #fff; text-decoration: none; font-weight: 800; padding: 10px 20px; border-radius: 999px; font-size: 15px; }}
  .dl-btn.soft {{ background: #e3eddc; color: #124c3c; }}
  figure {{ margin: 0 0 28px; background: #fff; border: 1px solid #d5e0d4; border-radius: 18px; padding: 14px; box-shadow: 0 6px 20px rgba(18,76,60,0.06); }}
  figure img {{ display: block; width: 100%; height: auto; border-radius: 10px; }}
  figcaption {{ margin-top: 10px; text-align: center; font-size: 14px; color: #3f5c52; font-weight: 700; }}
</style>
</head>
<body>
<div class="wrap">
  <div class="hdr">
    <img src="{logo_uri}" alt="SOIL Class Logo" />
    <h1>雲端加分版 v0.7.0 亮點圖卡總覽（5 張圖卡 ＋ 5 頁 PDF）</h1>
  </div>
  <p class="lead">專為 SOIL Class 雲端加分版（v0.7.0）打造的 5 頁亮點簡報與系統架構圖，全數採用實機截圖與官方 F3 向量 Logo。</p>
  <div class="dl-row">
    <a class="dl-btn" href="SOIL-Class-Plus-070.pdf">下載五頁介紹 PDF</a>
    <a class="dl-btn soft" href="SOIL-Class-Plus-070.zip">下載五張圖卡與 PDF（ZIP）</a>
  </div>
  {items}
</div>
</body>
</html>
"""


def main() -> None:
    logo_uri = file_to_data_uri(LOGO_PNG, "image/png")

    shots = {
        "p01_crop": png_to_uri(PLUS_SHOTS / "plus-01-dashboard.png", max_w=1240, crop_box=(220, 1412, 1460, 1682)),
        "p02": png_to_uri(PLUS_SHOTS / "plus-02-danmaku-live.png", max_w=1500),
        "p03_panel": png_to_uri(PLUS_SHOTS / "plus-03-danmaku-wall.png", max_w=960, crop_box=(26, 26, 936, 1370)),
        "p04_panel": png_to_uri(PLUS_SHOTS / "plus-04-lowkey-scores.png", max_w=960, crop_box=(26, 26, 936, 1370)),
        "p05_panel": png_to_uri(PLUS_SHOTS / "plus-05-presence-away.png", max_w=960, crop_box=(26, 26, 936, 1370)),
        "p06": png_to_uri(PLUS_SHOTS / "plus-06-end-class-export.png", max_w=1600, crop_box=(160, 250, 2400, 1160)),
        "p07": png_to_uri(PLUS_SHOTS / "plus-07-student-plus.png", max_w=780),
    }

    slides = build_slides_html(logo_uri, shots)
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
        for fname, section_html in slides:
            page.set_content(wrap_doc(section_html), wait_until="load")
            page.wait_for_timeout(150)
            out_path = OUT_DIR / fname
            page.screenshot(path=str(out_path))
            print(f"Rendered {out_path.relative_to(ROOT)} ({out_path.stat().st_size / 1024:.1f} KB)")
            filenames.append(fname)

        # Copy standalone architecture card to assets/cards/card-3-plus-architecture.png
        arch_src = OUT_DIR / "05-雲端加分版系統架構.png"
        arch_dst = ASSETS_CARDS / "card-3-plus-architecture.png"
        shutil.copy2(arch_src, arch_dst)
        print(f"Copied {arch_dst.relative_to(ROOT)} ({arch_dst.stat().st_size / 1024:.1f} KB)")

        # Generate crisp 5-page vector-text PDF directly from combined slides
        all_html = wrap_doc("\n".join(sec for _, sec in slides))
        page.set_content(all_html, wait_until="load")
        page.wait_for_timeout(200)
        pdf_path = OUT_DIR / "SOIL-Class-Plus-070.pdf"
        page.pdf(
            path=str(pdf_path),
            width="1600px",
            height="900px",
            print_background=True,
            margin={"top": "0", "right": "0", "bottom": "0", "left": "0"},
        )
        print(f"Generated {pdf_path.relative_to(ROOT)} ({pdf_path.stat().st_size / 1024:.1f} KB)")

        ctx.close()
        browser.close()

    # Create ZIP bundle with all 5 PNGs + 5-page PDF
    zip_path = OUT_DIR / "SOIL-Class-Plus-070.zip"
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for fname in filenames:
            zf.write(OUT_DIR / fname, arcname=fname)
        zf.write(pdf_path, arcname=pdf_path.name)
    print(f"Packaged {zip_path.relative_to(ROOT)} ({zip_path.stat().st_size / 1024:.1f} KB)")

    gallery = OUT_DIR / "index.html"
    gallery.write_text(build_gallery_html(filenames, logo_uri), encoding="utf-8")
    print(f"Wrote {gallery.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
