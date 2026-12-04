import { build, context } from 'esbuild';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

const options = {
    entryPoints: ['src/background.ts'],
    outfile: 'dist/background.min.js',
    bundle: true,
    format: 'esm',
    target: 'es2022',
    minify: true,
    sourcemap: false,
    banner: { js: `/*! Mentalista Logo v${pkg.version} | (c) Gille de Bast, Mentalista | All rights reserved */` },
};

if (process.argv.includes('--watch')) {
    const ctx = await context({ ...options, sourcemap: 'inline' });
    await ctx.watch();
    console.log('Watching src/ → dist/background.min.js');
} else {
    await build(options);
    console.log('✓ Built dist/background.min.js');
}
