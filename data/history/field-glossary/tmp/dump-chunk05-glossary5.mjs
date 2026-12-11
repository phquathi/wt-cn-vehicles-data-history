import fs from 'node:fs';

const inPath = 'data/history/field-glossary/input/chunk-05.json';
const raw = fs.readFileSync(inPath, 'utf8');
const data = JSON.parse(raw);
console.log('chunk', data.chunk, 'total', data.totalChunks, 'fields', data.fields.length);
const cats = new Map();
const roots = new Map();
for (const f of data.fields) {
  cats.set(f.category, (cats.get(f.category) || 0) + 1);
  roots.set(f.root, (roots.get(f.root) || 0) + 1);
}
console.log('--- categories ---');
for (const [k, v] of [...cats.entries()].sort((a, b) => a[0].localeCompare(b[0], 'zh'))) console.log(v, JSON.stringify(k));
console.log('--- roots ---');
for (const [k, v] of [...roots.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) console.log(v, JSON.stringify(k));
const lines = data.fields.map((f, i) => `${i}\t${f.id}\t${f.category}\t${f.count}\t${f.changeTypes.join('/')}\t${(f.samplePaths || []).slice(0, 2).join(' ; ')}`);
fs.writeFileSync('data/history/field-glossary/tmp/chunk05-glossary5-lines.txt', lines.join('\n') + '\n', 'utf8');
console.log('wrote lines file', lines.length);
