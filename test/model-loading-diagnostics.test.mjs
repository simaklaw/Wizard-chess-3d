import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const engine = fs.readFileSync(path.join(process.cwd(), 'src/wizardChessEngine.js'), 'utf8');

test('Android model loading reports the resolved asset URL and HTTP response details', () => {
  assert.match(engine, /new URL\(\`\.\/assets\/glb\/\$\{baseName\}\.glb\.gz\`, document\.baseURI\)/,
    'model fetches must resolve against the installed app document URL');
  assert.match(engine, /content-type/iu, 'HTTP diagnostics must include the response content type');
  assert.match(engine, /HTTP \\${compressedResponse\\.status}/, 'compressed model failures must retain their HTTP status');
  assert.match(engine, /HTTP \\${rawResponse\\.status}/, 'raw GLB fallback failures must retain their HTTP status');
});

test('piece model failures preserve the first underlying fetch, gzip, or GLB parse error', () => {
  assert.match(engine, /gzip decompression failed/iu, 'gzip failures must identify the decompression stage');
  assert.match(engine, /GLB parse failed/iu, 'GLB parser failures must identify the parsing stage');
  assert.match(engine, /First failure:/u, 'the startup error event must include the first underlying piece failure');
});
