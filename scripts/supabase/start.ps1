Param()

$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Resolve-Path (Join-Path $scriptDir '..\..')

node (Join-Path $projectRoot 'scripts\run-platform-script.js') supabase/check-prerequisites

Set-Location $projectRoot

Write-Host "Starting Supabase services..."

& npx supabase start

Write-Host ""
& npx supabase status
