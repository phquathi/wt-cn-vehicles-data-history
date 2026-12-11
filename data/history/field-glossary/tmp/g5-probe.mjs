import fs from 'node:fs';
import { ruleField } from './g5-rules.mjs';
const data = JSON.parse(fs.readFileSync('data/history/field-glossary/input/chunk-05.json', 'utf8'));
const missing = [];
const hits = new Map();
for (const f of data.fields) {
  const r = ruleField(f.root, f.key, f.id);
  if (!r) missing.push(f.id); else hits.set(f.root, (hits.get(f.root) || 0) + 1);
}
console.log('rule hit', data.fields.length - missing.length, 'missing', missing.length);
console.log([...hits.entries()].map(([k, v]) => `${k}:${v}`).join(' '));
fs.writeFileSync('data/history/field-glossary/tmp/g5-missing.txt', missing.join('\n') + '\n', 'utf8');
