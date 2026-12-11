import fs from 'node:fs';
const BASE = 'data/history/field-glossary';
const input = JSON.parse(fs.readFileSync(`${BASE}/input/chunk-01.json`, 'utf8'));
const out = JSON.parse(fs.readFileSync(`${BASE}/output/chunk-01.json`, 'utf8'));
const authoredIds = new Set();
for (const f of fs.readdirSync(`${BASE}/tmp`).filter(n => /^g1-data-\d+\.txt$/.test(n))) {
  for (const line of fs.readFileSync(`${BASE}/tmp/${f}`, 'utf8').split(/\r?\n/)) {
    const id = line.trim().split('§')[0];
    if (id) authoredIds.add(id);
  }
}
const gen = out.entries.filter(e => !authoredIds.has(e.id));
fs.writeFileSync(`${BASE}/tmp/g1-generated.txt`, gen.map(e => `${e.id}\t${e.label}\t${e.plain}`).join('\n'), 'utf8');
console.log('generated', gen.length);
const ascii = out.entries.filter(e => /[A-Za-z]/.test(e.label + e.plain + e.effect));
console.log('entries with latin', ascii.length);
console.log(ascii.map(e => `${e.id}\t${e.label}\t${e.plain}`).join('\n'));
