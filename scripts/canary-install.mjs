#!/usr/bin/env node
/**
 * Weekly canary: swap in upcoming dependencies before running the usual checks.
 *
 *   node scripts/canary-install.mjs angular   # @angular/* + ng-packagr on `next` (or `latest` if `next` is behind)
 *   node scripts/canary-install.mjs stripe    # @stripe/stripe-js on `latest`
 *
 * Installs with --legacy-peer-deps on purpose: the point is to find out whether the
 * library still builds when the peer range has not caught up yet.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'package.json'));
const semver = require('semver');

const target = process.argv[2];
if (!['angular', 'stripe'].includes(target)) {
  console.error('Usage: node scripts/canary-install.mjs angular|stripe');
  process.exit(2);
}

const pkgJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const declared = { ...pkgJson.dependencies, ...pkgJson.devDependencies };

function npm(args) {
  return execFileSync('npm', args, { cwd: root, encoding: 'utf8' });
}

function distTags(name) {
  return JSON.parse(npm(['view', name, 'dist-tags', '--json']));
}

function installedVersion(name) {
  return JSON.parse(fs.readFileSync(path.join(root, 'node_modules', name, 'package.json'), 'utf8')).version;
}

/** `next` when it is ahead of `latest`, otherwise `latest` (Angular leaves `next` behind between majors). */
function newest(name) {
  const tags = distTags(name);
  if (tags.next && semver.gt(tags.next, tags.latest)) return tags.next;
  return tags.latest;
}

const wanted = new Map();
if (target === 'angular') {
  for (const name of Object.keys(declared)) {
    if (name.startsWith('@angular/') || name === 'ng-packagr') wanted.set(name, newest(name));
  }
  // A new Angular major usually raises the TypeScript floor: take the newest TypeScript the compiler accepts.
  const compilerCli = wanted.get('@angular/compiler-cli');
  const tsRange = JSON.parse(npm(['view', `@angular/compiler-cli@${compilerCli}`, 'peerDependencies', '--json'])).typescript;
  const tsCurrent = installedVersion('typescript');
  if (tsRange && !semver.satisfies(tsCurrent, tsRange, { includePrerelease: true })) {
    const all = JSON.parse(npm(['view', 'typescript', 'versions', '--json']));
    const ts = semver.maxSatisfying(all, tsRange);
    if (ts) wanted.set('typescript', ts);
  }
} else {
  wanted.set('@stripe/stripe-js', distTags('@stripe/stripe-js').latest);
}

const rows = [...wanted].map(([name, version]) => {
  let from = '';
  try {
    from = installedVersion(name);
  } catch {}
  return { name, from, version };
});

console.log(`Canary (${target}):`);
for (const r of rows) console.log(`  ${r.name}: ${r.from || '?'} -> ${r.version}`);

npm(['install', '--no-audit', '--no-fund', '--legacy-peer-deps', ...rows.map((r) => `${r.name}@${r.version}`)]);

const table = [
  '| Package | main | canary |',
  '| --- | --- | --- |',
  ...rows.map((r) => `| \`${r.name}\` | ${r.from} | ${r.version} |`)
].join('\n');

if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Canary: ${target}\n\n${table}\n`);
}
if (process.env.GITHUB_OUTPUT) {
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `table<<EOF\n${table}\nEOF\n`);
}
