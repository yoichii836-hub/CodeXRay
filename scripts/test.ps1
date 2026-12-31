$ErrorActionPreference = "Stop"
function Check { if ($LASTEXITCODE -ne 0) { throw "Command failed ($LASTEXITCODE)" } }
Set-Location "$PSScriptRoot\..\backend"
.\.venv\Scripts\python.exe -m pytest; Check
Set-Location ..\frontend
npm test; Check
