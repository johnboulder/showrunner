// Simple Jest transformer that replaces `import.meta.env` with `globalThis.import.meta.env` so tests can mock it in jest.setup.ts
// Then delegates to ts-jest for TypeScript transpilation.

const tsj = require('ts-jest');
const transformer = tsj.createTransformer({ tsconfig: 'tsconfig.test.json' });

module.exports = {
  process(src, filename, config, options) {
    // Replace exact `import.meta.env` occurrences (word-boundary) to avoid touching unrelated code
    const replaced = src.replace(/\bimport\.meta\.env\b/g, 'globalThis.import.meta.env');
    return transformer.process(replaced, filename, config, options);
  }
};

