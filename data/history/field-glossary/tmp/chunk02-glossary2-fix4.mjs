import fs from 'node:fs';
const p = 'data/history/field-glossary/output/chunk-02.json';
const doc = JSON.parse(fs.readFileSync(p, 'utf8'));

// material groups: label by material family and numeric grade
let mat = 0;
for (const e of doc.entries) {
  if (e.id.startsWith('DamageParts|')) {
    const key = e.id.slice(e.id.indexOf('|') + 1);
    let m = key.match(/^(c_)?dural(\d+)$/);
    if (m) {
      e.label = `硬铝装甲分组${m[2]}`;
      mat++;
      continue;
    }
    m = key.match(/^armor(\d+)$/);
    if (m) {
      e.label = `装甲材料分组${m[1]}`;
      mat++;
    }
  }
}

// strip disambiguation digits when the base label already exists
for (let pass = 0; pass < 3; pass++) {
  const labels = new Set(doc.entries.map((e) => e.label));
  let changed = 0;
  for (const e of doc.entries) {
    const m = e.label.match(/^(.*[^\d])(\d+)$/);
    if (!m) continue;
    if (labels.has(m[1])) {
      e.label = m[1];
      changed++;
    }
  }
  if (!changed) break;
}

fs.writeFileSync(p, JSON.stringify(doc, null, 2) + '\n');
console.log('material labels', mat);
