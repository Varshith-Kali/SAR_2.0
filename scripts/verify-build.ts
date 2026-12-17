import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

interface Chunk { file: string; isEntry?: boolean; imports?: string[] }
const manifest: Record<string, Chunk> = JSON.parse(await readFile('dist/.vite/manifest.json', 'utf8'));
const entry = Object.entries(manifest).find(([, chunk]) => chunk.isEntry);
assert(entry, 'Missing production entry');
const initial = new Set<string>();
function visit(key: string) {
  if (initial.has(key)) return;
  initial.add(key);
  manifest[key].imports?.forEach(visit);
}
visit(entry[0]);
let initialBytes = 0;
let initialGzip = 0;
for (const [key, chunk] of Object.entries(manifest)) {
  if (!chunk.file.endsWith('.js')) continue;
  const size = (await stat(`dist/${chunk.file}`)).size;
  assert(size <= 500_000, `Oversized chunk: ${key} (${size} bytes)`);
  if (initial.has(key)) {
    assert(!/xlsxWriter|ReviewAndSubmitView|ApiConfigDialog|DetailedModulesView|ArchitectureFlowView/.test(key), `Deferred feature loaded on startup: ${key}`);
    initialBytes += size;
    initialGzip += gzipSync(await readFile(`dist/${chunk.file}`)).byteLength;
  }
}
assert(initialBytes <= 820_000, `Initial JS budget exceeded: ${initialBytes}`);
assert(initialGzip <= 250_000, `Initial compressed JS budget exceeded: ${initialGzip}`);
console.log(`PASS: all chunks under 500 KB; initial JS ${Math.round(initialBytes / 1000)} KB (${Math.round(initialGzip / 1000)} KB gzip); workflow screens and XLSX deferred.`);
