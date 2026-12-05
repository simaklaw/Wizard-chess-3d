// One-off migration: turns public/assets/glb/*.glb.gz.b64 into plain *.glb.gz
// (25% smaller on the wire, no atob / giant base64 strings in memory).
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';

const dir = path.resolve('public/assets/glb');
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.glb.gz.b64')) continue;
  const gz = Buffer.from(fs.readFileSync(path.join(dir, f), 'utf8').trim(), 'base64');
  const magic = gunzipSync(gz).subarray(0, 4).toString('ascii');
  if (magic !== 'glTF') throw new Error(`${f}: not a glTF binary`);
  const out = path.join(dir, f.replace(/\.b64$/, ''));
  fs.writeFileSync(out, gz);
  fs.rmSync(path.join(dir, f));
  console.log(f, '->', path.basename(out), gz.length, 'bytes');
}
