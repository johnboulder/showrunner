#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

node "$PROJECT_ROOT/scripts/run-platform-script.js" supabase/check-prerequisites

cd "$PROJECT_ROOT"

echo "Applying pending migrations..."

npx supabase db push --local
