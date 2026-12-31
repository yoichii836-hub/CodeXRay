$ErrorActionPreference = "Stop"
function Check { if ($LASTEXITCODE -ne 0) { throw "Command failed ($LASTEXITCODE)" } }
Set-Location "$PSScriptRoot\..\backend"
python -m venv .venv; Check
.\.venv\Scripts\python.exe -m pip install -r requirements.txt; Check
Set-Location ..\frontend
npm ci; Check
Write-Host "Setup complete. Now run scripts\start.ps1" -ForegroundColor Green
