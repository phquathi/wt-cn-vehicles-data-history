import fs from 'node:fs';
import { ruleField } from './g5-rules.mjs';
const data = JSON.parse(fs.readFileSync('data/history/field-glossary/input/chunk-05.json', 'utf8'));
const rows = [];
for (const f of data.fields) {
  const r = ruleField(f.root, f.key, f.id);
  if (r) rows.push(`${f.id}\t${r[0]}\t${r[3]}\t${r[4]}\t${r[1]}`);
}
fs.writeFileSync('data/history/field-glossary/tmp/g5-covered.txt', rows.join('\n') + '\n', 'utf8');
console.log(rows.length);
