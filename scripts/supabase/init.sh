#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

node "$PROJECT_ROOT/scripts/run-platform-script.js" supabase/check-prerequisites

cd "$PROJECT_ROOT"

if [ ! -f "$PROJECT_ROOT/supabase/config.toml" ]; then
  echo "Initializing Supabase configuration..."
  npx supabase init
fi

echo "Starting Supabase services..."

npx supabase start

echo "Applying migrations..."

npx supabase db push --local

echo "Seeding database..."

npx supabase db seed --local

echo ""
npx supabase status

echo ""
echo "Next steps:"
echo "  1) npm run dev"
echo "  2) Open http://localhost:5173"
echo "  3) Supabase Studio: http://localhost:54323"
