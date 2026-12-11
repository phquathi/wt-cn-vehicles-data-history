import fs from 'node:fs';
const out = JSON.parse(fs.readFileSync('data/history/field-glossary/output/chunk-05.json', 'utf8'));
const eff = new Map();
const plain = new Map();
const triple = new Map();
for (const e of out.entries) {
  eff.set(e.effect, (eff.get(e.effect) || 0) + 1);
  plain.set(e.plain, (plain.get(e.plain) || 0) + 1);
  const k = e.label + '||' + e.plain + '||' + e.effect;
  triple.set(k, (triple.get(k) || 0) + 1);
}
const top = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
console.log('distinct effects', eff.size, 'distinct plains', plain.size, 'distinct triples', triple.size, 'entries', out.entries.length);
console.log('--- top effect repeats ---');
for (const [t, c] of top(eff)) console.log(c, '|', t.slice(0, 60));
console.log('--- top plain repeats ---');
for (const [t, c] of top(plain)) console.log(c, '|', t.slice(0, 60));
console.log('--- full triple repeats ---');
for (const [t, c] of [...triple.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(c, '|', t.slice(0, 70));
const kinds = new Map();
const conf = new Map();
for (const e of out.entries) { kinds.set(e.impactKind, (kinds.get(e.impactKind) || 0) + 1); conf.set(e.confidence, (conf.get(e.confidence) || 0) + 1); }
console.log('kinds', [...kinds.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ':' + v).join(' '));
console.log('conf', [...conf.entries()].map(([k, v]) => k + ':' + v).join(' '));
