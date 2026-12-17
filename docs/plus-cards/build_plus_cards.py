#!/usr/bin/env python3
"""Render SOIL Class Plus v0.7.1 5-page highlight cards (PNG), 5-page PDF, ZIP bundle, and standalone architecture diagram."""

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
    margin-bottom: 20px;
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
    font-size: 46px;
    font-weight: 900;
    line-height: 1.18;
    letter-spacing: -0.02em;
    color: #124c3c;
    margin-bottom: 8px;
    flex-shrink: 0;
  }
  p.s-lead {
    font-size: 20.5px;
    color: #3f5c52;
    line-height: 1.46;
    margin-bottom: 18px;
    flex-shrink: 0;
  }
  .kbd {
    display: inline-block;
    background: #ffffff;
    color: #0e6135;
    border: 1.5px solid #b9d7a0;
    border-bottom-width: 3px;
    border-radius: 8px;
    padding: 0 8px;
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
    font-size: 20px;
    line-height: 1.48;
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
    margin-bottom: 16px;
  }
  .hero-h1 {
    font-size: 68px;
    font-weight: 900;
    line-height: 1.18;
    letter-spacing: -0.02em;
    color: #ffffff;
    margin-bottom: 16px;
  }
  .hero-h1 em {
    font-style: normal;
    color: #d8f48a;
  }
  .hero-p {
    font-size: 22px;
    line-height: 1.55;
    color: #e4f2e8;
    margin-bottom: 24px;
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
    font-size: 17px;
    line-height: 1.38;
    color: #ffffff;
  }
  .hero-pill strong {
    display: block;
    color: #d8f48a;
    font-size: 18.5px;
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
    font-size: 16.5px;
    font-weight: 900;
    box-shadow: 4px 8px 20px rgba(3, 37, 31, 0.35);
    white-space: nowrap;
  }
  .fc-1 { top: 24px; left: -36px; }
  .fc-2 { top: 205px; right: -16px; background: #d8f48a; border-color: #d8f48a; }
  .fc-3 { bottom: 68px; left: -24px; }
  .fc-4 { bottom: 16px; right: 4px; background: #e3eddc; }

  /* ---------------- SLIDE 02: DANMAKU + BOARD ---------------- */
  .board-layout {
    display: grid;
    grid-template-columns: 600px 1fr;
    gap: 20px;
    flex: 1;
    min-height: 0;
  }
  .col-stack {
    display: flex;
    flex-direction: column;
    gap: 13px;
    min-height: 0;
  }
  .shot-cap {
    margin-top: 7px;
    font-size: 15px;
    font-weight: 800;
    color: #124c3c;
    text-align: center;
    flex-shrink: 0;
  }
  .trio-panels {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 13px;
    min-height: 0;
  }
  .p-panel {
    background: #ffffff;
    border: 1.5px solid #d5e0d4;
    border-radius: 18px;
    padding: 8px 9px 10px;
    display: flex;
    flex-direction: column;
    box-shadow: 0 10px 24px rgba(18, 76, 60, 0.06);
    min-height: 0;
  }
  .p-panel .p-img {
    flex: 1;
    min-height: 0;
    overflow: hidden;
    border-radius: 10px;
  }
  .p-panel .p-img img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
  }
  .p-panel .p-lbl {
    margin-top: 8px;
    background: #e3eddc;
    color: #124c3c;
    border-radius: 10px;
    padding: 7px 10px;
    font-size: 13.8px;
    line-height: 1.38;
    flex-shrink: 0;
  }
  .p-panel .p-lbl strong {
    display: block;
    font-size: 14.5px;
    color: #09643f;
    margin-bottom: 1px;
  }
  .rule-strip {
    background: #ffffff;
    border: 1.5px solid #d5e0d4;
    border-left: 6px solid #124c3c;
    border-radius: 16px;
    padding: 13px 16px;
    font-size: 15.2px;
    line-height: 1.48;
    color: #274a3f;
    flex-shrink: 0;
  }
  .rule-strip strong { color: #124c3c; }

  /* ---------------- SLIDE 03: DUAL VOICE + LIVE CAPTION + SHORT URL ---------------- */
  .voice-layout {
    display: grid;
    grid-template-columns: 1.34fr 0.66fr;
    gap: 22px;
    flex: 1;
    min-height: 0;
  }
  .voice-cards {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
    flex-shrink: 0;
  }
  .mini-card {
    background: #e3eddc;
    border-radius: 16px;
    padding: 13px 15px;
  }
  .mini-card.dark {
    background: #124c3c;
    color: #ffffff;
  }
  .mini-card strong {
    display: block;
    font-size: 17px;
    color: #124c3c;
    margin-bottom: 4px;
  }
  .mini-card.dark strong { color: #d8f48a; }
  .mini-card span {
    font-size: 14.5px;
    color: #274a3f;
    line-height: 1.42;
  }
  .mini-card.dark span { color: #e9f5dc; }

  /* ---------------- SLIDE 04: 3-FILE ARCHIVE + UPGRADE ---------------- */
  .archive-layout {
    display: grid;
    grid-template-columns: 1.15fr 0.85fr;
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
    gap: 12px;
    justify-content: space-between;
  }
  .a-card {
    background: #ffffff;
    border: 1.5px solid #d5e0d4;
    border-left: 6px solid #124c3c;
    border-radius: 17px;
    padding: 14px 18px;
  }
  .a-card.highlight {
    background: #124c3c;
    color: #ffffff;
    border-color: #124c3c;
    border-left-color: #d8f48a;
  }
  .a-card h3 {
    font-size: 18.5px;
    font-weight: 900;
    color: #124c3c;
    margin-bottom: 4px;
  }
  .a-card.highlight h3 { color: #d8f48a; }
  .a-card p {
    font-size: 15px;
    line-height: 1.46;
    color: #274a3f;
  }
  .a-card.highlight p { color: #e9f5dc; }

  /* ---------------- SLIDE 05: ARCHITECTURE ---------------- */
  .arch-map {
    display: grid;
    grid-template-columns: 350px 120px 516px 120px 350px;
    align-items: center;
    margin: 14px 0 20px;
    text-align: center;
    flex: 1;
  }
  .arch-side {
    background: #e0ecdc;
    border-radius: 28px;
    padding: 22px 18px;
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .arch-side svg {
    height: 76px;
    display: block;
    margin: 0 auto 12px;
  }
  .arch-side h2 {
    font-size: 29px;
    font-weight: 900;
    color: #124c3c;
    margin-bottom: 8px;
  }
  .arch-side p {
    font-size: 19.5px;
    line-height: 1.5;
    color: #163f34;
  }
  .arch-side .local-pill {
    margin-top: 12px;
    background: #ffffff;
    border: 1.5px solid #b9d7a0;
    border-radius: 14px;
    padding: 9px 12px;
    font-size: 16.5px;
    font-weight: 800;
    color: #0e6135;
    line-height: 1.38;
  }
  .arch-cloud {
    background: #104d3a;
    color: #ffffff;
    border-radius: 30px;
    padding: 20px 22px;
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .arch-cloud h2 {
    font-size: 29px;
    font-weight: 900;
    margin-bottom: 4px;
  }
  .arch-cloud .cloud-sub {
    font-size: 16px;
    color: #d8f48a;
    font-weight: 700;
    margin-bottom: 8px;
  }
  .arch-cloud .layer {
    background: #fffcf1;
    color: #164535;
    padding: 11px 14px;
    border-radius: 14px;
    margin-top: 10px;
    font-size: 18.5px;
    line-height: 1.38;
  }
  .arch-cloud .layer strong {
    display: block;
    color: #09643f;
    font-size: 20px;
    margin-bottom: 2px;
  }
  .arch-arrow {
    font-size: 17.5px;
    font-weight: 800;
    color: #163f34;
    line-height: 1.3;
  }
  .arch-arrow svg {
    display: block;
    margin: 9px auto;
  }
"""


def build_slides_html(logo_uri: str, shots: dict[str, str]) -> list[tuple[str, str]]:
    slides: list[tuple[str, str]] = []

    def make_section(idx: int, label: str, inner_html: str, extra_cls: str = "") -> str:
        return f"""
        <section class="slide {extra_cls}">
          <header class="s-head">
            <img class="logo" src="{logo_uri}" alt="SOIL Class" />
            <span class="ver-label">雲端加分版　 /　 v0.7.1</span>
          </header>
          {inner_html}
          <footer class="s-foot">
            <b>0{idx}　 /　 {label}</b>
            <a href="https://github.com/chunyifish/SOIL-Class/releases/tag/v0.7.1">下載雲端加分版教師包與執行檔　 ↗　 github.com/chunyifish/SOIL-Class</a>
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
            <span class="hero-kicker">300 人雲端穩定度 × 全新 F3 向量標誌 × v0.7.1 旗艦升級</span>
            <h1 class="hero-h1">課堂升溫，<br><em>教學全程留檔</em></h1>
            <p class="hero-p">
              整合全螢幕匿名彈幕、低調計分課堂看板、雙引擎逐字稿與 5 語單列即時翻譯字幕、開課自動短網址，以及下課一鍵三檔封存並自動清理雲端。
            </p>
            <div class="hero-pills">
              <div class="hero-pill"><strong>🎙️ 雙引擎逐字稿＋5 語字幕</strong><span style="opacity:.92">Alt+N 靜默逐字稿、Alt+C 單列翻譯字幕</span></div>
              <div class="hero-pill"><strong>💬 匿名彈幕 × 課堂看板</strong><span style="opacity:.92">Alt+B 飛越螢幕、Alt+L 彈幕計分與在線</span></div>
              <div class="hero-pill"><strong>🔗 自動短網址 × 極簡 Dock</strong><span style="opacity:.92">is.gd 手打短址＋macOS 風格純圖示工具列</span></div>
              <div class="hero-pill"><strong>📦 下課三檔自動清雲端</strong><span style="opacity:.92">7 分頁 .xlsx＋離線 .html＋逐字稿 .md</span></div>
            </div>
          </div>
          <div class="hero-visual">
            <div class="orbit-ring"></div>
            <div class="hero-phone"><img src="{shots['p07']}" alt="雲端加分版學生手機端畫面" /></div>
            <div class="float-chip fc-1">🏅 全勤・⚡ 手快・🎯 神準</div>
            <div class="float-chip fc-2">💬 匿名彈幕即時發問</div>
            <div class="float-chip fc-3">個人積分不列排名</div>
            <div class="float-chip fc-4">GitHub Pages /plus/ ＋自動短址</div>
          </div>
        </div>
        """,
        extra_cls="hero",
    )
    slides.append(("01-雲端加分版總覽.png", s1))

    # 02 Danmaku + 課堂看板 + macOS Dock
    s2 = make_section(
        2,
        "匿名彈幕與課堂看板",
        f"""
        <h1 class="s-title">8 軌道匿名彈幕 × 課堂看板低調計分 × 極簡 Dock</h1>
        <p class="s-lead">底部瘦身為 macOS Dock 純圖示工具列；課堂看板整合彈幕牆、不排榜計分獎章與離開畫面溫和提醒。</p>
        <div class="board-layout">
          <div class="col-stack">
            <div class="frame" style="flex:1">
              <img src="{shots['p02']}" alt="8 軌道全螢幕匿名彈幕與極簡 Dock" />
              <div class="shot-cap">實機畫面｜<span class="kbd">Alt+B</span> 匿名彈幕＋全新 macOS 風格純圖示底部工具列</div>
            </div>
            <div class="rule-strip">
              <strong>低調計分與背景 Gemini 盲評：</strong>作答 +10、答對 +5、前 3 名搶先 +5、彈幕 +2（上限 20）與 4 枚獎章（🏅⚡🎯💬 各 +15），不列排名免焦慮；簡答／文字雲收題後由 <strong>Gemini 背景盲評給 +0/+1/+3</strong>（反字數偏誤），老師零負擔。
            </div>
          </div>
          <div class="trio-panels">
            <div class="p-panel">
              <div class="p-img"><img src="{shots['p03_panel']}" alt="課堂看板全部彈幕" /></div>
              <div class="p-lbl"><strong>Alt+L 彈幕牆</strong>搜尋、大字聚焦討論，一鍵 +2/+5 默默鼓勵。</div>
            </div>
            <div class="p-panel">
              <div class="p-img"><img src="{shots['p04_panel']}" alt="課堂看板積分加分" /></div>
              <div class="p-lbl"><strong>低調計分・無排行</strong>依姓名排序、4 獎章與手動 +1/+2/+5/-1。</div>
            </div>
            <div class="p-panel">
              <div class="p-img"><img src="{shots['p05_panel']}" alt="課堂看板在線檢視" /></div>
              <div class="p-lbl"><strong>離開畫面・絕不扣分</strong>即時標示切頁或鎖屏狀態，僅作關懷參考。</div>
            </div>
          </div>
        </div>
        """,
    )
    slides.append(("02-匿名彈幕與課堂看板.png", s2))

    # 03 NEW v0.7.1 Star Feature: Dual Voice Engine (Alt+N / Alt+C) + Auto Short URL
    s3 = make_section(
        3,
        "雙引擎逐字稿與翻譯字幕",
        f"""
        <h1 class="s-title">雙引擎逐字稿 × 5 語單列翻譯字幕 × 自動短網址</h1>
        <p class="s-lead">共用既有 Gemini API Key，音訊與逐字稿全留本機不上傳雲端；兩模式無縫切換且共用同一條教學時間軸。</p>
        <div class="voice-layout">
          <div class="col-stack">
            <div class="frame" style="flex:1">
              <img src="{shots['p08']}" alt="5 語單列即時翻譯字幕與自動短網址 QR 小卡" />
              <div class="shot-cap">v0.7.1 實機｜<span class="kbd">Alt+C</span> 貼底單列翻譯字幕＋右下角收合語言條＋自動短網址 QR 小卡</div>
            </div>
            <div class="voice-cards">
              <div class="mini-card">
                <strong>🎙️ Alt+N 靜默逐字稿</strong>
                <span>中文課零字幕干擾、16kHz 智慧靜音跳過更省額度，可設開課自動啟動。</span>
              </div>
              <div class="mini-card dark">
                <strong>🌐 Alt+C 5 語翻譯字幕</strong>
                <span>繁中／英／日／越／泰單列貼底滾動，開啟時工具列自動收合右下角避讓。</span>
              </div>
              <div class="mini-card">
                <strong>🔗 開課自動短網址</strong>
                <span>自動產生 is.gd／tinyurl 短址方便筆電手打；QR 預設走最穩 GitHub 原址。</span>
              </div>
            </div>
          </div>
          <div class="frame">
            <img src="{shots['p09_crop']}" alt="課堂逐字稿與字幕設定卡" />
            <div class="shot-cap">右下角設定小卡：雙模式切換、已錄段數與專有名詞詞表</div>
          </div>
        </div>
        """,
    )
    slides.append(("03-雙引擎逐字稿與翻譯字幕.png", s3))

    # 04 End-of-Class 3-File Archive + Auto Cloud Purge + Upgrade
    s4 = make_section(
        4,
        "下課三檔封存與清雲端",
        f"""
        <h1 class="s-title">下課一鍵三檔落地封存，確認寫檔才自動清雲端</h1>
        <p class="s-lead">成績明細、投影片互動畫面與完整課堂口述逐字稿一次存回本機，同時讓免費 Supabase 永遠保持輕量。</p>
        <div class="archive-layout">
          <div class="archive-left">
            <div class="frame" style="flex:1.28">
              <img src="{shots['p06']}" alt="下課三檔封存視窗實機畫面" />
              <div class="shot-cap">下課確認視窗｜自動結算尾音，一次產出 .xlsx ＋ .html ＋ .md 並清除雲端</div>
            </div>
            <div class="frame" style="flex:0.72">
              <img src="{shots['p01_crop']}" alt="雲端未清理課堂防呆補下載提醒" />
              <div class="shot-cap">防呆補救清單｜誤關或斷電，下次開啟自動提示補下載並清雲端</div>
            </div>
          </div>
          <div class="archive-cards">
            <div class="a-card">
              <h3>📊 互動與成績明細.xlsx（最高 7 分頁）</h3>
              <p>含課堂總覽、學生積分獎章（含名冊出席比對）、各題統計、簡答文字雲、彈幕與 AI 品質加分；有錄音時自動增列第 7 分頁「課堂逐字稿」。</p>
            </div>
            <div class="a-card">
              <h3>🌐 課堂精華回顧.html ＋ 📝 課堂逐字稿.md</h3>
              <p>單檔離線 HTML 內嵌截圖、手繪與教學時間軸（附匿名展示與印 PDF）；獨立 Markdown 逐字稿穿插出題節點，可直接貼入 NotebookLM 或 Word。</p>
            </div>
            <div class="a-card highlight">
              <h3>🔄 v0.7.0 免重部署 ｜ v0.6.x 一鍵無痛升級</h3>
              <p>已有 v0.7.0 專案直接換開 v0.7.1 執行檔即可使用；既有大班版 v0.6.x 沿用原授權碼按一次「一鍵部署」即可無痛升級，首次使用也提供完整教師包。</p>
            </div>
          </div>
        </div>
        """,
    )
    slides.append(("04-下課三檔封存與清雲端.png", s4))

    # 05 Architecture Diagram (Standalone card-3-plus-architecture.png)
    arrow_svg = '<svg width="108" height="24"><path d="M4 12H104 M15 3L4 12L15 21 M93 3L104 12L93 21" fill="none" stroke="#458650" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    s5 = make_section(
        5,
        "雲端加分版系統架構",
        f"""
        <h1 class="s-title">雲端承載大班互動，語音留本機、下課三檔清雲端</h1>
        <div class="arch-map">
          <div class="arch-side">
            <svg viewBox="0 0 120 100" stroke="#176446" stroke-width="5" fill="none" stroke-linecap="round">
              <rect x="7" y="8" width="106" height="70" rx="6"/>
              <path d="M60 78V93M37 93H83M25 56V29H61M95 32V58H62"/>
            </svg>
            <h2>教師電腦</h2>
            <p>Windows 免安裝程式<br>截圖派題・彈幕課堂看板<br>本機逐字稿與 5 語字幕</p>
            <div class="local-pill">下課三檔存本機（不上雲）<br>.xlsx ＋ .html ＋ 逐字稿.md</div>
          </div>

          <div class="arch-arrow">
            派題・加分 →
            {arrow_svg}
            ← 統計・匯出<br>下課自動清空
          </div>

          <div class="arch-cloud">
            <h2>教師的 Supabase 專案</h2>
            <div class="cloud-sub">v0.7.0 免重部署・v0.6.x 一鍵升級・免費額度 &lt; 1%</div>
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
            <h2>學生手機／筆電</h2>
            <p>掃碼或打短址（is.gd）<br>開 GitHub Pages（/plus/）<br>作答、匿名彈幕、看獎章</p>
            <div class="local-pill">切分頁自動回報在線<br>個人積分不列排名</div>
          </div>
        </div>
        <p class="note-bar">
          <strong>隱私與輕量雙重保護：</strong>雙引擎語音（<span class="kbd">Alt+N</span> 逐字稿／<span class="kbd">Alt+C</span> 5 語字幕）全程由本機直連 Gemini、<strong>不上傳 Supabase</strong>；下課確認寫入 <strong>.xlsx / .html / .md</strong> 後自動清除雲端資料列與圖片，免費空間永不爆量。
        </p>
        """,
    )
    slides.append(("05-雲端加分版系統架構.png", s5))

    return slides


def wrap_doc(body_sections: str, title: str = "SOIL Class 雲端加分版 v0.7.1 亮點介紹") -> str:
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
        "01｜雲端加分版 v0.7.1 總覽（課堂升溫，教學全程留檔）",
        "02｜8 軌道匿名彈幕 × 課堂看板低調計分 × 極簡 Dock",
        "03｜雙引擎逐字稿（Alt+N）× 5 語翻譯字幕（Alt+C）× 自動短網址",
        "04｜下課三檔落地封存、自動清雲端與免重部署升級",
        "05｜雲端加分版 v0.7.1 系統架構與隱私輕量閉環",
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
<title>SOIL Class 雲端加分版 v0.7.1 亮點圖卡總覽（5 張）</title>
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
    <h1>雲端加分版 v0.7.1 亮點圖卡總覽（5 張圖卡 ＋ 5 頁 PDF）</h1>
  </div>
  <p class="lead">專為 SOIL Class 雲端加分版（v0.7.1）打造的 5 頁亮點簡報與系統架構圖，全數採用 v0.7.1 實機截圖與官方 F3 向量 Logo。</p>
  <div class="dl-row">
    <a class="dl-btn" href="SOIL-Class-Plus-071.pdf">下載五頁介紹 PDF</a>
    <a class="dl-btn soft" href="SOIL-Class-Plus-071.zip">下載五張圖卡與 PDF（ZIP）</a>
  </div>
  {items}
</div>
</body>
</html>
"""


def main() -> None:
    logo_uri = file_to_data_uri(LOGO_PNG, "image/png")

    shots = {
        "p01_crop": png_to_uri(PLUS_SHOTS / "plus-01-dashboard.png", max_w=1240, crop_box=(220, 1520, 1460, 1790)),
        "p02": png_to_uri(PLUS_SHOTS / "plus-02-danmaku-live.png", max_w=1500),
        "p03_panel": png_to_uri(PLUS_SHOTS / "plus-03-danmaku-wall.png", max_w=960, crop_box=(26, 26, 936, 1370)),
        "p04_panel": png_to_uri(PLUS_SHOTS / "plus-04-lowkey-scores.png", max_w=960, crop_box=(26, 26, 936, 1370)),
        "p05_panel": png_to_uri(PLUS_SHOTS / "plus-05-presence-away.png", max_w=960, crop_box=(26, 26, 936, 1370)),
        "p06": png_to_uri(PLUS_SHOTS / "plus-06-end-class-export.png", max_w=1600, crop_box=(260, 260, 2300, 1170)),
        "p07": png_to_uri(PLUS_SHOTS / "plus-07-student-plus.png", max_w=780),
        "p08": png_to_uri(PLUS_SHOTS / "plus-08-live-caption-shorturl.png", max_w=1600),
        # Tight crop of the Voice & Caption Settings popover on right side of plus-09-voice-settings.png (2560x1440)
        "p09_crop": png_to_uri(PLUS_SHOTS / "plus-09-voice-settings.png", max_w=960, crop_box=(1838, 540, 2536, 1348)),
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

        arch_src = OUT_DIR / "05-雲端加分版系統架構.png"
        arch_dst = ASSETS_CARDS / "card-3-plus-architecture.png"
        shutil.copy2(arch_src, arch_dst)
        print(f"Copied {arch_dst.relative_to(ROOT)} ({arch_dst.stat().st_size / 1024:.1f} KB)")

        all_html = wrap_doc("\n".join(sec for _, sec in slides))
        page.set_content(all_html, wait_until="load")
        page.wait_for_timeout(200)
        pdf_path = OUT_DIR / "SOIL-Class-Plus-071.pdf"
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

    zip_path = OUT_DIR / "SOIL-Class-Plus-071.zip"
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
