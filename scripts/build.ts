#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const compiler = require.resolve('typescript/bin/tsc');
const checking = process.argv.includes('--noEmit');
const configs = [
  'tsconfig.json',
  'tsconfig.legacy.json',
  'tsconfig.plugins.json',
  'tsconfig.plugins-smoke.json',
  'tsconfig.stable-loader.json',
  'tsconfig.demos.json',
  'tsconfig.tooling.json'
];

// Emit browser outputs as classic scripts. The Node CLI and test files run as
// type-stripped TypeScript and are checked without producing extra artifacts.
for (const config of configs) {
  const path = fileURLToPath(new URL(`../${config}`, import.meta.url));
  execFileSync(process.execPath, [compiler, '--project', path, ...(checking ? ['--noEmit'] : [])], { stdio: 'inherit' });
}
console.log(checking ? 'TypeScript checks passed' : 'Built LoopKit browser runtimes, plugins and demos');
