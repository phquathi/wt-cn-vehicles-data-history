const fs = require('fs');
const OUT = 'data/history/field-glossary/output/chunk-06.json';
const IN = 'data/history/field-glossary/input/chunk-06.json';

const raw = fs.readFileSync(OUT, 'utf8');
const out = JSON.parse(raw);
const inp = JSON.parse(fs.readFileSync(IN, 'utf8'));
const KINDS = ['armor', 'firepower', 'mobility', 'sensor', 'aerodynamics', 'structure', 'reference', 'visual', 'progression', 'unknown'];
const CONFS = ['high', 'medium', 'low'];

const problems = [];
if (!Array.isArray(out.entries)) problems.push('entries not array');
if (out.chunk !== 6) problems.push('chunk != 6');
if (out.entries.length !== inp.fields.length) problems.push('length mismatch');
if (out.entries.length !== 597) problems.push('length != 597');
for (let i = 0; i < inp.fields.length; i++) {
  const a = out.entries[i], b = inp.fields[i];
  if (!a) { problems.push('missing entry ' + i); continue; }
  if (a.id !== b.id) problems.push('order mismatch at ' + i + ': ' + a.id + ' vs ' + b.id);
  for (const k of ['id', 'label', 'plain', 'effect', 'impactKind', 'confidence']) {
    if (typeof a[k] !== 'string' || !a[k].trim()) problems.push('empty ' + k + ' at ' + a.id);
  }
  if (!KINDS.includes(a.impactKind)) problems.push('bad kind ' + a.impactKind);
  if (!CONFS.includes(a.confidence)) problems.push('bad conf ' + a.confidence);
  if (/[A-Za-z]{6,}/.test(a.plain) || /[A-Za-z]{6,}/.test(a.effect)) problems.push('english-ish text ' + a.id);
}
const ids = new Set(out.entries.map((x) => x.id));
if (ids.size !== 597) problems.push('duplicate ids: ' + (597 - ids.size));
const emptyCount = out.entries.filter((x) => !x.label || !x.plain || !x.effect).length;

console.log('parsed JSON: OK');
console.log('entries:', out.entries.length, 'input:', inp.fields.length, 'unique ids:', ids.size);
console.log('empty fields:', emptyCount);
console.log('problems:', problems.length);
problems.slice(0, 20).forEach((p) => console.log('  -', p));

const samples = [55, 88, 150, 200, 250, 350, 400, 450, 470, 480, 490, 505, 515, 525, 560, 570, 580, 590, 596];
for (const i of samples) {
  const x = out.entries[i];
  console.log(`#${i} ${x.id} :: ${x.label} :: ${x.plain} :: ${x.effect} :: ${x.impactKind}/${x.confidence}`);
}
console.log(problems.length === 0 ? 'VALIDATION PASS' : 'VALIDATION FAIL');
