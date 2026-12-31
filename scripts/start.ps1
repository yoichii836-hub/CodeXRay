$root = Split-Path $PSScriptRoot -Parent
Start-Process powershell -WorkingDirectory "$root\backend" -ArgumentList "-NoExit","-Command",".\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000"
Start-Process powershell -WorkingDirectory "$root\frontend" -ArgumentList "-NoExit","-Command","npm run dev"
Write-Host "Open http://localhost:5173"
