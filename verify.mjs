#!/usr/bin/env node
/**
 * factory verify — generic post-build sanity checks.
 *
 * Walks rendered HTML files in the project root and asserts:
 *   - every page has <title>
 *   - every page has <meta name="description">
 *   - every page has exactly one <h1>
 *   - every <link href="..."> and <script src="..."> with a `?v=<prefix>...`
 *     query string corresponds to a real asset on disk
 *   - every <script type="application/ld+json"> block parses as valid JSON
 *
 * This is intentionally minimal. It's the floor, not the ceiling. Add project-
 * specific checks (canonical URL map, OG image existence, sitemap consistency,
 * mixed-content scan, etc.) by extending this file in your own project.
 *
 * To use as-is: `node node_modules/.bin/factory-verify` (after npm install)
 *               or  `node ./node_modules/what-the-factory-wtf/verify.mjs`
 *               or  copy this file into your project and modify.
 */

import fs from 'node:fs';
import path from 'node:path';
import { glob } from 'glob';

const PROJECT_ROOT = process.env.FACTORY_PROJECT_ROOT
  ? path.resolve(process.env.FACTORY_PROJECT_ROOT)
  : process.cwd();

const IGNORE_DIRS = ['node_modules', 'src', 'examples', 'docs', '.git'];

const htmlFiles = (await glob('**/index.html', { cwd: PROJECT_ROOT, nodir: true }))
  .filter(p => !IGNORE_DIRS.some(d => p.startsWith(`${d}/`)));

let pass = 0;
let fail = 0;
const errors = [];

function check(file, condition, message) {
  if (condition) {
    pass++;
  } else {
    fail++;
    errors.push(`  ✗ ${file}: ${message}`);
  }
}

for (const rel of htmlFiles) {
  const full = path.join(PROJECT_ROOT, rel);
  const html = fs.readFileSync(full, 'utf8');

  check(rel, /<title>[^<]+<\/title>/.test(html), 'missing or empty <title>');
  check(rel, /<meta name="description"\s+content="[^"]+"/.test(html), 'missing <meta name="description">');
  check(rel, (html.match(/<h1\b/g) || []).length === 1, 'expected exactly one <h1>');

  // Asset existence — every ?v= reference points to a real file
  const assetRefs = [...html.matchAll(/\b(?:href|src)="([^"#?]+)\?v=[^"]*"/g)];
  for (const m of assetRefs) {
    const assetPath = m[1].replace(/^\//, '');
    const assetFull = path.join(PROJECT_ROOT, assetPath);
    check(rel, fs.existsSync(assetFull), `asset reference broken: ${m[1]}`);
  }

  // JSON-LD validity
  const ldBlocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  for (let i = 0; i < ldBlocks.length; i++) {
    try {
      JSON.parse(ldBlocks[i][1].trim());
      pass++;
    } catch (e) {
      fail++;
      errors.push(`  ✗ ${rel}: JSON-LD block ${i + 1} invalid — ${e.message}`);
    }
  }
}

console.log('\n  ' + '─'.repeat(28));
console.log(`  PASS:  ${pass}`);
console.log(`  FAIL:  ${fail}`);
console.log(`  TOTAL: ${pass + fail}`);
console.log('  ' + '─'.repeat(28));

if (fail > 0) {
  console.error('\n' + errors.join('\n'));
  console.error(`\n  ✗ ${fail} check(s) failed\n`);
  process.exit(1);
}
console.log('\n  ✓ All checks passed\n');
