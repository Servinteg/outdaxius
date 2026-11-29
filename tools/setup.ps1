# tools/setup.ps1
# Prepares a fresh clone of Outdaxius on any Windows computer. Launched by Setup.cmd at the repo
# root. Safe to re-run: it only installs what is missing or out of date. See docs/NUEVO_EQUIPO.md.
#
#   Setup.cmd                              check tools, create venv, install deps, check .env files
#   Setup.cmd -SecretsFrom <folder>        same, copying the .env files in from <folder> first
#   Setup.cmd -ExportSecretsTo <folder>    copy this computer's .env files out to <folder> and stop
#
# Keep this file ASCII-only: Windows PowerShell 5.1 reads a BOM-less script as ANSI and garbles
# accented letters in the messages.
#
# The secrets folder holds three files: backend.env, frontend.env and vercel.env. Keep it in
# OneDrive Personal Vault (or a password manager), never in the repository or in email.
param(
    [string]$SecretsFrom,
    [string]$ExportSecretsTo
)

$ErrorActionPreference = "Stop"
$Root     = Split-Path -Parent $PSScriptRoot
$Backend  = Join-Path $Root "backend"
$Frontend = Join-Path $Root "frontend"
$Venv     = Join-Path $Root "venv"
$Python   = Join-Path $Venv "Scripts\python.exe"

# Versions this project is developed and deployed with. Others may work; these are known to.
$PythonVersion = "3.13"
$NodeMajor     = 22

# secrets-folder file name -> location inside the repo
$SecretFiles = [ordered]@{
    "backend.env"  = "backend\.env"
    "frontend.env" = "frontend\.env"
    "vercel.env"   = "scratchpad\vercel.env"
}
# backend\.env keys the app cannot run without (app/db/config.py, scripts/seed_demo.py)
$RequiredBackendKeys = @("DATABASE_URL", "SECRET_KEY", "CREDENTIALS_ENCRYPTION_KEY", "APP_ENV")

function Step($msg) { Write-Host "`n==> $msg" -ForegroundColor Cyan }
function Ok($msg)   { Write-Host "    $msg" -ForegroundColor Green }
function Warn($msg) { Write-Host "    AVISO: $msg" -ForegroundColor Yellow }
function Fail($msg) { Write-Host "`nERROR: $msg" -ForegroundColor Red; exit 1 }

# Any error this script does not handle itself must still fail the run, not exit 0 silently.
trap { Write-Host "`nERROR: $_" -ForegroundColor Red; exit 1 }

# Runs a native program and returns its stdout. Windows PowerShell 5.1 turns anything a native
# program writes to stderr into a terminating error under "Stop", so stderr is captured here
# instead; the caller decides from $LASTEXITCODE whether the run failed.
function Invoke-Native {
    $exe  = $args[0]
    $rest = @($args | Select-Object -Skip 1)   # always an array: a lone string splats wrongly
    $ErrorActionPreference = "Continue"
    $out = & $exe @rest 2>$null
    return $out
}

# Like Invoke-Native, but for installs: keeps stdout and stderr, and on failure prints the tail
# so the real cause (a locked file, a missing package) is visible instead of a bare "failed".
function Invoke-Install($what) {
    $exe  = $args[0]
    $rest = @($args | Select-Object -Skip 1)
    $ErrorActionPreference = "Continue"
    $log = & $exe @rest 2>&1 | ForEach-Object { "$_" }
    if ($LASTEXITCODE) {
        Write-Host ""
        $log | Select-Object -Last 20 | ForEach-Object { Write-Host "    | $_" -ForegroundColor DarkGray }
        Fail "$what fallo (salida arriba)."
    }
}

# Windows will not let npm or pip replace files a running program has open (EPERM), so a dev
# server left running in the background makes the install fail. Name it before trying.
function Assert-NotInUse($dir, $what) {
    $busy = Get-CimInstance Win32_Process |
        Where-Object { ($_.ExecutablePath -and $_.ExecutablePath.StartsWith($dir, [StringComparison]::OrdinalIgnoreCase)) -or
                       ($_.CommandLine -and $_.CommandLine.IndexOf($dir, [StringComparison]::OrdinalIgnoreCase) -ge 0) }
    if ($busy) {
        $list = ($busy | ForEach-Object { "$($_.Name) (PID $($_.ProcessId))" }) -join ", "
        Fail ("Hay programas usando $what`: $list. Deten el servidor (Ctrl+C en su ventana, o " +
              "'Stop-Process -Id <PID>') y vuelve a ejecutar Setup.cmd.")
    }
}

# A usable Python must load its standard library from disk, from any directory. The probe runs
# in an empty folder (a stray Lib\ in the current directory can stand in for a missing one, as
# at this repo's root) and imports modules that are not frozen into python.exe -- os and
# encodings are, so they prove nothing -- including the ones venv and pip need.
function Test-Python($exe, $exeArgs) {
    $probeDir = Join-Path ([IO.Path]::GetTempPath()) ("outdaxius-pyprobe-" + [guid]::NewGuid())
    New-Item -ItemType Directory $probeDir | Out-Null
    Push-Location $probeDir
    try {
        $v = Invoke-Native $exe @exeArgs -c "import json, ssl, venv, sys; print('%d.%d' % sys.version_info[:2])"
        if ($LASTEXITCODE) { return $null }
        return ($v | Select-Object -Last 1).Trim()
    } finally { Pop-Location; Remove-Item $probeDir -Recurse -Force -ErrorAction SilentlyContinue }
}

# Hash of the given files, stored next to what they produced so reinstalls only happen on change.
function Get-Stamp($files) { ($files | ForEach-Object { (Get-FileHash $_).Hash }) -join "" }

# --- Export mode: take this computer's secrets out to the vault ----------------------------
if ($ExportSecretsTo) {
    Step "Exportando secretos a $ExportSecretsTo"
    New-Item -ItemType Directory -Force -Path $ExportSecretsTo | Out-Null
    foreach ($name in $SecretFiles.Keys) {
        $src = Join-Path $Root $SecretFiles[$name]
        if (Test-Path $src) { Copy-Item $src (Join-Path $ExportSecretsTo $name) -Force; Ok "$($SecretFiles[$name]) -> $name" }
        else { Warn "$($SecretFiles[$name]) no existe en este equipo; se omite." }
    }
    Write-Host "`n    Listo. Esa carpeta contiene claves reales: no la compartas ni la subas a git."
    exit 0
}

# --- Location ------------------------------------------------------------------------------
Step "Revisando la ubicacion del proyecto"
$cloudRoots = @($env:OneDrive, $env:OneDriveConsumer, $env:OneDriveCommercial) | Where-Object { $_ }
if ($cloudRoots | Where-Object { $Root.StartsWith($_, [StringComparison]::OrdinalIgnoreCase) }) {
    Warn "El proyecto esta dentro de OneDrive ($Root)."
    Warn "OneDrive sincroniza venv, node_modules y .git, que no sirven en otro equipo y pueden corromperse. Clona en C:\dev\outdaxius."
} else { Ok $Root }

# --- Tools ---------------------------------------------------------------------------------
Step "Revisando herramientas"
if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Fail "Git no esta instalado: winget install Git.Git" }
Ok (Invoke-Native git --version)

# Prefer the py launcher so the right version is picked even with several Pythons installed.
$pyExe = $null; $pyArgs = @(); $foundPython = $null
if (Get-Command py -ErrorAction SilentlyContinue) {
    $foundPython = Test-Python "py" @("-$PythonVersion")
    if ($foundPython) { $pyExe = "py"; $pyArgs = @("-$PythonVersion") }
}
if (-not $pyExe -and (Get-Command python -ErrorAction SilentlyContinue)) {
    $foundPython = Test-Python "python" @()
    if ($foundPython) { $pyExe = "python" }
}
if (-not $pyExe) {
    Fail ("No hay un Python $PythonVersion que funcione (no instalado, o instalado sin su biblioteca estandar). " +
          "Instalalo o reparalo con: winget install --force Python.Python.$PythonVersion")
}
if ($foundPython -ne $PythonVersion) { Warn "Python $foundPython encontrado; el proyecto usa $PythonVersion (winget install Python.Python.$PythonVersion)." }
else { Ok "Python $foundPython" }

if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Fail "Node.js no esta instalado: winget install OpenJS.NodeJS.LTS" }
$foundNode = (Invoke-Native node --version).Trim()
if ([int]($foundNode.TrimStart("v").Split(".")[0]) -ne $NodeMajor) { Warn "Node $foundNode encontrado; el proyecto usa Node $NodeMajor." }
else { Ok "Node $foundNode" }

if (Get-Command gh -ErrorAction SilentlyContinue) { Ok "GitHub CLI instalado" }
else { Warn "GitHub CLI no esta instalado (opcional, recomendado): winget install GitHub.cli" }

# --- Secrets -------------------------------------------------------------------------------
if ($SecretsFrom) {
    Step "Copiando secretos desde $SecretsFrom"
    if (-not (Test-Path $SecretsFrom)) { Fail "No existe la carpeta $SecretsFrom (si esta en el Almacen personal / Personal Vault, desbloquealo desde el icono de OneDrive)." }
    foreach ($name in $SecretFiles.Keys) {
        $src  = Join-Path $SecretsFrom $name
        $dest = Join-Path $Root $SecretFiles[$name]
        if (-not (Test-Path $src)) { Warn "$name no esta en la carpeta; se omite."; continue }
        if (Test-Path $dest) { Ok "$($SecretFiles[$name]) ya existe; se conserva el de este equipo."; continue }
        New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null
        Copy-Item $src $dest
        Ok "$name -> $($SecretFiles[$name])"
    }
}

Step "Revisando archivos .env"
$backendEnv = Join-Path $Backend ".env"
if (-not (Test-Path $backendEnv)) {
    Warn "backend\.env no existe. Usa -SecretsFrom <carpeta>, o copia backend\.env.example y completalo."
} else {
    # Only key names are checked; values are never printed.
    $present = Get-Content $backendEnv | Where-Object { $_ -match '^\s*([A-Z_]+)\s*=\s*\S' } | ForEach-Object { $Matches[1] }
    $missing = $RequiredBackendKeys | Where-Object { $_ -notin $present }
    if ($missing) { Warn "backend\.env no tiene valor para: $($missing -join ', ')" }
    else { Ok "backend\.env completo ($($RequiredBackendKeys -join ', '))" }
}
$frontendEnv = Join-Path $Frontend ".env"
if (-not (Test-Path $frontendEnv)) {
    # Holds no secrets: just the local API address.
    Copy-Item (Join-Path $Frontend ".env.example") $frontendEnv
    Ok "frontend\.env creado desde .env.example"
} else { Ok "frontend\.env presente" }

# --- Backend dependencies ------------------------------------------------------------------
Step "Preparando el entorno de Python (venv en la raiz del repo)"
if (Test-Path $Python) {
    if (-not (Test-Python $Python @())) { Fail "El venv existente esta roto. Borra la carpeta venv y vuelve a ejecutar Setup.cmd." }
} else {
    Invoke-Native $pyExe @pyArgs -m venv $Venv | Out-Null
    if ($LASTEXITCODE) { Fail "No se pudo crear el venv." }
    Ok "venv creado"
}
# Same stamp file as tools/test-env.ps1, so the two scripts agree on when to reinstall.
$reqFiles = @("requirements.txt", "requirements-dev.txt") | ForEach-Object { Join-Path $Backend $_ }
$reqStamp = Join-Path $Venv ".outdaxius-requirements"
if (-not (Test-Path $reqStamp) -or (Get-Content $reqStamp) -ne (Get-Stamp $reqFiles)) {
    Assert-NotInUse $Venv "el venv (backend corriendo?)"
    Write-Host "    Instalando requirements del backend ..."
    Invoke-Install "pip install" $Python -m pip install -q --upgrade pip
    Invoke-Install "pip install" $Python -m pip install -q -r (Join-Path $Backend "requirements-dev.txt")
    Set-Content $reqStamp (Get-Stamp $reqFiles)
}
Ok "Dependencias del backend al dia"

# --- Frontend dependencies -----------------------------------------------------------------
Step "Preparando el frontend"
$lock      = Join-Path $Frontend "package-lock.json"
$nodeStamp = Join-Path $Frontend "node_modules\.outdaxius-lock"
if (-not (Test-Path $nodeStamp) -or (Get-Content $nodeStamp) -ne (Get-Stamp @($lock))) {
    Assert-NotInUse (Join-Path $Frontend "node_modules") "frontend\node_modules (npm run dev / vite corriendo?)"
    Write-Host "    Instalando paquetes npm ..."
    Push-Location $Frontend
    try { Invoke-Install "npm ci" npm ci --no-audit --no-fund } finally { Pop-Location }
    Set-Content $nodeStamp (Get-Stamp @($lock))
}
Ok "Dependencias del frontend al dia"

# --- Done ----------------------------------------------------------------------------------
Step "Listo"
Write-Host @"
    Para trabajar:
      git pull                                  (siempre al empezar)
      cd backend;  ..\venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
      cd frontend; npm run dev                  (http://localhost:5173)
      git add ...; git commit; git push         (siempre al terminar)
"@
