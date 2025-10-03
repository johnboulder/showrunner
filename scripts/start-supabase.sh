#!/bin/bash

# Supabase Local Development Setup Script
set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${BLUE}🚀 Starting Supabase Local Development Environment${NC}"

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo -e "${YELLOW}⚠️  Docker is not running. Please start Docker Desktop and try again.${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Docker is running${NC}"

# Start Supabase services
echo -e "${BLUE}📦 Starting Supabase services...${NC}"
docker-compose up -d

# Wait for services to be ready
echo -e "${BLUE}⏳ Waiting for services to be ready...${NC}"
sleep 10

# Check if database is ready and run initialization
echo -e "${BLUE}🗄️  Initializing database...${NC}"
until docker-compose exec -T db pg_isready -U postgres; do
    echo -e "${YELLOW}Waiting for database to be ready...${NC}"
    sleep 2
done

# Run the initialization SQL
echo -e "${BLUE}📋 Setting up database schema...${NC}"
docker-compose exec -T db psql -U postgres -d postgres < init.sql

echo -e "${GREEN}✅ Supabase setup complete!${NC}"
echo ""
echo -e "${BLUE}🌐 Available Services:${NC}"
echo -e "   • Auth API: http://localhost:9999"
echo -e "   • REST API: http://localhost:3001"
echo -e "   • Database: localhost:5432"
echo -e "   • Studio (Admin UI): http://localhost:3002"
echo ""
echo -e "${BLUE}📱 Your React app will connect to these services automatically.${NC}"
echo -e "${GREEN}Ready to develop! 🎉${NC}"
