#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '..');

// ANSI color codes for prettier output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  dim: '\x1b[2m',
};

function log(message, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

function toKebabCase(str) {
  // Preserve leading underscores (React Router convention)
  const leadingUnderscores = str.match(/^_+/)?.[0] || '';
  const withoutLeadingUnderscores = str.replace(/^_+/, '');

  const kebabCase = withoutLeadingUnderscores
    // Handle PascalCase/CamelCase
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .toLowerCase()
    // Handle underscores (but not leading ones, already removed)
    .replace(/_/g, '-')
    // Handle periods (convert to hyphens)
    .replace(/\./g, '-')
    // Remove multiple consecutive dashes
    .replace(/-+/g, '-');

  return leadingUnderscores + kebabCase;
}

function getFileNameWithoutExtension(filePath) {
  const basename = path.basename(filePath);
  const lastDotIndex = basename.lastIndexOf('.');
  return lastDotIndex > 0 ? basename.substring(0, lastDotIndex) : basename;
}

function getExtension(filePath) {
  const basename = path.basename(filePath);
  const lastDotIndex = basename.lastIndexOf('.');
  return lastDotIndex > 0 ? basename.substring(lastDotIndex) : '';
}

function findAllFiles(dir, extensions = ['.ts', '.tsx', '.js', '.jsx', '.cjs', '.mjs']) {
  const files = [];

  function walk(currentPath) {
    const entries = fs.readdirSync(currentPath);

    for (const entry of entries) {
      const fullPath = path.join(currentPath, entry);
      const stat = fs.statSync(fullPath);

      if (stat.isDirectory()) {
        // Skip node_modules, .git, and other directories we don't want to search
        if (!['node_modules', '.git', 'dist', 'build', 'coverage'].includes(entry)) {
          walk(fullPath);
        }
      } else if (stat.isFile()) {
        const ext = path.extname(entry);
        if (extensions.includes(ext)) {
          files.push(fullPath);
        }
      }
    }
  }

  walk(dir);
  return files;
}

function updateImportsAndMocks(oldFilePath, newFilePath) {
  const oldFileName = getFileNameWithoutExtension(oldFilePath);
  const newFileName = getFileNameWithoutExtension(newFilePath);
  const oldRelativePath = path.relative(projectRoot, oldFilePath);
  const newRelativePath = path.relative(projectRoot, newFilePath);

  log(`\n${colors.cyan}Updating imports and mocks...${colors.reset}`);

  const allFiles = findAllFiles(projectRoot);
  let filesUpdated = 0;

  for (const filePath of allFiles) {
    // Skip the file we're renaming
    if (filePath === oldFilePath || filePath === newFilePath) {
      continue;
    }

    try {
      let content = fs.readFileSync(filePath, 'utf8');
      let updated = false;
      const originalContent = content;

      // Calculate relative paths from this file to the old and new files
      const fileDir = path.dirname(filePath);
      const relativeOldPath = path.relative(fileDir, oldFilePath);
      const relativeNewPath = path.relative(fileDir, newFilePath);

      // Remove extension for import paths
      const oldImportBase = relativeOldPath.replace(/\.(ts|tsx|js|jsx)$/, '');
      const newImportBase = relativeNewPath.replace(/\.(ts|tsx|js|jsx)$/, '');

      // Also handle ~ alias paths (project root)
      const oldTildePath = '~/' + oldRelativePath.replace(/\.(ts|tsx|js|jsx)$/, '');
      const newTildePath = '~/' + newRelativePath.replace(/\.(ts|tsx|js|jsx)$/, '');

      // Pattern 1: Standard import/export statements with file name
      // Examples:
      //   from '../components/OldFileName'
      //   from '~/services/oldFileName'
      const importPatterns = [
        // Exact match with quotes
        new RegExp(`(['"\`])([^'"\`]*/)${oldFileName}\\1`, 'g'),
        // Match in jest.mock() calls
        new RegExp(`jest\\.mock\\s*\\(\\s*(['"\`])([^'"\`]*/)${oldFileName}\\1`, 'g'),
      ];

      for (const pattern of importPatterns) {
        if (pattern.test(content)) {
          content = content.replace(pattern, (match, quote, prefix) => {
            return `${quote}${prefix}${newFileName}${quote}`;
          });
          updated = true;
        }
      }

      // Pattern 2: Handle relative paths that might have different depths
      // This catches cases where the import might be '../old-path' or '../../old-path'
      const relativePathPattern = new RegExp(
        `(['"\`])((?:\\.\\./|\\./)*)${oldFileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\1`,
        'g'
      );

      if (relativePathPattern.test(content)) {
        content = content.replace(relativePathPattern, (match, quote, relativePart) => {
          return `${quote}${relativePart}${newFileName}${quote}`;
        });
        updated = true;
      }

      // Pattern 3: Handle ~ alias paths specifically
      const tildePattern = new RegExp(
        `(['"\`])~/([^'"\`]*/)?${oldFileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\1`,
        'g'
      );

      if (tildePattern.test(content)) {
        content = content.replace(tildePattern, (match, quote, pathPart = '') => {
          return `${quote}~/${pathPart}${newFileName}${quote}`;
        });
        updated = true;
      }

      // Pattern 4: Handle mock module paths in jest.mock() with more flexibility
      const mockPattern = new RegExp(
        `jest\\.mock\\s*\\(\\s*(['"\`])([^'"\`]*/${oldFileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})\\1`,
        'g'
      );

      if (mockPattern.test(content)) {
        content = content.replace(mockPattern, (match, quote, fullPath) => {
          const newPath = fullPath.replace(new RegExp(`${oldFileName}$`), newFileName);
          return `jest.mock(${quote}${newPath}${quote}`;
        });
        updated = true;
      }

      if (updated && content !== originalContent) {
        fs.writeFileSync(filePath, content, 'utf8');
        const relativeFilePath = path.relative(projectRoot, filePath);
        log(`  ${colors.green}✓${colors.reset} ${colors.dim}${relativeFilePath}${colors.reset}`);
        filesUpdated++;
      }
    } catch (error) {
      log(`  ${colors.red}✗${colors.reset} Error processing ${filePath}: ${error.message}`, colors.red);
    }
  }

  log(`\n${colors.green}✓ Updated ${filesUpdated} file(s)${colors.reset}`);
}

function renameFile(oldFilePath) {
  // Normalize the path
  const absoluteOldPath = path.isAbsolute(oldFilePath)
    ? oldFilePath
    : path.join(projectRoot, oldFilePath);

  // Check if file exists
  if (!fs.existsSync(absoluteOldPath)) {
    log(`${colors.red}Error: File not found: ${oldFilePath}${colors.reset}`, colors.reset);
    process.exit(1);
  }

  const dir = path.dirname(absoluteOldPath);
  const oldBaseName = path.basename(absoluteOldPath);

  // Special handling for test files - preserve .test. and .spec. patterns
  let oldNameWithoutExt, extension, testSuffix = '';
  const testPattern = /\.(test|spec)\.(ts|tsx|js|jsx)$/;
  const testMatch = oldBaseName.match(testPattern);

  if (testMatch) {
    // This is a test file - preserve the .test. or .spec. part
    const baseWithoutTest = oldBaseName.replace(testPattern, '');
    oldNameWithoutExt = baseWithoutTest;
    testSuffix = `.${testMatch[1]}`;
    extension = `.${testMatch[2]}`;
  } else {
    oldNameWithoutExt = getFileNameWithoutExtension(absoluteOldPath);
    extension = getExtension(absoluteOldPath);
  }

  // Convert to kebab-case
  const newNameWithoutExt = toKebabCase(oldNameWithoutExt);
  const newBaseName = newNameWithoutExt + testSuffix + extension;
  const absoluteNewPath = path.join(dir, newBaseName);

  // Check if already in kebab-case
  if (oldNameWithoutExt === newNameWithoutExt) {
    log(`${colors.yellow}File is already in kebab-case: ${oldBaseName}${colors.reset}`);
    return;
  }

  // Check if target file already exists
  if (fs.existsSync(absoluteNewPath)) {
    log(`${colors.red}Error: Target file already exists: ${newBaseName}${colors.reset}`, colors.reset);
    process.exit(1);
  }

  log(`${colors.cyan}Renaming file...${colors.reset}`);
  log(`  ${colors.dim}From:${colors.reset} ${oldBaseName}`);
  log(`  ${colors.dim}To:${colors.reset}   ${newBaseName}\n`);

  // Try to use git mv if in a git repo, otherwise use fs.rename
  try {
    execSync(`git mv "${absoluteOldPath}" "${absoluteNewPath}"`, {
      cwd: projectRoot,
      stdio: 'pipe'
    });
    log(`${colors.green}✓ File renamed (git mv)${colors.reset}\n`);
  } catch (error) {
    // Not in git repo or git mv failed, use regular rename
    try {
      fs.renameSync(absoluteOldPath, absoluteNewPath);
      log(`${colors.green}✓ File renamed${colors.reset}\n`);
    } catch (renameError) {
      log(`${colors.red}Error renaming file: ${renameError.message}${colors.reset}`, colors.reset);
      process.exit(1);
    }
  }

  // Update imports and mocks
  updateImportsAndMocks(absoluteOldPath, absoluteNewPath);

  log(`\n${colors.green}✓ Complete!${colors.reset}`);
  log(`${colors.dim}File renamed and all imports/mocks updated.${colors.reset}`);
}

// Main execution
function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    log(`${colors.cyan}Usage:${colors.reset} node scripts/rename-file.js <file-path>`);
    log(`${colors.dim}Example: node scripts/rename-file.js app/components/MyComponent.tsx${colors.reset}`);
    log(`${colors.dim}This will rename MyComponent.tsx to my-component.tsx and update all imports/mocks${colors.reset}`);
    process.exit(1);
  }

  const filePath = args[0];

  log(`${colors.cyan}═══════════════════════════════════════${colors.reset}`);
  log(`${colors.cyan}  File Rename & Import Update Script${colors.reset}`);
  log(`${colors.cyan}═══════════════════════════════════════${colors.reset}\n`);

  renameFile(filePath);
}

main();

