#!/usr/bin/env pwsh

# Script to run integration tests with Docker
# This script starts the test database, runs the tests, and cleans up

$ErrorActionPreference = "Stop"

Write-Host "🚀 Starting integration test environment..." -ForegroundColor Cyan

# Function to check if Docker is running
function Test-DockerRunning {
    try {
        docker info > $null 2>&1
        return $true
    } catch {
        return $false
    }
}

# Check if Docker is running
if (-not (Test-DockerRunning)) {
    Write-Host "❌ Docker is not running. Please start Docker and try again." -ForegroundColor Red
    exit 1
}

# Stop and remove any existing test containers
Write-Host "🧹 Cleaning up any existing test containers..." -ForegroundColor Yellow
docker-compose -f docker-compose.integration.yml down -v 2>$null

# Start the test database and services
Write-Host "🐳 Starting test database and services..." -ForegroundColor Cyan
docker-compose -f docker-compose.integration.yml up -d

# Wait for services to be healthy
Write-Host "⏳ Waiting for services to be ready..." -ForegroundColor Yellow
$maxAttempts = 60
$attempt = 0
$servicesReady = $false

while ($attempt -lt $maxAttempts -and -not $servicesReady) {
    $attempt++
    Start-Sleep -Seconds 1
    
    try {
        # Check PostgREST
        $restResponse = Invoke-WebRequest -Uri "http://localhost:3003/" -UseBasicParsing -TimeoutSec 2 -ErrorAction SilentlyContinue
        
        # Check GoTrue
        $authResponse = Invoke-WebRequest -Uri "http://localhost:9998/health" -UseBasicParsing -TimeoutSec 2 -ErrorAction SilentlyContinue
        
        if ($restResponse -and $authResponse) {
            $servicesReady = $true
            Write-Host "✅ Services are ready!" -ForegroundColor Green
        }
    } catch {
        Write-Host "." -NoNewline
    }
}

if (-not $servicesReady) {
    Write-Host "`n❌ Services failed to start within timeout period" -ForegroundColor Red
    Write-Host "📋 Showing container logs:" -ForegroundColor Yellow
    docker-compose -f docker-compose.integration.yml logs
    docker-compose -f docker-compose.integration.yml down -v
    exit 1
}

# Run the integration tests
Write-Host "`n🧪 Running integration tests..." -ForegroundColor Cyan
$testResult = $LASTEXITCODE

try {
    npm run test:integration:run
    $testResult = $LASTEXITCODE
} catch {
    $testResult = 1
    Write-Host "❌ Tests failed with error: $_" -ForegroundColor Red
}

# Clean up
Write-Host "`n🧹 Cleaning up test environment..." -ForegroundColor Yellow
docker-compose -f docker-compose.integration.yml down -v

if ($testResult -eq 0) {
    Write-Host "✅ All integration tests passed!" -ForegroundColor Green
} else {
    Write-Host "❌ Some integration tests failed" -ForegroundColor Red
    exit 1
}
