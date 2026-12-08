import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const manifest = require('../package.json');

test('npm and browser resolve the same classic script and ship TypeScript declarations', () => {
  assert.equal(require.resolve('../'), resolve('dist/loopkit.js'));
  assert.equal(manifest.browser, manifest.main);
  assert.match(readFileSync(manifest.types, 'utf8'), /interface LoopKitApi/);
});

test('standalone builder embeds the runtime literally, including dollar-sign escapes', () => {
  const runtime = readFileSync(manifest.main, 'utf8');
  const html = readFileSync('examples/basic.generated.standalone.html', 'utf8');
  const match = html.match(/<script id="loopkit-runtime">\n([\s\S]*?)\n<\/script>/);
  assert.equal(match?.[1], runtime.replace(/<\/script>/gi, '<\\/script>'));
});
