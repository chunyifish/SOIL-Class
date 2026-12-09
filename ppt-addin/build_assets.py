#!/usr/bin/env python3
"""Generate PowerPoint Ribbon icons, customUI14.xml, and SoilBadges.bas from SVG badges."""

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ADDIN_DIR = ROOT / "ppt-addin"
SRC_DIR = ADDIN_DIR / "src"
ICONS_DIR = ADDIN_DIR / "icons"
SVG_DIR = ROOT / "assets" / "badges" / "svg"

PILL_FILL = (235, 235, 230, 255)   # #EBEBE6
PILL_STROKE = (190, 190, 182, 255) # #BEBEB6
FG_INK = (58, 63, 60, 255)         # #3A3F3C

BADGE_SPECS = [
    ("01-是非.svg", "true_false", "icon_true_false", "是非", 384, 168),
    ("02-單選.svg", "mcq_single", "icon_mcq_single", "單選", 384, 168),
    ("03-多選.svg", "mcq_multi", "icon_mcq_multi", "多選", 384, 168),
    ("04-點圖.svg", "pin", "icon_pin", "點圖", 384, 168),
    ("05-手繪.svg", "drawing", "icon_drawing", "手繪", 384, 168),
    ("06-文字雲.svg", "wordcloud", "icon_wordcloud", "文字雲", 468, 168),
    ("07-簡答.svg", "short_answer", "icon_short_answer", "簡答", 384, 168),
]


def draw_thick_line(draw: ImageDraw.ImageDraw, p1, p2, width: int, fill=FG_INK):
    draw.line([p1, p2], fill=fill, width=width)
    r = width / 2.0
    for x, y in (p1, p2):
        draw.ellipse([x - r, y - r, x + r, y + r], fill=fill)


def make_ribbon_icon(key: str, out_path: Path) -> None:
    """Draw a 256x256 supersampled rounded forest-green icon and downsample to 64x64."""
    size = 256
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Rounded square tile
    d.rounded_rectangle([12, 12, 244, 244], radius=56, fill=PILL_FILL, outline=PILL_STROKE, width=8)

    sw = 14
    if key == "true_false":
        # O on left, X on right
        d.ellipse([48, 92, 120, 164], outline=FG_INK, width=sw)
        draw_thick_line(d, (144, 96), (204, 160), sw)
        draw_thick_line(d, (204, 96), (144, 160), sw)
    elif key == "mcq_single":
        d.ellipse([66, 66, 190, 190], outline=FG_INK, width=sw)
        d.ellipse([104, 104, 152, 152], fill=FG_INK)
    elif key == "mcq_multi":
        d.rounded_rectangle([66, 66, 190, 190], radius=28, outline=FG_INK, width=sw)
        draw_thick_line(d, (96, 130), (118, 152), sw)
        draw_thick_line(d, (118, 152), (162, 104), sw)
    elif key == "pin":
        # Teardrop map pin
        d.ellipse([78, 60, 178, 160], outline=FG_INK, width=sw)
        # Mask bottom arc and draw smooth V tip
        d.polygon([(83, 128), (173, 128), (128, 198)], fill=PILL_FILL)
        draw_thick_line(d, (86, 130), (128, 196), sw)
        draw_thick_line(d, (170, 130), (128, 196), sw)
        d.ellipse([108, 90, 148, 130], fill=FG_INK)
    elif key == "drawing":
        # Diagonal pencil
        pts = [(154, 68), (188, 102), (106, 184), (66, 194), (76, 154)]
        for i in range(len(pts)):
            draw_thick_line(d, pts[i], pts[(i + 1) % len(pts)], sw)
        draw_thick_line(d, (134, 88), (168, 122), sw)
    elif key == "wordcloud":
        # Cloud silhouette built from circles + base rect, then hollowed
        outer = Image.new("L", (size, size), 0)
        od = ImageDraw.Draw(outer)
        od.ellipse([86, 74, 176, 164], fill=255)
        od.ellipse([54, 110, 126, 176], fill=255)
        od.ellipse([136, 104, 204, 176], fill=255)
        od.rectangle([86, 126, 172, 176], fill=255)

        inner = Image.new("L", (size, size), 0)
        idraw = ImageDraw.Draw(inner)
        pad = 14
        idraw.ellipse([86 + pad, 74 + pad, 176 - pad, 164 - pad], fill=255)
        idraw.ellipse([54 + pad, 110 + pad, 126 - pad, 176 - pad], fill=255)
        idraw.ellipse([136 + pad, 104 + pad, 204 - pad, 176 - pad], fill=255)
        idraw.rectangle([86, 126, 172, 176 - pad], fill=255)

        # Ring = outer - inner
        ring = Image.eval(outer, lambda x: x)
        ring_px = ring.load()
        in_px = inner.load()
        for y in range(size):
            for x in range(size):
                if in_px[x, y] > 128:
                    ring_px[x, y] = 0
        ink_layer = Image.new("RGBA", (size, size), FG_INK)
        img.paste(ink_layer, (0, 0), ring)
    elif key == "short_answer":
        # Speech bubble with tail + 2 lines
        d.rounded_rectangle([58, 68, 198, 166], radius=22, outline=FG_INK, width=sw)
        # Carve tail opening and draw tail
        d.rectangle([84, 152, 122, 174], fill=PILL_FILL)
        draw_thick_line(d, (88, 160), (88, 192), sw)
        draw_thick_line(d, (88, 192), (124, 160), sw)
        draw_thick_line(d, (92, 104), (164, 104), 12)
        draw_thick_line(d, (92, 132), (140, 132), 12)

    final = img.resize((64, 64), Image.Resampling.LANCZOS)
    final.save(out_path, "PNG")


def generate_custom_ui_xml() -> str:
    buttons = []
    for _, key, icon_id, label, _, _ in BADGE_SPECS:
        buttons.append(
            f'          <button id="btn_{key}" label="{label}" size="large" '
            f'image="{icon_id}" tag="{key}" onAction="OnInsertBadge" '
            f'screentip="插入「{label}」SVG 標章" '
            f'supertip="在目前投影片中央插入「{label}」純向量 SVG 標章，可任意拖曳縮放或右鍵「轉換為圖案」編輯顏色。"/>'
        )
    buttons_xml = "\n".join(buttons)
    return (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
        '<customUI xmlns="http://schemas.microsoft.com/office/2009/07/customui">\n'
        '  <ribbon>\n'
        '    <tabs>\n'
        '      <tab id="tabSoilClass" label="SOIL Class">\n'
        '        <group id="grpSoilBadges" label="插入互動題型標章（SVG）">\n'
        f'{buttons_xml}\n'
        '        </group>\n'
        '        <group id="grpSoilHelp" label="使用說明">\n'
        '          <button id="btn_soil_help" label="使用提示" size="large" imageMso="Info" '
        'onAction="OnShowHelp" screentip="SOIL Class 簡報標章說明" '
        'supertip="查看 SVG 標章調整方式與 SOIL Class 上課截圖出題提示。"/>\n'
        '        </group>\n'
        '      </tab>\n'
        '    </tabs>\n'
        '  </ribbon>\n'
        '</customUI>\n'
    )


def vba_string_builder_function(func_name: str, svg_text: str) -> str:
    """Emit a pure-ASCII VBA function returning svg_text safely under line limits."""
    assert svg_text.isascii(), f"{func_name} SVG must be pure ASCII for locale-safe VBA"
    # Normalize line endings to LF inside SVG
    normalized = svg_text.replace("\r\n", "\n")
    chunk_size = 110
    lines = [f"Private Function {func_name}() As String", "    Dim s As String"]
    for i in range(0, len(normalized), chunk_size):
        chunk = normalized[i : i + chunk_size]
        # Escape quotes and split newlines cleanly
        parts = chunk.split("\n")
        expr_pieces = []
        for idx, p in enumerate(parts):
            if p:
                escaped = p.replace('"', '""')
                expr_pieces.append(f'"{escaped}"')
            if idx < len(parts) - 1:
                expr_pieces.append("vbLf")
        expr = " & ".join(expr_pieces)
        if expr:
            lines.append(f"    s = s & {expr}")
    lines.append(f"    {func_name} = s")
    lines.append("End Function")
    return "\n".join(lines)


def generate_vba_module() -> str:
    svg_funcs = []
    select_cases = []
    for filename, key, _, label, w, h in BADGE_SPECS:
        svg_path = SVG_DIR / filename
        svg_text = svg_path.read_text(encoding="utf-8")
        func_name = f"GetSvg_{key}"
        svg_funcs.append(vba_string_builder_function(func_name, svg_text))
        select_cases.append(
            f'        Case "{key}"\n'
            f'            svgContent = {func_name}()\n'
            f'            svgW = {w}#: svgH = {h}#'
        )

    cases_code = "\n".join(select_cases)
    funcs_code = "\n\n".join(svg_funcs)

    # Note: Keep VBA source ASCII-safe or encode in UTF-8/CP950 cleanly when importing.
    # For maximum compatibility across Traditional Chinese Windows Office VBA IDE,
    # we use ChrW() for Chinese UI strings so the .bas file itself is 100% pure ASCII!
    def vba_unicode(text: str) -> str:
        parts = []
        buf = []
        for ch in text:
            if ord(ch) < 128 and ch not in ('"', "\n", "\r"):
                buf.append(ch)
            else:
                if buf:
                    parts.append('"' + "".join(buf) + '"')
                    buf = []
                if ch == "\n":
                    parts.append("vbCrLf")
                elif ch == '"':
                    parts.append('""""')
                else:
                    parts.append(f"ChrW({ord(ch)})")
        if buf:
            parts.append('"' + "".join(buf) + '"')
        return " & ".join(parts)

    msg_no_slide = vba_unicode("請先開啟一份簡報並選取投影片，再點選要插入的 SOIL Class 標章。")
    msg_err_prefix = vba_unicode("插入 SVG 標章時發生錯誤：")
    msg_title = vba_unicode("SOIL Class 簡報標章增益集")
    help_line1 = vba_unicode("SOIL Class 七大題型純向量 SVG 標章使用提示：")
    help_line2 = vba_unicode("1. 點選任一題型按鈕，會在目前投影片中央插入純向量 SVG 標章。")
    help_line3 = vba_unicode("2. 可直接拖曳到角落並等比例縮放，放大投影也不失真。")
    help_line4 = vba_unicode("3. 右鍵點選標章 →「轉換為圖案」，即可自由更換背景色、邊框與圖示顏色。")
    help_line5 = vba_unicode("4. 標章文字已轉為向量外框，跨電腦播放不會缺字型或跑版。")
    help_line6 = vba_unicode("5. 上課時在 SOIL Class 按 Alt+A 框選投影片，Gemini AI 會自動辨識題型！")

    return f'''Attribute VB_Name = "SoilBadges"
Option Explicit

Public Sub OnInsertBadge(control As IRibbonControl)
    InsertBadgeByKey control.Tag
End Sub

Public Sub InsertBadgeByKey(ByVal rawKey As String)
    On Error GoTo ErrHandler

    Dim sld As Slide
    Set sld = GetCurrentSlide()
    If sld Is Nothing Then
        MsgBox {msg_no_slide}, vbInformation, {msg_title}
        Exit Sub
    End If

    Dim badgeKey As String
    badgeKey = LCase$(Trim$(rawKey))

    Dim svgContent As String
    Dim svgW As Single
    Dim svgH As Single

    Select Case badgeKey
{cases_code}
        Case Else
            Exit Sub
    End Select

    Dim tempPath As String
    tempPath = Environ$("TEMP") & "\\soil_class_badge_" & badgeKey & ".svg"

    Dim fNum As Integer
    fNum = FreeFile
    Open tempPath For Output As #fNum
    Print #fNum, svgContent;
    Close #fNum

    Dim slideW As Single
    Dim slideH As Single
    slideW = ActivePresentation.PageSetup.SlideWidth
    slideH = ActivePresentation.PageSetup.SlideHeight

    ' Clean default size (~8.5% of slide height) while preserving exact SVG aspect ratio
    Dim targetH As Single
    Dim targetW As Single
    targetH = slideH * 0.085
    targetW = targetH * (svgW / svgH)

    Dim leftPos As Single
    Dim topPos As Single
    leftPos = (slideW - targetW) / 2#
    topPos = (slideH - targetH) / 2#

    Dim shp As Shape
    Set shp = sld.Shapes.AddPicture( _
        FileName:=tempPath, _
        LinkToFile:=msoFalse, _
        SaveWithDocument:=msoTrue, _
        Left:=leftPos, _
        Top:=topPos, _
        Width:=targetW, _
        Height:=targetH)

    shp.LockAspectRatio = msoTrue
    shp.Name = "SOIL_Badge_" & badgeKey
    shp.AlternativeText = "SOIL Class Badge: " & badgeKey

    On Error Resume Next
    shp.Select
    Kill tempPath
    On Error GoTo 0
    Exit Sub

ErrHandler:
    On Error Resume Next
    If Len(tempPath) > 0 Then Kill tempPath
    On Error GoTo 0
    MsgBox {msg_err_prefix} & Err.Description, vbExclamation, {msg_title}
End Sub

Public Sub OnShowHelp(control As IRibbonControl)
    Dim msg As String
    msg = {help_line1} & vbCrLf & vbCrLf
    msg = msg & {help_line2} & vbCrLf
    msg = msg & {help_line3} & vbCrLf
    msg = msg & {help_line4} & vbCrLf
    msg = msg & {help_line5} & vbCrLf
    msg = msg & {help_line6}
    MsgBox msg, vbInformation, {msg_title}
End Sub

Private Function GetCurrentSlide() As Slide
    On Error Resume Next
    If ActiveWindow Is Nothing Then Exit Function
    If ActivePresentation Is Nothing Then Exit Function

    Dim sld As Slide
    Set sld = ActiveWindow.View.Slide
    If Not sld Is Nothing Then
        Set GetCurrentSlide = sld
        Exit Function
    End If

    If ActiveWindow.Selection.SlideRange.Count > 0 Then
        Set GetCurrentSlide = ActiveWindow.Selection.SlideRange(1)
        Exit Function
    End If

    If ActivePresentation.Slides.Count > 0 Then
        Set GetCurrentSlide = ActivePresentation.Slides(1)
    End If
    On Error GoTo 0
End Function

{funcs_code}
'''


def main() -> None:
    SRC_DIR.mkdir(parents=True, exist_ok=True)
    ICONS_DIR.mkdir(parents=True, exist_ok=True)

    for _, key, icon_id, _, _, _ in BADGE_SPECS:
        icon_path = ICONS_DIR / f"{icon_id}.png"
        make_ribbon_icon(key, icon_path)
        print(f"Wrote {icon_path.relative_to(ROOT)}")

    ui_path = SRC_DIR / "customUI14.xml"
    ui_path.write_text(generate_custom_ui_xml(), encoding="utf-8")
    print(f"Wrote {ui_path.relative_to(ROOT)}")

    bas_path = SRC_DIR / "SoilBadges.bas"
    vba_text = generate_vba_module()
    assert vba_text.isascii(), "SoilBadges.bas must be pure ASCII for cross-locale VBA import"
    bas_path.write_text(vba_text, encoding="ascii", newline="\r\n")
    print(f"Wrote {bas_path.relative_to(ROOT)} ({len(vba_text)} bytes, pure ASCII=True)")


if __name__ == "__main__":
    main()
