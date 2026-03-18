#!/usr/bin/env node

/**
 * Helper script to clear Vite cache and start dev server with specific environment
 * Usage: node scripts/dev-with-env.js <local|test>
 */

import { execSync } from 'child_process';
import { rmSync, existsSync } from 'fs';
import { resolve } from 'path';

const env = process.argv[2];

if (!env || !['local', 'test'].includes(env)) {
  console.error('Usage: node scripts/dev-with-env.js <local|test>');
  process.exit(1);
}

// Map environment names to React Router modes
const modeMap = {
  local: 'development',
  test: 'production'
};

const mode = modeMap[env];

console.log(`\n🗑️  Clearing Vite cache...`);
const viteCachePath = resolve('node_modules/.vite');
if (existsSync(viteCachePath)) {
  rmSync(viteCachePath, { recursive: true, force: true });
  console.log(`✅ Vite cache cleared`);
} else {
  console.log(`ℹ️  No Vite cache found`);
}

console.log(`\n🚀 Starting dev server with ${env} environment (mode: ${mode})...\n`);

try {
  execSync(`react-router dev --mode ${mode}`, {
    stdio: 'inherit',
    cwd: process.cwd()
  });
} catch (error) {
  process.exit(error.status || 1);
}
