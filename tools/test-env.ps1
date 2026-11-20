# tools/test-env.ps1
# One-click local test environment for Outdaxius. Launched by Start-TestEnv.cmd at the repo root.
#
# Runs the whole system against its own database (outdaxius_sandbox) on its own ports, so it
# never touches dev data and can run alongside the normal dev servers (8000 / 5173):
#   backend  -> http://127.0.0.1:8100   (API docs at /docs)
#   frontend -> http://127.0.0.1:5180
#
#   Start-TestEnv.cmd           install what's missing, prepare the DB, start both, open browser
#   Start-TestEnv.cmd -Reset    same, but re-copy your project database into the sandbox first
#   Start-TestEnv.cmd -Stop     stop the sandbox servers
param(
    [switch]$Reset,
    [switch]$Stop
)

$ErrorActionPreference = "Stop"
$Root     = Split-Path -Parent $PSScriptRoot
$Backend  = Join-Path $Root "backend"
$Frontend = Join-Path $Root "frontend"
$Python   = Join-Path $Root "venv\Scripts\python.exe"
$ApiPort  = 8100
$WebPort  = 5180

function Step($msg) { Write-Host "`n==> $msg" -ForegroundColor Cyan }
function Fail($msg) { Write-Host "`nERROR: $msg" -ForegroundColor Red; exit 1 }

function Stop-Port($port) {
    Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
        ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
}

function Test-Port($port) {
    $client = New-Object System.Net.Sockets.TcpClient
    try { $client.Connect("127.0.0.1", $port); return $true } catch { return $false } finally { $client.Dispose() }
}

function Wait-Port($port, $name, $seconds = 60) {
    for ($i = 0; $i -lt $seconds; $i++) {
        if (Test-Port $port) { Write-Host "    $name is up on port $port" -ForegroundColor Green; return }
        Start-Sleep -Seconds 1
    }
    Fail "$name did not start on port $port within $seconds s - check its window for errors."
}

if ($Stop) {
    Step "Stopping sandbox servers"
    Stop-Port $ApiPort; Stop-Port $WebPort
    Write-Host "    Done."
    exit 0
}

# --- Prerequisites -------------------------------------------------------------------------
Step "Checking prerequisites"
if (-not (Test-Path $Python)) { Fail "Python venv not found at $Python. Create it with: python -m venv venv" }
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) { Fail "npm not found. Install Node 18+." }
if (-not (Test-Path (Join-Path $Backend ".env"))) { Fail "backend\.env missing. Copy backend\.env.example and fill it in." }
$pg = Get-Service postgresql* -ErrorAction SilentlyContinue | Where-Object Status -eq Running
if (-not $pg) { Fail "No running PostgreSQL service found. Start it from services.msc." }
Write-Host "    Python, npm, backend\.env, PostgreSQL ($($pg[0].Name)) OK"

# --- Dependencies (only reinstalled when the requirement files change) ---------------------
Step "Checking dependencies"
$reqFiles = @("requirements.txt", "requirements-dev.txt") | ForEach-Object { Join-Path $Backend $_ }
$reqHash  = ($reqFiles | ForEach-Object { (Get-FileHash $_).Hash }) -join ""
$reqStamp = Join-Path $Root "venv\.outdaxius-requirements"
if (-not (Test-Path $reqStamp) -or (Get-Content $reqStamp) -ne $reqHash) {
    Write-Host "    Installing backend requirements ..."
    & $Python -m pip install -q -r (Join-Path $Backend "requirements-dev.txt")
    if ($LASTEXITCODE) { Fail "pip install failed." }
    Set-Content -Path $reqStamp -Value $reqHash
}
$lock = Join-Path $Frontend "package-lock.json"
$installed = Join-Path $Frontend "node_modules\.package-lock.json"
if (-not (Test-Path $installed) -or (Get-Item $lock).LastWriteTime -gt (Get-Item $installed).LastWriteTime) {
    Write-Host "    Installing frontend packages ..."
    Push-Location $Frontend; npm install; $code = $LASTEXITCODE; Pop-Location
    if ($code) { Fail "npm install failed." }
}
Write-Host "    Up to date."

# --- Sandbox environment -------------------------------------------------------------------
# Environment variables take precedence over both .env files (python-dotenv and Vite never
# override what is already set), so this redirects the app without editing either file.
Push-Location $Backend
$env:DATABASE_URL = & $Python -m scripts.sandbox_db --print-url
Pop-Location
if (-not $env:DATABASE_URL) { Fail "Could not derive the sandbox DATABASE_URL from backend\.env." }
$env:APP_ENV      = "demo"
$env:CORS_ORIGINS = "http://127.0.0.1:$WebPort,http://localhost:$WebPort"
$env:VITE_API     = "http://127.0.0.1:$ApiPort/api"
$env:PYTHONIOENCODING = "utf-8"

Step "Stopping any previous sandbox servers"
Stop-Port $ApiPort; Stop-Port $WebPort

Step ("Preparing database outdaxius_sandbox" + $(if ($Reset) { " (reset)" } else { "" }))
Push-Location $Backend
$prepArgs = @("-m", "scripts.sandbox_db", "--prepare")
if ($Reset) { $prepArgs += "--reset" }
& $Python @prepArgs
$code = $LASTEXITCODE
Pop-Location
if ($code) { Fail "Database preparation failed (see output above)." }

# --- Servers -------------------------------------------------------------------------------
# Each server gets its own window (inheriting the variables above); close it to stop it.
Step "Starting backend and frontend"
Start-Process powershell -WorkingDirectory $Backend -ArgumentList @(
    "-NoExit", "-Command",
    "`$Host.UI.RawUI.WindowTitle = 'Outdaxius TEST backend :$ApiPort'; & '$Python' -m uvicorn app.main:app --port $ApiPort --reload"
)
Start-Process powershell -WorkingDirectory $Frontend -ArgumentList @(
    "-NoExit", "-Command",
    "`$Host.UI.RawUI.WindowTitle = 'Outdaxius TEST frontend :$WebPort'; npm run dev -- --host 127.0.0.1 --port $WebPort --strictPort"
)
Wait-Port $ApiPort "Backend"
Wait-Port $WebPort "Frontend"

Start-Process "http://127.0.0.1:$WebPort"

Write-Host ""
Write-Host "Outdaxius test environment is running" -ForegroundColor Green
Write-Host "  App       http://127.0.0.1:$WebPort"
Write-Host "  API docs  http://127.0.0.1:$ApiPort/docs"
Write-Host "  Database  outdaxius_sandbox (a copy of your project database + demo data; the original is untouched)"
Write-Host ""
Write-Host "  Logins (password demo1234 for all):"
Write-Host "    owner@andes.demo       company owner"
Write-Host "    guide@andes.demo       field guide"
Write-Host "    client@outdaxius.demo  customer (book, pay with the demo provider, cancel)"
Write-Host "    owner@patagonia.demo   free-tier owner near plan limits"
Write-Host "    admin@outdaxius.demo   platform admin"
Write-Host ""
Write-Host "  Stop:  Start-TestEnv.cmd -Stop   (or close the two server windows)"
Write-Host "  Reset: Start-TestEnv.cmd -Reset  (fresh copy of your project database)"
