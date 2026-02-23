Param()

$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Resolve-Path (Join-Path $scriptDir '..\..')

node (Join-Path $projectRoot 'scripts\run-platform-script.js') supabase/check-prerequisites

Set-Location $projectRoot

if (-not (Test-Path (Join-Path $projectRoot 'supabase\config.toml'))) {
  Write-Host "Initializing Supabase configuration..."
  & npx supabase init
}

Write-Host "Starting Supabase services..."

& npx supabase start

Write-Host "Applying migrations..."

& npx supabase db push --local

Write-Host "Seeding database..."

& npx supabase db seed --local

Write-Host ""
& npx supabase status

Write-Host ""
Write-Host "Next steps:"
Write-Host "  1) npm run dev"
Write-Host "  2) Open http://localhost:5173"
Write-Host "  3) Supabase Studio: http://localhost:54323"
