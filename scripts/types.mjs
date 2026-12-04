import { writeFileSync } from 'node:fs';

// Sibling declaration for the bundle, so `import … from ".../dist/background.min.js"`
// resolves its types directly.
writeFileSync(new URL('../dist/background.min.d.ts', import.meta.url), 'export * from "./background.js";\n');
console.log('✓ Declarations in dist/');
