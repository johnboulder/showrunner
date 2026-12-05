import fs from 'node:fs';
import path from 'node:path';

const indexHtml = path.resolve('build/client/index.html');
const fallbackHtml = path.resolve('build/client/404.html');

if (!fs.existsSync(indexHtml)) {
  console.error(`Expected static build output at ${indexHtml}, but file was not found.`);
  process.exit(1);
}

fs.copyFileSync(indexHtml, fallbackHtml);
console.log(`Copied ${indexHtml} -> ${fallbackHtml}`);
