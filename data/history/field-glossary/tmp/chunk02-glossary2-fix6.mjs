import fs from 'node:fs';
const p = 'data/history/field-glossary/output/chunk-02.json';
const doc = JSON.parse(fs.readFileSync(p, 'utf8'));

for (let pass = 0; pass < 4; pass++) {
  const byLabel = new Map();
  for (const e of doc.entries) {
    if (!byLabel.has(e.label)) byLabel.set(e.label, []);
    byLabel.get(e.label).push(e.id);
  }
  let changed = 0;
  for (const e of doc.entries) {
    if (!/\d$/.test(e.label)) continue;
    const base = e.label.slice(0, -1);
    const owners = byLabel.get(base);
    if (owners && owners.some((id) => id !== e.id)) {
      e.label = base;
      changed++;
    }
  }
  console.log('pass', pass, 'changed', changed);
  if (!changed) break;
}
fs.writeFileSync(p, JSON.stringify(doc, null, 2) + '\n');
