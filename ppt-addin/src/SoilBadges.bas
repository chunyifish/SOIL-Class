Attribute VB_Name = "SoilBadges"
Option Explicit

Public Sub OnInsertBadge(control As IRibbonControl)
    InsertBadgeByKey control.Tag
End Sub

Public Sub InsertBadgeByKey(ByVal rawKey As String)
    On Error GoTo ErrHandler

    Dim sld As Slide
    Set sld = GetCurrentSlide()
    If sld Is Nothing Then
        MsgBox ChrW(35531) & ChrW(20808) & ChrW(38283) & ChrW(21855) & ChrW(19968) & ChrW(20221) & ChrW(31777) & ChrW(22577) & ChrW(20006) & ChrW(36984) & ChrW(21462) & ChrW(25237) & ChrW(24433) & ChrW(29255) & ChrW(65292) & ChrW(20877) & ChrW(40670) & ChrW(36984) & ChrW(35201) & ChrW(25554) & ChrW(20837) & ChrW(30340) & " SOIL Class " & ChrW(27161) & ChrW(31456) & ChrW(12290), vbInformation, "SOIL Class " & ChrW(31777) & ChrW(22577) & ChrW(27161) & ChrW(31456) & ChrW(22686) & ChrW(30410) & ChrW(38598)
        Exit Sub
    End If

    Dim badgeKey As String
    badgeKey = LCase$(Trim$(rawKey))

    Dim svgContent As String
    Dim svgW As Single
    Dim svgH As Single

    Select Case badgeKey
        Case "true_false"
            svgContent = GetSvg_true_false()
            svgW = 384#: svgH = 168#
        Case "mcq_single"
            svgContent = GetSvg_mcq_single()
            svgW = 384#: svgH = 168#
        Case "mcq_multi"
            svgContent = GetSvg_mcq_multi()
            svgW = 384#: svgH = 168#
        Case "pin"
            svgContent = GetSvg_pin()
            svgW = 384#: svgH = 168#
        Case "drawing"
            svgContent = GetSvg_drawing()
            svgW = 384#: svgH = 168#
        Case "wordcloud"
            svgContent = GetSvg_wordcloud()
            svgW = 468#: svgH = 168#
        Case "short_answer"
            svgContent = GetSvg_short_answer()
            svgW = 384#: svgH = 168#
        Case Else
            Exit Sub
    End Select

    Dim tempPath As String
    tempPath = Environ$("TEMP") & "\soil_class_badge_" & badgeKey & ".svg"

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
    MsgBox ChrW(25554) & ChrW(20837) & " SVG " & ChrW(27161) & ChrW(31456) & ChrW(26178) & ChrW(30332) & ChrW(29983) & ChrW(37679) & ChrW(35492) & ChrW(65306) & Err.Description, vbExclamation, "SOIL Class " & ChrW(31777) & ChrW(22577) & ChrW(27161) & ChrW(31456) & ChrW(22686) & ChrW(30410) & ChrW(38598)
End Sub

Public Sub OnShowHelp(control As IRibbonControl)
    Dim msg As String
    msg = "SOIL Class " & ChrW(19971) & ChrW(22823) & ChrW(38988) & ChrW(22411) & ChrW(32020) & ChrW(21521) & ChrW(37327) & " SVG " & ChrW(27161) & ChrW(31456) & ChrW(20351) & ChrW(29992) & ChrW(25552) & ChrW(31034) & ChrW(65306) & vbCrLf & vbCrLf
    msg = msg & "1. " & ChrW(40670) & ChrW(36984) & ChrW(20219) & ChrW(19968) & ChrW(38988) & ChrW(22411) & ChrW(25353) & ChrW(37397) & ChrW(65292) & ChrW(26371) & ChrW(22312) & ChrW(30446) & ChrW(21069) & ChrW(25237) & ChrW(24433) & ChrW(29255) & ChrW(20013) & ChrW(22830) & ChrW(25554) & ChrW(20837) & ChrW(32020) & ChrW(21521) & ChrW(37327) & " SVG " & ChrW(27161) & ChrW(31456) & ChrW(12290) & vbCrLf
    msg = msg & "2. " & ChrW(21487) & ChrW(30452) & ChrW(25509) & ChrW(25302) & ChrW(26355) & ChrW(21040) & ChrW(35282) & ChrW(33853) & ChrW(20006) & ChrW(31561) & ChrW(27604) & ChrW(20363) & ChrW(32302) & ChrW(25918) & ChrW(65292) & ChrW(25918) & ChrW(22823) & ChrW(25237) & ChrW(24433) & ChrW(20063) & ChrW(19981) & ChrW(22833) & ChrW(30495) & ChrW(12290) & vbCrLf
    msg = msg & "3. " & ChrW(21491) & ChrW(37749) & ChrW(40670) & ChrW(36984) & ChrW(27161) & ChrW(31456) & " " & ChrW(8594) & ChrW(12300) & ChrW(36681) & ChrW(25563) & ChrW(28858) & ChrW(22294) & ChrW(26696) & ChrW(12301) & ChrW(65292) & ChrW(21363) & ChrW(21487) & ChrW(33258) & ChrW(30001) & ChrW(26356) & ChrW(25563) & ChrW(32972) & ChrW(26223) & ChrW(33394) & ChrW(12289) & ChrW(37002) & ChrW(26694) & ChrW(33287) & ChrW(22294) & ChrW(31034) & ChrW(38991) & ChrW(33394) & ChrW(12290) & vbCrLf
    msg = msg & "4. " & ChrW(27161) & ChrW(31456) & ChrW(25991) & ChrW(23383) & ChrW(24050) & ChrW(36681) & ChrW(28858) & ChrW(21521) & ChrW(37327) & ChrW(22806) & ChrW(26694) & ChrW(65292) & ChrW(36328) & ChrW(38651) & ChrW(33126) & ChrW(25773) & ChrW(25918) & ChrW(19981) & ChrW(26371) & ChrW(32570) & ChrW(23383) & ChrW(22411) & ChrW(25110) & ChrW(36305) & ChrW(29256) & ChrW(12290) & vbCrLf
    msg = msg & "5. " & ChrW(19978) & ChrW(35506) & ChrW(26178) & ChrW(22312) & " SOIL Class " & ChrW(25353) & " Alt+A " & ChrW(26694) & ChrW(36984) & ChrW(25237) & ChrW(24433) & ChrW(29255) & ChrW(65292) & "Gemini AI " & ChrW(26371) & ChrW(33258) & ChrW(21205) & ChrW(36776) & ChrW(35672) & ChrW(38988) & ChrW(22411) & ChrW(65281)
    MsgBox msg, vbInformation, "SOIL Class " & ChrW(31777) & ChrW(22577) & ChrW(27161) & ChrW(31456) & ChrW(22686) & ChrW(30410) & ChrW(38598)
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

Private Function GetSvg_true_false() As String
    Dim s As String
    s = s & "<svg xmlns=""http://www.w3.org/2000/svg"" width=""384"" height=""168"" viewBox=""0 0 384 168"">" & vbLf & "  <rect x=""3"" y=""3"" wi"
    s = s & "dth=""378"" height=""162"" rx=""81"" ry=""81"" fill=""#EBEBE6"" stroke=""#C6C6BE"" stroke-width=""3.5""/>" & vbLf & "  <g id=""icon"">" & vbLf & "  "
    s = s & "  <circle cx=""79"" cy=""84"" r=""18"" fill=""none"" stroke=""#3A3F3C"" stroke-width=""6.5""/>" & vbLf & "    <line x1=""107"" y1=""67"" "
    s = s & "x2=""131"" y2=""101"" stroke=""#3A3F3C"" stroke-width=""6.5"" stroke-linecap=""round""/>" & vbLf & "    <line x1=""131"" y1=""67"" x2="""
    s = s & "107"" y2=""101"" stroke=""#3A3F3C"" stroke-width=""6.5"" stroke-linecap=""round""/>" & vbLf & "  </g>" & vbLf & "  <g id=""label"">" & vbLf & "    <path d"
    s = s & "=""M223.5 78.8H177.3V53.4H223.5ZM216.9 63.5V59.1H183.9V63.5ZM216.9 73.2V68.8H183.9V73.2ZM232.3 108.4 230.2 114."
    s = s & "2Q223.3 114.3 218.7 114.3Q208.7 114.3 201.9 113.9Q195.1 113.4 190.5 111.2Q185.8 108.9 182.6 104.7Q177.3 112.3 "
    s = s & "172.5 115.7L168.1 110.5Q176.6 104.8 181.9 91.6L188 93.1Q187 96.1 185.4 99.3Q189.1 104.7 197.8 107.2V89H168.9V8"
    s = s & "3.2H231.7V89H204.3V95.5H227.9V101.2H204.3V107.9Q211.1 108.3 232.3 108.4Z"" fill=""#3A3F3C""/>" & vbLf & "    <path d=""M307.6"
    s = s & " 98.8H286.9V114.8H280.4V52.3H286.9V61.4H306.3V67.5H286.9V77H305.1V83.1H286.9V92.8H307.6ZM272 85.7Q272 107.8 25"
    s = s & "3.4 115.7L249.6 110.1Q261.9 105.2 264.3 95.9Q252.9 99 246.5 100.3L244.5 94.2Q258 91.7 265.6 88.8V82.6H247.2V76"
    s = s & ".7H265.6V67.4H246.1V61.3H265.6V52.3H272Z"" fill=""#3A3F3C""/>" & vbLf & "  </g>" & vbLf & "</svg>" & vbLf
    GetSvg_true_false = s
End Function

Private Function GetSvg_mcq_single() As String
    Dim s As String
    s = s & "<svg xmlns=""http://www.w3.org/2000/svg"" width=""384"" height=""168"" viewBox=""0 0 384 168"">" & vbLf & "  <rect x=""3"" y=""3"" wi"
    s = s & "dth=""378"" height=""162"" rx=""81"" ry=""81"" fill=""#EBEBE6"" stroke=""#C6C6BE"" stroke-width=""3.5""/>" & vbLf & "  <g id=""icon"">" & vbLf & "  "
    s = s & "  <circle cx=""95"" cy=""84"" r=""28"" fill=""none"" stroke=""#3A3F3C"" stroke-width=""6.5""/>" & vbLf & "    <circle cx=""95"" cy=""84"""
    s = s & " r=""11"" fill=""#3A3F3C""/>" & vbLf & "  </g>" & vbLf & "  <g id=""label"">" & vbLf & "    <path d=""M227.4 68.9H203.2V53.7H227.4ZM221.1 63.6V59.2H20"
    s = s & "9.6V63.6ZM197.5 68.9H173.1V53.7H197.5ZM191.2 63.6V59.2H179.4V63.6ZM231.7 105.9H203.6V115.2H197.2V105.9H169.1V1"
    s = s & "00.4H197.2V96.5H175.7V72.6H225.3V96.5H203.6V100.4H231.7ZM218.9 82.1V77.9H203.6V82.1ZM197.2 82.1V77.9H182V82.1Z"
    s = s & "M218.9 91.3V87H203.6V91.3ZM197.2 91.3V87H182V91.3Z"" fill=""#3A3F3C""/>" & vbLf & "    <path d=""M260.2 60.9 255.9 65.3Q252 6"
    s = s & "0.6 246.3 56.3L250.7 52Q257.5 57.5 260.2 60.9ZM306 76.4H291.8Q289 76.4 287.6 75Q286.2 73.7 286.2 70.1V53.1H303"
    s = s & ".9V66.4H292.1V70.1Q292.1 71.3 293.3 71.3H306ZM298.1 61.5V58H292.1V61.5ZM282.9 74.8 264.5 78.5 263.2 73.1Q264.5"
    s = s & " 72.7 264.5 71V53.1H282.2V66.4H270.3V72.2Q273 71.8 282.8 69.7ZM276.4 61.5V58H270.3V61.5ZM308 108.6 306.2 114.7"
    s = s & "Q299.2 114.8 291 114.8Q282 114.8 276.4 114.7Q270.7 114.6 265.1 112.8Q259.4 111 255.5 107.2Q251.2 113.7 249.1 1"
    s = s & "16L244.2 111.9Q252.8 101.8 254.4 91.7H245.6V85.6Q250.5 79.2 253.5 73.4H244.8V67.4H260.4V73.4Q257.3 79.4 252.8 "
    s = s & "85.9H260.6Q260.8 87.3 260.8 88.8Q260.8 95.2 258 101.7Q261.4 105 265.8 106.7Q270.3 108.5 277.9 108.7Q285.5 108."
    s = s & "9 291.5 108.9Q300.3 108.9 308 108.6ZM306.8 96.9H262.3V91.6H273V87.4H263.8V82H273V78.5H279.1V82H289.7V78.5H295."
    s = s & "9V82H304.9V87.4H295.9V91.6H306.8ZM289.7 91.6V87.4H279.1V91.6ZM281.3 101.5Q276.5 104.5 267.9 106.8L263.5 102Q26"
    s = s & "9.8 100.6 276.7 97.5ZM306.3 102.7 302.4 107.4Q295.5 104.2 288.5 102.3L292.4 97.6Q298.4 99.3 306.3 102.7Z"" fill"
    s = s & "=""#3A3F3C""/>" & vbLf & "  </g>" & vbLf & "</svg>" & vbLf
    GetSvg_mcq_single = s
End Function

Private Function GetSvg_mcq_multi() As String
    Dim s As String
    s = s & "<svg xmlns=""http://www.w3.org/2000/svg"" width=""384"" height=""168"" viewBox=""0 0 384 168"">" & vbLf & "  <rect x=""3"" y=""3"" wi"
    s = s & "dth=""378"" height=""162"" rx=""81"" ry=""81"" fill=""#EBEBE6"" stroke=""#C6C6BE"" stroke-width=""3.5""/>" & vbLf & "  <g id=""icon"">" & vbLf & "  "
    s = s & "  <rect x=""66"" y=""55"" width=""58"" height=""58"" rx=""13"" ry=""13"" fill=""none"" stroke=""#3A3F3C"" stroke-width=""6.5""/>"
    s = s & vbLf & "    <path d=""M81 84 L92 95 L111 73"" fill=""none"" stroke=""#3A3F3C"" stroke-width=""6.5"" stroke-linecap=""round"" st"
    s = s & "roke-linejoin=""round""/>" & vbLf & "  </g>" & vbLf & "  <g id=""label"">" & vbLf & "    <path d=""M223 63.1Q205.4 81.6 172 88L169 82.3Q185 79.8 194"
    s = s & ".4 75.7Q191.3 72 184.5 67.2Q177.9 70.8 173.4 72.4L169.6 67.6Q185 61.5 194.7 51.9L200.7 54.2Q199.6 55.6 197.5 5"
    s = s & "7.5H223ZM214.2 63.1H190.9Q190.6 63.5 189.7 64Q195.8 68.3 200.4 72.8Q208.6 68.4 214.2 63.1ZM231 88.8Q231 90 226"
    s = s & ".7 95Q222.4 100.1 217.3 103.6Q212.3 107.1 205.7 109.8Q199.2 112.5 191.1 114Q183.1 115.5 174.2 115.6L171.6 109."
    s = s & "6Q189.5 110 203 104.2Q199.8 100.2 193 95.1Q185.2 98.9 178 100.9L173.9 95.8Q194.2 90.5 208 76.8L214.1 79Q212.5 "
    s = s & "81 210.3 83.1H231ZM224.1 88.8H203.4Q202.6 89.5 198.5 92.1Q203.8 96 208.9 101.6Q219.1 96 224.1 88.8Z"" fill=""#3A"
    s = s & "3F3C""/>" & vbLf & "    <path d=""M260.2 61 255.9 65.3Q252 60.7 246.3 56.3L250.7 52Q257.5 57.6 260.2 61ZM306 76.4H291.8Q289"
    s = s & " 76.4 287.6 75.1Q286.2 73.8 286.2 70.2V53.2H303.9V66.4H292.1V70.2Q292.1 71.4 293.3 71.4H306ZM298.1 61.6V58.1H2"
    s = s & "92.1V61.6ZM282.9 74.9 264.5 78.5 263.2 73.2Q264.5 72.7 264.5 71V53.2H282.2V66.5H270.3V72.3Q273 71.9 282.8 69.8"
    s = s & "ZM276.4 61.6V58.1H270.3V61.6ZM308 108.7 306.2 114.7Q299.2 114.9 291 114.9Q282 114.9 276.4 114.8Q270.7 114.6 26"
    s = s & "5.1 112.8Q259.4 111.1 255.5 107.3Q251.2 113.8 249.1 116.1L244.2 111.9Q252.8 101.9 254.4 91.8H245.6V85.7Q250.5 "
    s = s & "79.2 253.5 73.5H244.8V67.4H260.4V73.5Q257.3 79.5 252.8 86H260.6Q260.8 87.4 260.8 88.9Q260.8 95.3 258 101.8Q261"
    s = s & ".4 105.1 265.8 106.8Q270.3 108.6 277.9 108.8Q285.5 109 291.5 109Q300.3 109 308 108.7ZM306.8 97H262.3V91.7H273V"
    s = s & "87.5H263.8V82.1H273V78.6H279.1V82.1H289.7V78.6H295.9V82.1H304.9V87.5H295.9V91.7H306.8ZM289.7 91.7V87.5H279.1V9"
    s = s & "1.7ZM281.3 101.6Q276.5 104.5 267.9 106.9L263.5 102.1Q269.8 100.7 276.7 97.6ZM306.3 102.8 302.4 107.5Q295.5 104"
    s = s & ".3 288.5 102.4L292.4 97.7Q298.4 99.4 306.3 102.8Z"" fill=""#3A3F3C""/>" & vbLf & "  </g>" & vbLf & "</svg>" & vbLf
    GetSvg_mcq_multi = s
End Function

Private Function GetSvg_pin() As String
    Dim s As String
    s = s & "<svg xmlns=""http://www.w3.org/2000/svg"" width=""384"" height=""168"" viewBox=""0 0 384 168"">" & vbLf & "  <rect x=""3"" y=""3"" wi"
    s = s & "dth=""378"" height=""162"" rx=""81"" ry=""81"" fill=""#EBEBE6"" stroke=""#C6C6BE"" stroke-width=""3.5""/>" & vbLf & "  <g id=""icon"">" & vbLf & "  "
    s = s & "  <path d=""M95 52 C79 52 67 64 67 80 C67 98 95 120 95 120 C95 120 123 98 123 80 C123 64 111 52 95 52 Z"" fill="""
    s = s & "none"" stroke=""#3A3F3C"" stroke-width=""6.5"" stroke-linejoin=""round""/>" & vbLf & "    <circle cx=""95"" cy=""79"" r=""9"" fill=""#3"
    s = s & "A3F3C""/>" & vbLf & "  </g>" & vbLf & "  <g id=""label"">" & vbLf & "    <path d=""M231.7 69.2H217.5V81.3H229.5V115.2H223.2V111.2H209.1V115.2H203V8"
    s = s & "1.3H211.2V52.4H217.5V63.2H231.7ZM223.2 105.1V87.3H209.1V105.1ZM200.5 98.5H168.9V92.9H182.1V88.3H170.6V82.8H182"
    s = s & ".1V78.8H170.7V53.6H198.9V78.8H187.8V82.8H199V88.3H187.8V92.9H200.5ZM194.2 73.7V59H187.8V73.7ZM193.4 61.6Q192.8"
    s = s & " 67.3 191.4 72.2L188.5 71.2Q189.8 66.7 190.4 60.8ZM182.1 73.7V59H175.5V73.7ZM180.6 71.1 177.7 72.1Q177.4 66.6 "
    s = s & "176.4 61.8L179.3 60.8Q180.2 65.5 180.6 71.1ZM201.1 110.6 196 111.9Q195.1 106.9 192.9 100.9L197.9 99.8Q200 104."
    s = s & "7 201.1 110.6ZM176.7 101.2Q176 109.5 173.4 115.6L168.2 113.2Q170.6 106.3 171.3 99.9ZM193.5 112.5 188.1 113.4Q1"
    s = s & "87.7 108.2 185.2 101.2L190.5 100.5Q192.5 106.3 193.5 112.5ZM184.7 114 179.3 114.7Q179.5 109.6 178 101.6L183.1 "
    s = s & "101Q184.5 106.9 184.7 114Z"" fill=""#3A3F3C""/>" & vbLf & "    <path d=""M305.1 115.3H298.8V111.5H253.7V115.1H247.6V53.4H305."
    s = s & "1ZM298.8 105.9V59H253.7V105.9ZM296.5 78.7H256.1V74.3H273.3V71.9H258.9V61.3H293.6V71.9H279.4V74.3H296.5ZM287.4 "
    s = s & "68V65.2H265.1V68ZM294.5 103.5H258.1V81.1H294.5ZM288.4 99.3V85.4H264.3V99.3ZM284.6 97H268V87.6H284.6ZM279.2 93."
    s = s & "6V91.1H273.4V93.6Z"" fill=""#3A3F3C""/>" & vbLf & "  </g>" & vbLf & "</svg>" & vbLf
    GetSvg_pin = s
End Function

Private Function GetSvg_drawing() As String
    Dim s As String
    s = s & "<svg xmlns=""http://www.w3.org/2000/svg"" width=""384"" height=""168"" viewBox=""0 0 384 168"">" & vbLf & "  <rect x=""3"" y=""3"" wi"
    s = s & "dth=""378"" height=""162"" rx=""81"" ry=""81"" fill=""#EBEBE6"" stroke=""#C6C6BE"" stroke-width=""3.5""/>" & vbLf & "  <g id=""icon"">" & vbLf & "  "
    s = s & "  <path d=""M107 55 L122 70 L85 107 L66 112 L71 93 Z"" fill=""none"" stroke=""#3A3F3C"" stroke-width=""6.5"" stroke-li"
    s = s & "necap=""round"" stroke-linejoin=""round""/>" & vbLf & "    <line x1=""97"" y1=""65"" x2=""112"" y2=""80"" stroke=""#3A3F3C"" stroke-wid"
    s = s & "th=""6.5"" stroke-linecap=""round""/>" & vbLf & "  </g>" & vbLf & "  <g id=""label"">" & vbLf & "    <path d=""M231.6 96H205.3V109.1Q205.3 111.6 203.8"
    s = s & " 113.2Q202.3 114.9 200.5 115.3Q198.8 115.7 192.4 115.7Q189.6 115.7 185.2 115.6L183.4 109.3Q189.3 109.5 192.9 1"
    s = s & "09.5Q196.6 109.5 197.7 109.3Q198.7 109.2 198.7 107V96H169.1V89.7H198.7V79H172.9V72.7H198.7V63.3Q188.5 64.3 173"
    s = s & ".9 64.8L171.8 58.9Q202.7 58.1 224.5 52.8L228.2 58.3Q220.5 60.4 205.3 62.5V72.7H227.6V79H205.3V89.7H231.6Z"" fil"
    s = s & "l=""#3A3F3C""/>" & vbLf & "    <path d=""M308.5 64.6 305.5 70.1Q299.3 67.6 295.9 65.6V68.3H277V65.3Q273.3 67.4 269 69.2L265."
    s = s & "2 64.3Q278.1 59.4 284.9 52.1L291.4 53.5Q291.2 54 290.7 54.6Q297.6 61.3 308.5 64.6ZM292.1 63.3Q289.3 61.4 286.7"
    s = s & " 58.6Q283.3 61.6 280.3 63.3ZM268.2 94.4 263.2 96.3Q262.9 94 262.3 92.4Q253.6 95.1 246.5 96.2L245 91.1Q250.4 86"
    s = s & ".5 255.9 77.2Q250.9 78.3 247.1 78.8L245.6 73.4Q252.2 67.1 256.7 52.5L262.6 54.6Q259.2 64.7 254 72Q256.9 71.6 2"
    s = s & "59.5 70.9Q260.7 69 262 65.9L267.1 69.2Q260.9 81.7 254 89.1Q257.2 88.5 261 87.3Q260.6 85.8 259.9 84.2L264.6 82."
    s = s & "4Q267.2 89.1 268.2 94.4ZM303.8 91H269V71.3H303.8ZM298 86V76.3H289.3V86ZM296.5 79Q295.8 81.6 294.2 84.7L290.6 8"
    s = s & "3.2Q291.7 81 292.9 77.6ZM283.7 86V76.3H274.8V86ZM282.3 83.3 278.5 84.8Q277.6 81.6 276.3 79.3L279.8 77.6Q281.2 "
    s = s & "79.9 282.3 83.3ZM301.8 115.9H295.7V114H276.9V115.9H270.8V94.2H301.8ZM295.7 101.9V99H276.9V101.9ZM295.7 109.2V1"
    s = s & "06.3H276.9V109.2ZM268.8 109.4 264 111.3Q263.9 106.2 261.8 99.3L266.3 98.1Q268.3 104 268.8 109.4ZM253.2 99.9Q25"
    s = s & "2.3 109.2 250.1 115.7L244.7 112.7Q247.1 106.1 247.8 98.1ZM261 112.4 255.5 113.9Q255.6 112.3 255.6 110.8Q255.6 "
    s = s & "105.5 254.8 99.8L259.7 99Q260.9 105.8 261 112.4Z"" fill=""#3A3F3C""/>" & vbLf & "  </g>" & vbLf & "</svg>" & vbLf
    GetSvg_drawing = s
End Function

Private Function GetSvg_wordcloud() As String
    Dim s As String
    s = s & "<svg xmlns=""http://www.w3.org/2000/svg"" width=""468"" height=""168"" viewBox=""0 0 468 168"">" & vbLf & "  <rect x=""3"" y=""3"" wi"
    s = s & "dth=""462"" height=""162"" rx=""81"" ry=""81"" fill=""#EBEBE6"" stroke=""#C6C6BE"" stroke-width=""3.5""/>" & vbLf & "  <g id=""icon"">" & vbLf & "  "
    s = s & "  <path d=""M87 109 L125 109 C135 109 142 102 142 93 C142 85 136 78 128 77 C125 64 114 56 101 56 C87 56 76 66 7"
    s = s & "5 80 C67 82 62 89 62 96 C62 103 68 109 76 109 Z"" fill=""none"" stroke=""#3A3F3C"" stroke-width=""6.5"" stroke-lineca"
    s = s & "p=""round"" stroke-linejoin=""round""/>" & vbLf & "  </g>" & vbLf & "  <g id=""label"">" & vbLf & "    <path d=""M236 110.3 232.1 116Q215.7 110 204.4 "
    s = s & "101.1Q192.2 110.8 176.1 115.5L172.5 109.8Q189.8 104.2 199.3 96.7Q191 88.2 185.3 73.3L191.5 70.8Q196.8 85.1 204"
    s = s & ".3 92.3Q212.1 84.7 216.8 69.5H173V63H200.6Q198.4 58.2 195.4 54L202.1 51.8Q205.9 58 207.8 63H235.5V69.5H223.9Q2"
    s = s & "18.5 87.1 209.5 96.7Q218.7 104.2 236 110.3Z"" fill=""#3A3F3C""/>" & vbLf & "    <path d=""M309.3 76.3H302.7V65.6H257.8V76.4H2"
    s = s & "51.3V59.4H277.6Q276.4 56.7 275.1 54.8L281.5 52.3Q283.7 55.8 285 59.4H309.3ZM311.7 95.9H283V109.9Q283 111.9 281"
    s = s & ".8 113.6Q280.6 115.3 277.5 115.6Q274.4 115.8 271.4 115.8Q269.1 115.8 267.6 115.7L265 109.5Q274.8 109.5 275.6 1"
    s = s & "09.3Q276.3 109 276.3 108V95.9H248.7V89.7H276.3V85Q282.6 81.8 287.3 78.5H261.1V72.3H299.2V78.5Q291.1 84.2 283 8"
    s = s & "8.8V89.7H311.7Z"" fill=""#3A3F3C""/>" & vbLf & "    <path d=""M386.4 78.7H380.2V67.8H359.4V83.3H353.1V67.8H332.7V78.8H326.3V6"
    s = s & "2.3H353.1V59H329V53.6H383.6V59H359.4V62.3H386.4ZM378.7 73.5Q370.9 74.9 362.5 75.4L360.9 70.9Q369.9 70.6 376.4 "
    s = s & "69.1ZM351.3 71.5 349.2 75.9Q343 74.3 334.1 73.6L335.9 69.3Q344.6 69.9 351.3 71.5ZM378.9 79.5 377 83.7Q369.1 81"
    s = s & ".9 361 81L363 76.7Q371.3 77.5 378.9 79.5ZM351.5 81.2Q343.7 83.1 335.1 84.2L333.4 79.8Q341.8 78.8 349.4 76.8ZM3"
    s = s & "82.9 91.4H330.1V86H382.9ZM388 100.7H370.1Q378.7 106.7 384.7 112.2L380 116.2Q377.1 113.4 375.5 112.1Q354.7 114."
    s = s & "3 331.3 115.1L329.9 110Q335.6 109.1 343.6 100.7H324.8V95.2H388ZM369.3 107.3Q367.8 106.2 363.9 103.8L367.4 100."
    s = s & "7H352.4Q347.3 106 342.3 109.3Q355.9 108.6 369.3 107.3Z"" fill=""#3A3F3C""/>" & vbLf & "  </g>" & vbLf & "</svg>" & vbLf
    GetSvg_wordcloud = s
End Function

Private Function GetSvg_short_answer() As String
    Dim s As String
    s = s & "<svg xmlns=""http://www.w3.org/2000/svg"" width=""384"" height=""168"" viewBox=""0 0 384 168"">" & vbLf & "  <rect x=""3"" y=""3"" wi"
    s = s & "dth=""378"" height=""162"" rx=""81"" ry=""81"" fill=""#EBEBE6"" stroke=""#C6C6BE"" stroke-width=""3.5""/>" & vbLf & "  <g id=""icon"">" & vbLf & "  "
    s = s & "  <path d=""M68 58 H122 C127 58 131 62 131 67 V95 C131 100 127 104 122 104 H88 L73 116 V104 H68 C63 104 59 100 "
    s = s & "59 95 V67 C59 62 63 58 68 58 Z"" fill=""none"" stroke=""#3A3F3C"" stroke-width=""6.5"" stroke-linejoin=""round""/>" & vbLf & "    "
    s = s & "<line x1=""77"" y1=""75"" x2=""113"" y2=""75"" stroke=""#3A3F3C"" stroke-width=""6"" stroke-linecap=""round""/>" & vbLf & "    <line x1"
    s = s & "=""77"" y1=""88"" x2=""101"" y2=""88"" stroke=""#3A3F3C"" stroke-width=""6"" stroke-linecap=""round""/>" & vbLf & "  </g>" & vbLf & "  <g id=""labe"
    s = s & "l"">" & vbLf & "    <path d=""M198.8 61.5H179.6Q175.7 65.5 172.2 67.4L168.1 63.2Q174.5 59.7 179.9 51.8L185.4 53.8L183.8 56."
    s = s & "4H198.8ZM231.1 61.5H208.2Q205.7 64.4 201.4 67.6L196.3 64.1Q203.3 59.5 208.3 52.1L213.8 54Q213.5 54.9 212.4 56."
    s = s & "4H231.1ZM222.2 67.1 216 68.5Q215.2 66.7 213.3 63.9L219.6 62.2Q221.6 65 222.2 67.1ZM192.2 67.1 185.6 68.5Q184.7"
    s = s & " 65.8 183.2 63.5L189.6 62.3Q191.4 64.8 192.2 67.1ZM228.8 110.3Q228.8 116.2 220.7 116.2Q219.6 116.2 218.4 116.1"
    s = s & "L216.4 110.1Q218.5 110.4 220.2 110.4Q221.2 110.4 221.9 109.8Q222.6 109.2 222.6 108.5V87.8H203V69.3H228.8ZM222."
    s = s & "6 76.3V74H209.3V76.3ZM222.6 83.2V80.7H209.3V83.2ZM197.4 87.8H178V115.8H171.7V69.3H197.4ZM191.1 76.3V74H178V76."
    s = s & "3ZM191.1 83.2V80.7H178V83.2ZM214.8 110.4H185.2V91H214.8ZM208.7 98.3V95.7H191.3V98.3ZM208.7 105.7V102.7H191.3V1"
    s = s & "05.7Z"" fill=""#3A3F3C""/>" & vbLf & "    <path d=""M307.5 63.2H285.6Q282.8 67.3 279.9 70.2L274.4 66.9Q280.9 60 284.6 52.1L29"
    s = s & "0.6 54.1Q290.1 55.3 288.9 57.5H307.5ZM275.4 63.2H257.2Q253.1 68.6 249.1 72.2L244.1 68.5Q251.8 61.4 256.2 52.7L"
    s = s & "262.3 54.6Q261.9 55.5 260.7 57.5H275.4ZM269.3 71.1 263.3 73.5Q261.8 69.7 259.2 66.1L265.5 64Q268.1 67.8 269.3 "
    s = s & "71.1ZM299.5 71.1 293.6 73.5Q292 70 289 66L295.2 64Q297.9 67.5 299.5 71.1ZM308.2 86.4 305.1 92.1Q300.8 90.9 292"
    s = s & ".1 87.2V90.4H260.7V87.3Q254.9 90.1 247.6 92L244.1 86.4Q266.5 80.7 275.1 69.7L281.2 71.9Q280.6 72.6 280 73.2Q29"
    s = s & "0.3 81.2 308.2 86.4ZM286.9 84.7Q281 81.6 276.2 77.4Q270.4 82.5 266.1 84.7ZM300.1 115.9H293.9V113.5H259.2V115.9"
    s = s & "H252.7V94.5H300.1ZM293.9 107.7V100.3H259.2V107.7Z"" fill=""#3A3F3C""/>" & vbLf & "  </g>" & vbLf & "</svg>" & vbLf
    GetSvg_short_answer = s
End Function
