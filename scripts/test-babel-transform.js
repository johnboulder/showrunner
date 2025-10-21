const babel = require('@babel/core');
const fs = require('fs');
const src = `const dev = import.meta.env.DEV; export const x = dev;`;
try {
  const out = babel.transformSync(src, { filename: 'sample.tsx', configFile: true, babelrc: false });
  fs.writeFileSync('babel-transform-output.js', out.code || '');
  console.log('OK - wrote babel-transform-output.js');
} catch (e) {
  console.error('ERROR', e && e.stack ? e.stack : e);
  process.exit(1);
}

