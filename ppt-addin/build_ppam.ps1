$ErrorActionPreference = "Stop"

$addinDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$basPath = Join-Path $addinDir "src\SoilBadges.bas"
$outPpam = Join-Path $addinDir "SOIL-Class-Badges.ppam"
$tempPpam = Join-Path $env:TEMP ("SOIL-Class-Badges-build-" + [guid]::NewGuid().ToString("N").Substring(0, 8) + ".ppam")
$injectScript = Join-Path $addinDir "inject_ribbon.py"

if (-not (Test-Path $basPath)) {
    throw "Missing VBA module: $basPath. Run python ppt-addin/build_assets.py first."
}

$ppt = $null
$pres = $null
try {
    $ppt = New-Object -ComObject PowerPoint.Application
    $pres = $ppt.Presentations.Add(0) # msoFalse = hidden window
    $pres.Slides.Add(1, 12) | Out-Null

    try {
        $pres.VBProject.VBComponents.Import($basPath) | Out-Null
    } catch {
        throw "ACCESS_VBOM_REQUIRED: PowerPoint 尚未開啟「信任存取 VBA 專案物件模型」。請在 PowerPoint 依序點選：檔案 → 選項 → 信任中心 → 信任中心設定 → 巨集設定 → 勾選「信任存取 VBA 專案物件模型」後重新執行建置。"
    }

    # Save to a unique temp filename first to avoid name collision with an already-loaded SOIL-Class-Badges.ppam
    # ppSaveAsOpenXMLAddIn = 30
    $pres.SaveAs($tempPpam, 30)
    $pres.Close()
    $pres = $null
} finally {
    if ($pres -ne $null) {
        try { $pres.Close() } catch {}
    }
    if ($ppt -ne $null) {
        try {
            if ($ppt.Presentations.Count -eq 0) {
                $ppt.Quit()
            }
        } catch {}
        [System.Runtime.InteropServices.Marshal]::ReleaseComObject($ppt) | Out-Null
    }
}

try {
    python $injectScript $tempPpam
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to inject customUI14.xml into $tempPpam"
    }
    Move-Item -Path $tempPpam -Destination $outPpam -Force
} finally {
    if (Test-Path $tempPpam) {
        Remove-Item $tempPpam -Force -ErrorAction SilentlyContinue
    }
}

Write-Output "BUILD_SUCCESS: $outPpam"
