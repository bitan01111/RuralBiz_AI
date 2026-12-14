# Verification Script for RuralBiz AI
$ErrorActionPreference = "Stop"

Write-Host "=== 1. AI Engine & Backend Lint + Tests ===" -ForegroundColor Cyan
Push-Location "$PSScriptRoot\..\backend"
.\.venv\Scripts\python.exe -m ruff check ..\ai_engine app tests
if ($LASTEXITCODE -ne 0) { Pop-Location; exit $LASTEXITCODE }
.\.venv\Scripts\python.exe -m pytest -v
if ($LASTEXITCODE -ne 0) { Pop-Location; exit $LASTEXITCODE }
Pop-Location

Write-Host "=== 2. Frontend Typecheck, Build & Unit Tests ===" -ForegroundColor Cyan
Push-Location "$PSScriptRoot\..\frontend"
npm run typecheck
if ($LASTEXITCODE -ne 0) { Pop-Location; exit $LASTEXITCODE }
npm run build
if ($LASTEXITCODE -ne 0) { Pop-Location; exit $LASTEXITCODE }
npm test
if ($LASTEXITCODE -ne 0) { Pop-Location; exit $LASTEXITCODE }
Pop-Location

Write-Host "All verification checks passed!" -ForegroundColor Green
