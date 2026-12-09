#!/usr/bin/env python3
"""Generate the 7 minimalist SOIL Class SVG slide badges with outlined vector text.

All text glyphs are converted from Microsoft JhengHei Bold (msjhbd.ttc) into pure
SVG <path> elements so the badges render identically on every computer with zero
font dependency, while remaining 100% vector-editable in PowerPoint.
"""

from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = Path(__file__).resolve().parent.parent
SVG_DIR = ROOT / "assets" / "badges" / "svg"
FONT_PATH = Path(r"C:\Windows\Fonts\msjhbd.ttc")

PILL_FILL = "#EBEBE6"
PILL_STROKE = "#C6C6BE"
FG = "#3A3F3C"

BADGES = [
    {
        "filename": "01-是非.svg",
        "key": "true_false",
        "label": "是非",
        "width": 384,
        "height": 168,
        "text_x": 164,
        "icon": """
    <circle cx="79" cy="84" r="18" fill="none" stroke="#3A3F3C" stroke-width="6.5"/>
    <line x1="107" y1="67" x2="131" y2="101" stroke="#3A3F3C" stroke-width="6.5" stroke-linecap="round"/>
    <line x1="131" y1="67" x2="107" y2="101" stroke="#3A3F3C" stroke-width="6.5" stroke-linecap="round"/>""",
    },
    {
        "filename": "02-單選.svg",
        "key": "mcq_single",
        "label": "單選",
        "width": 384,
        "height": 168,
        "text_x": 164,
        "icon": """
    <circle cx="95" cy="84" r="28" fill="none" stroke="#3A3F3C" stroke-width="6.5"/>
    <circle cx="95" cy="84" r="11" fill="#3A3F3C"/>""",
    },
    {
        "filename": "03-多選.svg",
        "key": "mcq_multi",
        "label": "多選",
        "width": 384,
        "height": 168,
        "text_x": 164,
        "icon": """
    <rect x="66" y="55" width="58" height="58" rx="13" ry="13" fill="none" stroke="#3A3F3C" stroke-width="6.5"/>
    <path d="M81 84 L92 95 L111 73" fill="none" stroke="#3A3F3C" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>""",
    },
    {
        "filename": "04-點圖.svg",
        "key": "pin",
        "label": "點圖",
        "width": 384,
        "height": 168,
        "text_x": 164,
        "icon": """
    <path d="M95 52 C79 52 67 64 67 80 C67 98 95 120 95 120 C95 120 123 98 123 80 C123 64 111 52 95 52 Z" fill="none" stroke="#3A3F3C" stroke-width="6.5" stroke-linejoin="round"/>
    <circle cx="95" cy="79" r="9" fill="#3A3F3C"/>""",
    },
    {
        "filename": "05-手繪.svg",
        "key": "drawing",
        "label": "手繪",
        "width": 384,
        "height": 168,
        "text_x": 164,
        "icon": """
    <path d="M107 55 L122 70 L85 107 L66 112 L71 93 Z" fill="none" stroke="#3A3F3C" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
    <line x1="97" y1="65" x2="112" y2="80" stroke="#3A3F3C" stroke-width="6.5" stroke-linecap="round"/>""",
    },
    {
        "filename": "06-文字雲.svg",
        "key": "wordcloud",
        "label": "文字雲",
        "width": 468,
        "height": 168,
        "text_x": 168,
        "icon": """
    <path d="M87 109 L125 109 C135 109 142 102 142 93 C142 85 136 78 128 77 C125 64 114 56 101 56 C87 56 76 66 75 80 C67 82 62 89 62 96 C62 103 68 109 76 109 Z" fill="none" stroke="#3A3F3C" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>""",
    },
    {
        "filename": "07-簡答.svg",
        "key": "short_answer",
        "label": "簡答",
        "width": 384,
        "height": 168,
        "text_x": 164,
        "icon": """
    <path d="M68 58 H122 C127 58 131 62 131 67 V95 C131 100 127 104 122 104 H88 L73 116 V104 H68 C63 104 59 100 59 95 V67 C59 62 63 58 68 58 Z" fill="none" stroke="#3A3F3C" stroke-width="6.5" stroke-linejoin="round"/>
    <line x1="77" y1="75" x2="113" y2="75" stroke="#3A3F3C" stroke-width="6" stroke-linecap="round"/>
    <line x1="77" y1="88" x2="101" y2="88" stroke="#3A3F3C" stroke-width="6" stroke-linecap="round"/>""",
    },
]


def text_to_svg_paths(
    font: TTFont,
    text: str,
    start_x: float,
    center_y: float,
    font_size: float = 72.0,
    letter_spacing: float = 4.0,
) -> list[str]:
    """Convert text string into a list of SVG <path d="..."/> strings centered vertically."""
    units_per_em = font["head"].unitsPerEm
    scale = font_size / units_per_em
    cmap = font.getBestCmap()
    glyph_set = font.getGlyphSet()
    hmtx = font["hmtx"]

    # Measure visual bounding box across all chars so the whole label centers cleanly on center_y
    from fontTools.pens.boundsPen import BoundsPen

    min_y = None
    max_y = None
    for ch in text:
        gname = cmap[ord(ch)]
        bp = BoundsPen(glyph_set)
        glyph_set[gname].draw(bp)
        if bp.bounds:
            _, y0, _, y1 = bp.bounds
            min_y = y0 if min_y is None else min(min_y, y0)
            max_y = y1 if max_y is None else max(max_y, y1)

    # Font Y increases upward; SVG Y increases downward.
    # For a font coordinate y, svg_y = baseline_y - y * scale.
    # Center of [min_y, max_y] maps to center_y:
    # baseline_y - ((min_y + max_y) / 2) * scale = center_y
    baseline_y = center_y + ((min_y + max_y) / 2.0) * scale

    paths: list[str] = []
    cursor_x = start_x
    for idx, ch in enumerate(text):
        gname = cmap[ord(ch)]
        svg_pen = SVGPathPen(glyph_set)
        # Affine transform: (xx, xy, yx, yy, dx, dy)
        # x' = scale * x + cursor_x
        # y' = -scale * y + baseline_y
        tpen = TransformPen(svg_pen, (scale, 0, 0, -scale, cursor_x, baseline_y))
        glyph_set[gname].draw(tpen)
        d = svg_pen.getCommands()
        if d:
            # Round coordinates cleanly to 1 decimal place to keep SVG compact and crisp
            paths.append(f'    <path d="{d}" fill="{FG}"/>')
        adv, _ = hmtx[gname]
        cursor_x += adv * scale
        if idx < len(text) - 1:
            cursor_x += letter_spacing
    return paths


def round_svg_path_numbers(path_el: str) -> str:
    import re

    def repl(m: re.Match) -> str:
        val = float(m.group(0))
        if abs(val - round(val)) < 0.05:
            return str(int(round(val)))
        return f"{val:.1f}"

    return re.sub(r"-?\d+\.\d+", repl, path_el)


def render_svg(font: TTFont, badge: dict) -> str:
    w = badge["width"]
    h = badge["height"]
    pill_w = w - 6
    pill_h = h - 6
    rx = pill_h // 2
    text_paths = [
        round_svg_path_numbers(p)
        for p in text_to_svg_paths(
            font,
            badge["label"],
            start_x=badge["text_x"],
            center_y=h / 2.0,
            font_size=72.0,
            letter_spacing=4.0,
        )
    ]
    text_block = "\n".join(text_paths)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">\n'
        f'  <rect x="3" y="3" width="{pill_w}" height="{pill_h}" rx="{rx}" ry="{rx}" '
        f'fill="{PILL_FILL}" stroke="{PILL_STROKE}" stroke-width="3.5"/>\n'
        f'  <g id="icon">{badge["icon"]}\n'
        f'  </g>\n'
        f'  <g id="label">\n'
        f'{text_block}\n'
        f'  </g>\n'
        f'</svg>\n'
    )


def main() -> None:
    font = TTFont(str(FONT_PATH), fontNumber=0)
    SVG_DIR.mkdir(parents=True, exist_ok=True)
    for badge in BADGES:
        svg_text = render_svg(font, badge)
        out = SVG_DIR / badge["filename"]
        out.write_text(svg_text, encoding="utf-8")
        print(f"Wrote {out.relative_to(ROOT)} ({len(svg_text)} bytes, pure ASCII={svg_text.isascii()})")


if __name__ == "__main__":
    main()
