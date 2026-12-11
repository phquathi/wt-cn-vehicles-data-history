import fs from 'node:fs';
const d = JSON.parse(fs.readFileSync('data/history/field-glossary/input/chunk-01.json', 'utf8'));
const coef = /^(ThrAftMaxCoeff|ThrustMaxCoeff|TorqueMaxCoeff|TrqAftMaxCoeff)_\d+_\d+$/;
const gen = (f) =>
  coef.test(f.key) ||
  (f.root === 'DamageParts' && /_dm$/.test(f.key)) ||
  (f.root === 'Mass' && /_dm$/.test(f.key)) ||
  (f.root === 'Mass' && /^tank\d+_(capacity|external|system)$/.test(f.key));
const explicit = d.fields.filter(f => !gen(f));
fs.writeFileSync('data/history/field-glossary/tmp/g1-explicit-ids.txt', explicit.map(f => f.id).join('\n'), 'utf8');
console.log('explicit', explicit.length, 'generated', d.fields.length - explicit.length);
const byRoot = {};
for (const f of explicit) byRoot[f.root] = (byRoot[f.root] || 0) + 1;
console.log(JSON.stringify(byRoot, null, 1));
