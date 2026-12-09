param(
    [switch]$Uninstall
)

$ErrorActionPreference = "Stop"

$addinName = "SOIL-Class-Badges"
$addinFile = "$addinName.ppam"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$sourcePath = Join-Path $scriptDir $addinFile
$targetDir = Join-Path $env:APPDATA "Microsoft\AddIns"
$targetPath = Join-Path $targetDir $addinFile
$regBase = "HKCU:\Software\Microsoft\Office\16.0\PowerPoint\AddIns"
$regKey = Join-Path $regBase $addinName

if ($Uninstall) {
    if (Test-Path $regKey) {
        Remove-Item $regKey -Recurse -Force
        Write-Host "[OK] 已移除 PowerPoint 增益集登錄項目。" -ForegroundColor Green
    } else {
        Write-Host "[INFO] 找不到已登錄的增益集項目。"
    }
    if (Test-Path $targetPath) {
        Remove-Item $targetPath -Force
        Write-Host "[OK] 已刪除 $targetPath" -ForegroundColor Green
    }
    Write-Host "`n完成！重新開啟 PowerPoint 後即會移除「SOIL Class」分頁。" -ForegroundColor Cyan
    exit 0
}

if (-not (Test-Path $sourcePath)) {
    Write-Host "[ERROR] 找不到 $sourcePath，請先執行 build_ppam.ps1 編譯增益集。" -ForegroundColor Red
    exit 1
}

New-Item -ItemType Directory -Path $targetDir -Force | Out-Null
try {
    Copy-Item -Path $sourcePath -Destination $targetPath -Force
} catch {
    Write-Host "[ERROR] 無法覆寫 $targetPath，因為 PowerPoint 目前開啟中。" -ForegroundColor Red
    Write-Host "請先關閉所有 PowerPoint 視窗，再重新執行一次安裝即可完成更新！" -ForegroundColor Yellow
    exit 1
}
Unblock-File -Path $targetPath -ErrorAction SilentlyContinue

New-Item -Path $regKey -Force | Out-Null
New-ItemProperty -Path $regKey -Name "Path" -Value $targetPath -PropertyType String -Force | Out-Null
New-ItemProperty -Path $regKey -Name "AutoLoad" -Value 1 -PropertyType DWord -Force | Out-Null

Write-Host "[OK] 已安裝 SOIL Class PowerPoint 增益集至：$targetPath" -ForegroundColor Green
Write-Host "[OK] 已啟用 PowerPoint 自動載入（AutoLoad=1）。" -ForegroundColor Green
Write-Host "`n請關閉並重新開啟 PowerPoint，功能區最右側就會出現「SOIL Class」分頁！" -ForegroundColor Cyan
