#!/usr/bin/env node
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const scriptModule = args[0];

if (!scriptModule) {
  console.error('Usage: node scripts/run-platform-script.js <script-module> [args...]');
  process.exit(1);
}

const platform = os.platform();
const isWindows = platform === 'win32';
const scriptExt = isWindows ? '.ps1' : '.sh';
const scriptPath = path.join(process.cwd(), 'scripts', `${scriptModule}${scriptExt}`);
const passthroughArgs = args.slice(1).map((arg) => (arg.includes(' ') ? `"${arg}"` : arg));

if (!fs.existsSync(scriptPath)) {
  console.error(`Script not found: ${scriptPath}`);
  process.exit(2);
}

try {
  if (isWindows) {
    const psCommand = [
      'powershell',
      '-NoProfile',
      '-ExecutionPolicy', 'Bypass',
      '-File', `"${scriptPath}"`,
      ...passthroughArgs
    ].join(' ');

    execSync(psCommand, { stdio: 'inherit', shell: true });
  } else {
    const bashCommand = ['bash', `"${scriptPath}"`, ...passthroughArgs].join(' ');
    execSync(bashCommand, { stdio: 'inherit' });
  }
} catch (error) {
  const exitCode = typeof error?.status === 'number' ? error.status : 1;
  console.error(`\nScript failed with exit code ${exitCode}`);
  process.exit(exitCode);
}
