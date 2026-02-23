Param()

$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Resolve-Path (Join-Path $scriptDir '..\..')
Set-Location $projectRoot

function Write-Ok($message) { Write-Host "[OK] $message" }
function Write-Warn($message) { Write-Host "[WARN] $message" }
function Write-Err($message) { Write-Host "[ERROR] $message" }

Write-Host "Checking prerequisites..."

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Err "Node.js is not installed. Install Node.js 18+ and retry."
  exit 1
}

$nodeVersionRaw = (& node -v).TrimStart('v')
$nodeMajor = [int]($nodeVersionRaw.Split('.')[0])
if ($nodeMajor -lt 18) {
  Write-Err "Node.js v18+ required. Found v$nodeVersionRaw."
  exit 1
}
Write-Ok "Node.js v$nodeVersionRaw"

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Write-Err "Docker is not installed. Install Docker Desktop and retry."
  exit 1
}

try {
  & docker info | Out-Null
} catch {
  Write-Err "Docker is not running. Start Docker Desktop and retry."
  exit 1
}
Write-Ok "Docker running"

try {
  & npx supabase --version | Out-Null
} catch {
  Write-Err "Supabase CLI not available via npx. Run npm install first."
  exit 1
}
Write-Ok "Supabase CLI available"

$drive = (Get-Location).Drive.Name
$disk = Get-PSDrive -Name $drive
if ($null -ne $disk -and $disk.Free -lt 500MB) {
  Write-Warn "Low disk space (<500MB) on drive $drive."
} else {
  Write-Ok "Disk space OK"
}

Write-Host "All required prerequisites are available."
