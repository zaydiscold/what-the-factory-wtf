#!/usr/bin/env node
/**
 * factory — a tiny static site generator built around Handlebars + JSON front-matter.
 *
 * Reads `.hbs` templates from `src/pages/`, applies partials from `src/partials/`,
 * and writes the resulting HTML files into the project root. Cache-busts CSS/JS
 * assets via SHA-256 of file contents. Optionally syncs a service worker's cache
 * version when `sw.js` exists at the project root.
 *
 * Originally built for https://zayd.wtf — released as a standalone project for
 * anyone who wants the same shape.
 *
 * See docs/HOW_IT_WORKS.md for the full reference.
 */

import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Handlebars from 'handlebars';
import { glob } from 'glob';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Project root is wherever build.mjs is invoked from. The factory itself is
// agnostic — when used via `npx` or symlink, the project root is the cwd.
const PROJECT_ROOT = process.env.FACTORY_PROJECT_ROOT
  ? path.resolve(process.env.FACTORY_PROJECT_ROOT)
  : process.cwd();
const SRC = path.join(PROJECT_ROOT, 'src');

// Asset version prefix — used in `?v=<prefix><hash>` query strings on links and
// scripts, plus the service-worker cache name. Defaults to `v-` so the prefix
// is human-readable in DevTools network panels. Override via env var.
const ASSET_PREFIX = (process.env.ASSET_PREFIX || 'v-').replace(/[^a-z0-9-]/gi, '');

// ---------------------------------------------------------------------------
// 1. Load site config (optional)
// ---------------------------------------------------------------------------
// If `src/site/config.mjs` exists, its default export becomes `_site` in
// every template. Anything else the user wants to expose to templates lives
// here — site URL, social handles, CSP string, analytics IDs, etc.
let siteConfig = {};
const configPath = path.join(SRC, 'site/config.mjs');
if (fs.existsSync(configPath)) {
  const mod = await import(pathToFileURL(configPath).href);
  siteConfig = mod.default ?? mod;
}

// ---------------------------------------------------------------------------
// 2. Asset versioning
// ---------------------------------------------------------------------------
function normalizeAssetPath(assetPath) {
  return '/' + String(assetPath || '').trim().replace(/^\/+/, '');
}

async function resolveAssetVersions() {
  const override = (process.env.ASSET_VERSION || '').trim();

  const versionedAssets = (await glob(
    ['assets/css/**/*.css', 'assets/js/**/*.js'],
    { cwd: PROJECT_ROOT, nodir: true }
  )).sort();

  if (versionedAssets.length === 0) {
    return { cacheVersion: override || `${ASSET_PREFIX}dev`, assetVersions: {} };
  }

  const assetVersions = {};
  for (const relPath of versionedAssets) {
    if (override) {
      assetVersions[normalizeAssetPath(relPath)] = override;
      continue;
    }
    const hash = crypto.createHash('sha256');
    hash.update(relPath);
    hash.update('\0');
    hash.update(fs.readFileSync(path.join(PROJECT_ROOT, relPath)));
    assetVersions[normalizeAssetPath(relPath)] = `${ASSET_PREFIX}${hash.digest('hex').slice(0, 10)}`;
  }

  if (override) {
    return { cacheVersion: override, assetVersions };
  }

  const cacheHash = crypto.createHash('sha256');
  for (const relPath of Object.keys(assetVersions).sort()) {
    cacheHash.update(relPath);
    cacheHash.update('\0');
    cacheHash.update(assetVersions[relPath]);
    cacheHash.update('\0');
  }

  return {
    cacheVersion: `${ASSET_PREFIX}${cacheHash.digest('hex').slice(0, 10)}`,
    assetVersions
  };
}

// ---------------------------------------------------------------------------
// 3. Optional service-worker sync
// ---------------------------------------------------------------------------
function syncServiceWorker(cacheVersion, assetVersions) {
  const swPath = path.join(PROJECT_ROOT, 'sw.js');
  if (!fs.existsSync(swPath)) return; // no SW = nothing to sync

  const sw = fs.readFileSync(swPath, 'utf8');
  const cacheRe = /const CACHE_VERSION = '([^']+)';/;
  const mapRe = /const ASSET_VERSION_MAP = \{[\s\S]*?\};/;

  if (!cacheRe.test(sw) || !mapRe.test(sw)) return; // SW exists but doesn't follow the convention

  const assetMapSource = `const ASSET_VERSION_MAP = ${JSON.stringify(assetVersions, null, 2)};`;
  const next = sw
    .replace(cacheRe, `const CACHE_VERSION = '${cacheVersion}';`)
    .replace(mapRe, assetMapSource);
  if (next !== sw) {
    fs.writeFileSync(swPath, next, 'utf8');
  }
}

// ---------------------------------------------------------------------------
// 4. Handlebars helpers
// ---------------------------------------------------------------------------
const { cacheVersion: CACHE_VERSION, assetVersions: ASSET_VERSIONS } = await resolveAssetVersions();

Handlebars.registerHelper('asset', (assetPath) => {
  const normalized = normalizeAssetPath(assetPath);
  const version = ASSET_VERSIONS[normalized] || CACHE_VERSION;
  return new Handlebars.SafeString(`${assetPath}?v=${version}`);
});

Handlebars.registerHelper('eq', (a, b) => a === b);

Handlebars.registerHelper('unless_last', function (index, length, options) {
  if (index < length - 1) return options.fn(this);
  return '';
});

Handlebars.registerHelper('trailingSlash', (href) => {
  if (!href || href === '/' || href.endsWith('/')) return href;
  const lastSegment = href.split('/').pop();
  if (lastSegment.includes('.')) return href;
  return href + '/';
});

// {{json value}} — JSON.stringify a value for safe embedding in JSON-LD blocks.
// Handles curly quotes, apostrophes, and unicode without breaking the structured-data block.
Handlebars.registerHelper('json', (value) => {
  return new Handlebars.SafeString(JSON.stringify(value == null ? '' : value));
});

// ---------------------------------------------------------------------------
// 5. Register partials
// ---------------------------------------------------------------------------
const partialsDir = path.join(SRC, 'partials');
if (fs.existsSync(partialsDir)) {
  const partialFiles = fs.readdirSync(partialsDir).filter(f => f.endsWith('.hbs'));
  for (const file of partialFiles) {
    const name = file.replace(/\.hbs$/, '');
    const content = fs.readFileSync(path.join(partialsDir, file), 'utf8');
    Handlebars.registerPartial(name, content);
  }
}

// ---------------------------------------------------------------------------
// 6. Render pages
// ---------------------------------------------------------------------------
const pagesDir = path.join(SRC, 'pages');
if (!fs.existsSync(pagesDir)) {
  console.error(`! src/pages/ not found at ${pagesDir}`);
  process.exit(1);
}

const pageFiles = await glob('**/index.hbs', { cwd: pagesDir, nodir: true });
console.log(`\n  factory — building ${pageFiles.length} pages (cache: ${CACHE_VERSION})\n`);

let errors = 0;
for (const relPath of pageFiles) {
  const srcPath = path.join(pagesDir, relPath);
  const raw = fs.readFileSync(srcPath, 'utf8');

  // Strict-JSON front-matter between --- delimiters
  const fmMatch = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!fmMatch) {
    console.error(`  ✗ ${relPath}: missing or malformed front-matter`);
    errors++;
    continue;
  }

  let frontMatter;
  try {
    frontMatter = JSON.parse(fmMatch[1]);
  } catch (e) {
    console.error(`  ✗ ${relPath}: invalid front-matter JSON — ${e.message}`);
    errors++;
    continue;
  }

  const body = fmMatch[2];

  // Compose context: front-matter + computed metadata + site config
  const context = {
    ...frontMatter,
    _site: siteConfig,
    _cacheVersion: CACHE_VERSION
  };

  let html;
  try {
    const template = Handlebars.compile(body, { noEscape: false });
    html = template(context);
  } catch (e) {
    console.error(`  ✗ ${relPath}: render error — ${e.message}`);
    errors++;
    continue;
  }

  // Output path: src/pages/foo/index.hbs → <project-root>/foo/index.html
  const outRelDir = path.dirname(relPath);
  const outDir = outRelDir === '.' ? PROJECT_ROOT : path.join(PROJECT_ROOT, outRelDir);
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'index.html');
  fs.writeFileSync(outPath, html, 'utf8');
  console.log(`  ✓ ${relPath} → ${path.relative(PROJECT_ROOT, outPath)}`);
}

syncServiceWorker(CACHE_VERSION, ASSET_VERSIONS);

console.log(`\n  built ${pageFiles.length - errors}/${pageFiles.length} pages`);
if (errors > 0) {
  console.error(`  ${errors} error(s) — see output above`);
  process.exit(1);
}
console.log(`  ✓ done\n`);
