<#
.SYNOPSIS
Automates PostgreSQL database creation, Alembic migration, pgvector extension/HNSW setup, and scheme vector seeding.
.EXAMPLE
powershell -ExecutionPolicy Bypass -File .\scripts\setup_postgres_pgvector.ps1 -PostgresPassword "your_password"
#>
param(
    [string]$PostgresHost = "localhost",
    [int]$PostgresPort = 5432,
    [string]$PostgresUser = "postgres",
    [string]$PostgresPassword = "",
    [string]$DatabaseName = "ruralbiz_ai"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path "$PSScriptRoot\.."

if (-not $PostgresPassword) {
    $sec = Read-Host "Enter PostgreSQL password for user '$PostgresUser'" -AsSecureString
    $PostgresPassword = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto(
        [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
    )
}

# Locate psql binary if installed locally (e.g., PostgreSQL 18 on Windows)
$PsqlCmd = Get-Command psql -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source
if (-not $PsqlCmd) {
    $PsqlCmd = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\psql.exe" -ErrorAction SilentlyContinue |
        Sort-Object FullName -Descending |
        Select-Object -First 1 -ExpandProperty FullName
}

if (-not $PsqlCmd) {
    Write-Error "psql.exe not found. Either install PostgreSQL 16+ or run 'docker compose up -d postgres'."
    exit 1
}

Write-Host "Using psql: $PsqlCmd" -ForegroundColor Cyan
$env:PGPASSWORD = $PostgresPassword

# 1. Create database if it does not exist
$exists = & $PsqlCmd -h $PostgresHost -p $PostgresPort -U $PostgresUser -tAc "SELECT 1 FROM pg_database WHERE datname='$DatabaseName'"
if ($exists -ne "1") {
    Write-Host "Creating database '$DatabaseName'..." -ForegroundColor Cyan
    & $PsqlCmd -h $PostgresHost -p $PostgresPort -U $PostgresUser -c "CREATE DATABASE $DatabaseName;"
} else {
    Write-Host "Database '$DatabaseName' already exists." -ForegroundColor Green
}

# 2. Check pgvector availability inside Postgres
$hasVec = & $PsqlCmd -h $PostgresHost -p $PostgresPort -U $PostgresUser -d $DatabaseName -tAc "SELECT EXISTS(SELECT 1 FROM pg_available_extensions WHERE name='vector');"
if ($hasVec -eq "t") {
    Write-Host "Enabling pgvector extension on '$DatabaseName'..." -ForegroundColor Green
    & $PsqlCmd -h $PostgresHost -p $PostgresPort -U $PostgresUser -d $DatabaseName -c "CREATE EXTENSION IF NOT EXISTS vector;"
} else {
    Write-Warning "pgvector C extension is NOT installed in this local PostgreSQL server. Tables & JSON vectors will migrate cleanly, while native HNSW index requires pgvector extension (included automatically in docker-compose.yml pgvector/pgvector:pg16)."
}

# 3. Write/update gitignored .env cleanly (URL-encode special characters in password)
$EncodedPass = [System.Uri]::EscapeDataString($PostgresPassword)
$DbUrl = "postgresql+psycopg://${PostgresUser}:${EncodedPass}@${PostgresHost}:${PostgresPort}/${DatabaseName}"
$EnvPath = Join-Path $RepoRoot ".env"
if (-not (Test-Path $EnvPath)) {
    Copy-Item (Join-Path $RepoRoot ".env.example") $EnvPath
}
$envLines = Get-Content $EnvPath
$updated = $false
$newLines = foreach ($line in $envLines) {
    if ($line -match "^DATABASE_URL=") {
        $updated = $true
        "DATABASE_URL=$DbUrl"
    } else {
        $line
    }
}
if (-not $updated) { $newLines += "DATABASE_URL=$DbUrl" }
Set-Content -Path $EnvPath -Value $newLines -Encoding UTF8
Write-Host "Updated gitignored .env with PostgreSQL DATABASE_URL." -ForegroundColor Green

# 4. Run Alembic migrations, seed schemes, and synchronize pgvector HNSW index
Push-Location (Join-Path $RepoRoot "backend")
try {
    $env:DATABASE_URL = $DbUrl
    .\.venv\Scripts\python.exe -m alembic upgrade head
    if ($LASTEXITCODE -ne 0) {
        throw "Alembic migration failed with exit code $LASTEXITCODE"
    }
    .\.venv\Scripts\python.exe -c "
import os
from sqlalchemy.orm import sessionmaker
from app.core.database import build_engine
from app.core.pgvector_sync import ensure_pgvector_schema_and_sync
from app.services.scheme_service import SchemeService
eng = build_engine(os.environ['DATABASE_URL'])
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=eng)
with SessionLocal() as db:
    SchemeService(db).ensure_seeded()
    status = ensure_pgvector_schema_and_sync(db)
    print('pgvector sync result:', status)
eng.dispose()
"
    if ($LASTEXITCODE -ne 0) {
        throw "Scheme seeding / pgvector sync failed with exit code $LASTEXITCODE"
    }
} finally {
    $env:PGPASSWORD = ""
    Pop-Location
}

Write-Host "PostgreSQL + pgvector automation completed!" -ForegroundColor Green
