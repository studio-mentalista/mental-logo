import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Publish this package to the Mentalista CDN (cdn.mentalista.com/<name>@<version>/…).
 *
 * 1. Guardrails: exact semver, higher than the CDN's latest, a committed working tree,
 *    a publisher key in the environment.
 * 2. Stage exactly the `files` entries of package.json, folders preserved (so
 *    `@<ver>/dist/background.min.js` resolves), plus a clean, dev-free package.json,
 *    and hand the directory to `mental-cdn publish`.
 * 3. Set the version's documents: README.md, the CHANGELOG.md section for this
 *    version as its release note, and LICENSE as the package licence.
 *
 * Run through `npm run publish:cdn` (typecheck + build first). The key goes in
 * MENTALISTA_KEY, never on the command line. `--allow-dirty` skips the git check.
 */

const root = fileURLToPath(new URL('..', import.meta.url));
const at = (path) => join(root, path);
const pkg = JSON.parse(readFileSync(at('package.json'), 'utf8'));
const registry = process.env.MENTALISTA_REGISTRY ?? 'https://cdn.mentalista.com';
const spec = `${pkg.name}@${pkg.version}`;
const cli = (...args) => execFileSync('mental-cdn', args, { stdio: 'inherit' });

// ---- 1. Guardrails ----------------------------------------------------------------------

if (!/^\d+\.\d+\.\d+$/.test(pkg.version))
    throw new Error(`version "${pkg.version}" must be exact MAJOR.MINOR.PATCH`);

if (!process.env.MENTALISTA_KEY)
    throw new Error('MENTALISTA_KEY is not set (publisher key).');

if (!process.argv.includes('--allow-dirty')) {
    const dirty = execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' }).trim();
    if (dirty)
        throw new Error(`Uncommitted changes — commit first so the release matches a commit (or pass --allow-dirty):\n${dirty}`);
}

for (const entry of pkg.files ?? [])
    if (!existsSync(at(entry)))
        throw new Error(`"${entry}" (package.json files) not found — run \`npm run build\` first.`);

const notes = changelogSection(pkg.version);
if (!notes)
    throw new Error(`CHANGELOG.md has no "## ${pkg.version}" section — write the release notes first.`);

const res = await fetch(`${registry}/${pkg.name}@latest/`, { headers: { Accept: 'application/json' } });
if (res.ok) {
    const { version: latest } = await res.json();
    if (compare(pkg.version, latest) <= 0)
        throw new Error(`${spec} is not higher than the CDN's latest (${latest}) — bump the version.`);
    console.log(`CDN latest is ${latest} → publishing ${pkg.version}`);
} else if (res.status !== 404) {
    throw new Error(`Could not read ${pkg.name}@latest from the CDN (HTTP ${res.status}).`);
}

// ---- 2. Stage & publish -----------------------------------------------------------------

const manifest = Object.fromEntries(
    ['name', 'version', 'description', 'author', 'type', 'main', 'module', 'types', 'exports', 'sideEffects']
        .filter(key => pkg[key] !== undefined)
        .map(key => [key, pkg[key]]));
manifest.export = '{ Background }';

const stage = mkdtempSync(join(tmpdir(), `${pkg.name}-cdn-`));
try {
    for (const entry of pkg.files)
        cpSync(at(entry), join(stage, entry), {
            recursive: true,
            filter: src => !src.split(/[\\/]/).pop().startsWith('.'),
        });
    writeFileSync(join(stage, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');

    console.log(`Publishing ${spec} with contents:`);
    for (const entry of readdirSync(stage, { recursive: true })) console.log(`  ${entry}`);

    cli('publish', stage, spec);
} finally {
    rmSync(stage, { recursive: true, force: true });
}

// ---- 3. Documents -----------------------------------------------------------------------
// The version is live and immutable at this point: a failure here is reported, not fatal.

const docsDir = mkdtempSync(join(tmpdir(), `${pkg.name}-docs-`));
const docs = [
    ['readme', at('README.md'), spec],
    ['notes', join(docsDir, 'NOTES.md'), spec],
    ['license', at('LICENSE'), pkg.name],
];
writeFileSync(docs[1][1], notes + '\n');

const failed = [];
for (const [kind, file, target] of docs) {
    try { cli('docs', kind, file, target); }
    catch { failed.push(`mental-cdn docs ${kind} ${file === docs[1][1] ? '<CHANGELOG section>' : file} ${target}`); }
}
rmSync(docsDir, { recursive: true, force: true });

console.log(`\n✓ Published ${registry}/${spec}/dist/background.min.js`);
if (failed.length) console.warn(`\n! Some documents were not set — retry:\n  ${failed.join('\n  ')}`);
console.log(`\nNext: git tag v${pkg.version} && git push --tags`);

// ---- helpers ----------------------------------------------------------------------------

function compare(a, b) {
    const [x, y] = [a, b].map(v => v.split('.').map(Number));
    for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
    return 0;
}

/** The body of the `## <version>` section of CHANGELOG.md, or null. */
function changelogSection(version) {
    if (!existsSync(at('CHANGELOG.md'))) return null;
    const text = readFileSync(at('CHANGELOG.md'), 'utf8');
    const escaped = version.replace(/\./g, '\\.');
    const match = new RegExp(`^## ${escaped}\\s*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm').exec(text);
    return match ? match[1].trim() : null;
}
