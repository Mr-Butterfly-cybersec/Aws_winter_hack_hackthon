$ErrorActionPreference = "Stop"
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$venvPy = Join-Path $dir ".venv\Scripts\python.exe"

if (-not (Test-Path $venvPy)) {
    Write-Host "Creating Python 3.11 virtual environment..."
    py -3.11 -m venv (Join-Path $dir ".venv")
    & $venvPy -m pip install --upgrade pip
    & $venvPy -m pip install pypdf pillow pymupdf
}

Write-Host "Starting Baidu Unlimited-OCR local fallback on http://127.0.0.1:8787 ..."
& $venvPy (Join-Path $dir "server.py")
