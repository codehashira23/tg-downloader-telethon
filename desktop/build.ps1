# Build standalone Windows executable: desktop\dist\Shelfline.exe
$ErrorActionPreference = "Stop"

$DesktopDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $DesktopDir

Write-Host "1/3 Generating Shelfline Windows icon..." -ForegroundColor Cyan
python generate_icon.py

Write-Host "2/3 Ensuring desktop dependencies..." -ForegroundColor Cyan
python -m pip install --quiet -r requirements-desktop.txt

Write-Host "3/3 Building Shelfline.exe with PyInstaller..." -ForegroundColor Cyan
python -m PyInstaller --noconfirm --clean Shelfline.spec

$ExePath = Join-Path $DesktopDir "dist\Shelfline.exe"
if (Test-Path $ExePath) {
    $SizeMB = [Math]::Round((Get-Item $ExePath).Length / 1MB, 1)
    Write-Host "`nBuilt successfully: $ExePath ($SizeMB MB)" -ForegroundColor Green
} else {
    throw "Build finished without producing $ExePath"
}
