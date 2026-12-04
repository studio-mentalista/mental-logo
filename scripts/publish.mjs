import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Publish this package to the Mentalista CDN (cdn.mentalista.com/<name>@<version>/…).
 *
 * Stages exactly the `files` entries of package.json — with their folders preserved, so
 * `@<ver>/dist/background.min.js` resolves — plus a clean, dev-free package.json, then
 * hands the directory to `mental-cdn publish`.
 *
 * Run through `npm run publish:cdn` (typecheck + build first). Needs a publisher key in
 * MENTALISTA_KEY — never pass it on the command line.
 */

const root = new URL('..', import.meta.url);
const pkg = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
const registry = process.env.MENTALISTA_REGISTRY ?? 'https://cdn.mentalista.com';

// ---- Guardrails -------------------------------------------------------------------------

if (!/^\d+\.\d+\.\d+$/.test(pkg.version))
    throw new Error(`version "${pkg.version}" must be exact MAJOR.MINOR.PATCH`);

if (!process.env.MENTALISTA_KEY)
    throw new Error('MENTALISTA_KEY is not set (publisher key).');

for (const entry of pkg.files ?? [])
    if (!existsSync(new URL(entry, root)))
        throw new Error(`"${entry}" (package.json files) not found — run \`npm run build\` first.`);

const res = await fetch(`${registry}/${pkg.name}@latest/`, { headers: { Accept: 'application/json' } });
if (res.ok) {
    const { version: latest } = await res.json();
    const cmp = (a, b) => a.split('.').map(Number).reduce((r, n, i) => r || n - b.split('.').map(Number)[i], 0);
    if (cmp(pkg.version, latest) <= 0)
        throw new Error(`${pkg.name}@${pkg.version} is not higher than the CDN's latest (${latest}) — bump the version.`);
    console.log(`CDN latest is ${latest} → publishing ${pkg.version}`);
} else if (res.status !== 404) {
    throw new Error(`Could not read ${pkg.name}@latest from the CDN (HTTP ${res.status}).`);
}

// ---- Stage ------------------------------------------------------------------------------

const manifest = Object.fromEntries(
    ['name', 'version', 'description', 'author', 'type', 'main', 'module', 'types', 'exports', 'sideEffects']
        .filter(key => pkg[key] !== undefined)
        .map(key => [key, pkg[key]]));
manifest.export = '{ Background }';

const stage = mkdtempSync(join(tmpdir(), `${pkg.name}-cdn-`));
try {
    for (const entry of pkg.files)
        cpSync(new URL(entry, root), join(stage, entry), {
            recursive: true,
            filter: src => !src.split(/[\\/]/).pop().startsWith('.'),
        });
    writeFileSync(join(stage, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');

    console.log(`Publishing ${pkg.name}@${pkg.version} with contents:`);
    for (const entry of readdirSync(stage, { recursive: true })) console.log(`  ${entry}`);

    execFileSync('mental-cdn', ['publish', stage, `${pkg.name}@${pkg.version}`], { stdio: 'inherit' });
    console.log(`\n✓ Published ${registry}/${pkg.name}@${pkg.version}/dist/background.min.js`);
} finally {
    rmSync(stage, { recursive: true, force: true });
}
