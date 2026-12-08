import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const manifest = require('../package.json') as { main: string; browser: string; types: string };

test('npm and browser resolve the same classic script and ship TypeScript declarations', () => {
  assert.equal(require.resolve('../'), resolve('dist/loopkit.js'));
  assert.equal(manifest.browser, manifest.main);
  assert.match(readFileSync(manifest.types, 'utf8'), /interface LoopKitApi/);
});

test('standalone builder embeds the runtime literally, including dollar-sign escapes', (t) => {
  const workDir = mkdtempSync(join(tmpdir(), 'loopkit-standalone-'));
  t.after(() => rmSync(workDir, { recursive: true, force: true }));
  const output = join(workDir, 'basic.standalone.html');
  execFileSync(process.execPath, ['scripts/build-standalone.ts', 'examples/basic.html', output]);
  const runtime = readFileSync(manifest.main, 'utf8');
  const html = readFileSync(output, 'utf8');
  const match = html.match(/<script id="loopkit-runtime">\n([\s\S]*?)\n<\/script>/);
  assert.equal(match?.[1], runtime.replace(/<\/script>/gi, '<\\/script>'));
  const validation = execFileSync(process.execPath, ['scripts/validate.ts', output], { encoding: 'utf8' });
  assert.match(validation, /Anchors: 7/);
});
