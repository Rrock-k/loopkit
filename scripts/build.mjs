#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const config = fileURLToPath(new URL('../tsconfig.json', import.meta.url));

// Compile the three script stages into one classic script, in tsconfig order.
execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '--project', config], { stdio: 'inherit' });
console.log('Built dist/loopkit.js');
