#!/bin/bash

# Script to run integration tests with Docker
# This script starts the test database, runs the tests, and cleans up

set -e

echo "🚀 Starting integration test environment..."

# Function to check if Docker is running
check_docker() {
    if ! docker info > /dev/null 2>&1; then
        echo "❌ Docker is not running. Please start Docker and try again."
        exit 1
    fi
}

# Check if Docker is running
check_docker

# Stop and remove any existing test containers
echo "🧹 Cleaning up any existing test containers..."
docker-compose -f docker-compose.integration.yml down -v 2>/dev/null || true

# Start the test database and services
echo "🐳 Starting test database and services..."
docker-compose -f docker-compose.integration.yml up -d

# Wait for services to be healthy
echo "⏳ Waiting for services to be ready..."
max_attempts=60
attempt=0
services_ready=false

while [ $attempt -lt $max_attempts ] && [ "$services_ready" = false ]; do
    attempt=$((attempt + 1))
    sleep 1
    
    # Check PostgREST
    if curl -s http://localhost:3003/ > /dev/null 2>&1; then
        # Check GoTrue
        if curl -s http://localhost:9998/health > /dev/null 2>&1; then
            services_ready=true
            echo "✅ Services are ready!"
        fi
    else
        echo -n "."
    fi
done

if [ "$services_ready" = false ]; then
    echo ""
    echo "❌ Services failed to start within timeout period"
    echo "📋 Showing container logs:"
    docker-compose -f docker-compose.integration.yml logs
    docker-compose -f docker-compose.integration.yml down -v
    exit 1
fi

# Run the integration tests
echo ""
echo "🧪 Running integration tests..."
test_result=0

npm run test:integration:run || test_result=$?

# Clean up
echo ""
echo "🧹 Cleaning up test environment..."
docker-compose -f docker-compose.integration.yml down -v

if [ $test_result -eq 0 ]; then
    echo "✅ All integration tests passed!"
else
    echo "❌ Some integration tests failed"
    exit 1
fi
