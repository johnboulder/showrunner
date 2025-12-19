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

# Wait for database to be ready
echo -e "${BLUE}⏳ Waiting for database to be ready...${NC}"
until docker-compose exec -T db pg_isready -U postgres > /dev/null 2>&1; do
    echo -e "${YELLOW}Waiting for database...${NC}"
    sleep 2
done
echo -e "${GREEN}✅ Database is ready${NC}"

# Run the initialization SQL (creates auth schema)
echo -e "${BLUE}📋 Setting up auth schema...${NC}"
docker-compose exec -T db psql -U postgres -d postgres < init.sql

# Wait for auth service to initialize its tables
echo -e "${BLUE}⏳ Waiting for auth service to initialize...${NC}"
sleep 15

# Check if auth.users table exists (created by GoTrue)
until docker-compose exec -T db psql -U postgres -d postgres -c "\d auth.users" > /dev/null 2>&1; do
    echo -e "${YELLOW}Waiting for auth service to create tables...${NC}"
    sleep 3
done
echo -e "${GREEN}✅ Auth service initialized${NC}"

# Run migrations in order
echo -e "${BLUE}📋 Running database migrations...${NC}"
MIGRATION_FILES=(
    "sql/00_complete_setup.sql"
    "sql/03_role_system.sql"
    "sql/04_performer_profiles.sql"
    "sql/05_calendar_permissions.sql"
    "sql/08_admin_show_permissions.sql"
)

for migration in "${MIGRATION_FILES[@]}"; do
    if [ -f "$migration" ]; then
        echo -e "${BLUE}   Running: $migration${NC}"
        docker-compose exec -T db psql -U postgres -d postgres < "$migration" 2>&1 | grep -E "(ERROR|NOTICE)" || true
    fi
done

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
