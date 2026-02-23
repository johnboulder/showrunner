#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

print_ok() { echo "[OK] $1"; }
print_warn() { echo "[WARN] $1"; }
print_err() { echo "[ERROR] $1"; }

cd "$PROJECT_ROOT"

echo "Checking prerequisites..."

if ! command -v node >/dev/null 2>&1; then
  print_err "Node.js is not installed. Install Node.js 18+ and retry."
  exit 1
fi

NODE_VERSION_RAW=$(node -v | sed 's/v//')
NODE_MAJOR=$(echo "$NODE_VERSION_RAW" | cut -d. -f1)
if [ "$NODE_MAJOR" -lt 18 ]; then
  print_err "Node.js v18+ required. Found v$NODE_VERSION_RAW."
  exit 1
fi
print_ok "Node.js v$NODE_VERSION_RAW"

if ! command -v docker >/dev/null 2>&1; then
  print_err "Docker is not installed. Install Docker Desktop and retry."
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  print_err "Docker is not running. Start Docker Desktop and retry."
  exit 1
fi
print_ok "Docker running"

if ! npx supabase --version >/dev/null 2>&1; then
  print_err "Supabase CLI not available via npx. Run npm install first."
  exit 1
fi
print_ok "Supabase CLI available"

DISK_FREE_KB=$(df -Pk . | tail -1 | awk '{print $4}')
if [ -n "$DISK_FREE_KB" ] && [ "$DISK_FREE_KB" -lt 512000 ]; then
  print_warn "Low disk space (<500MB) on project drive."
else
  print_ok "Disk space OK"
fi

echo "All required prerequisites are available."
