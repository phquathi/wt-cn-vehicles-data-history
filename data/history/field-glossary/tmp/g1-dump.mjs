import fs from 'node:fs';
const d = JSON.parse(fs.readFileSync('data/history/field-glossary/input/chunk-01.json', 'utf8'));
const list = d.fields;
const byRoot = new Map();
for (const f of list) {
  if (!byRoot.has(f.root)) byRoot.set(f.root, []);
  byRoot.get(f.root).push(f);
}
const lines = [];
for (const [root, fields] of byRoot) {
  lines.push(`\n### ${root} (${fields.length}) [${fields[0].category}]`);
  for (const f of fields) {
    const paths = (f.samplePaths || []).slice(0, 2).join(' ; ');
    const smp = (f.samples || []).map(s => `${s.type}:${String(s.old).slice(0,60)}=>${String(s.new).slice(0,60)}`).join(' | ');
    lines.push(`- ${f.key}\t n=${f.count}\t ${f.changeTypes.join(',')}\t ${paths}\t ${smp}`);
  }
}
fs.writeFileSync('data/history/field-glossary/tmp/g1-dump.txt', lines.join('\n'), 'utf8');
console.log('lines', lines.length, 'bytes', lines.join('\n').length);
