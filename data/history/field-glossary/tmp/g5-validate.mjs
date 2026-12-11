import fs from 'node:fs';
const IN = 'data/history/field-glossary/input/chunk-05.json';
const OUT = 'data/history/field-glossary/output/chunk-05.json';
const inp = JSON.parse(fs.readFileSync(IN, 'utf8'));
const out = JSON.parse(fs.readFileSync(OUT, 'utf8'));
const errs = [];
const KEYS = ['id', 'label', 'plain', 'effect', 'impactKind', 'confidence'];
const IMPACT = ['armor', 'firepower', 'mobility', 'sensor', 'aerodynamics', 'structure', 'reference', 'visual', 'progression', 'unknown'];
const CONF = ['high', 'medium', 'low'];

if (out.chunk !== 5) errs.push('chunk mismatch');
if (!Array.isArray(out.entries)) errs.push('entries not array');
if (out.entries.length !== inp.fields.length) errs.push(`length ${out.entries.length} != ${inp.fields.length}`);
const inIds = inp.fields.map((f) => f.id);
const outIds = out.entries.map((e) => e.id);
if (new Set(outIds).size !== outIds.length) errs.push('duplicate output ids');
for (let i = 0; i < inIds.length; i++) if (inIds[i] !== outIds[i]) { errs.push(`order/id mismatch at ${i}: ${inIds[i]} vs ${outIds[i]}`); break; }
if (new Set(inIds).size !== new Set(outIds).size) errs.push('id set size mismatch');
for (const id of inIds) if (!outIds.includes(id)) errs.push('missing id ' + id);

const labelLen = [];
let genericOpaque = 0;
for (const e of out.entries) {
  const ks = Object.keys(e);
  if (ks.length !== 6 || !KEYS.every((k) => ks.includes(k))) errs.push('bad keys ' + e.id + ' ' + ks.join(','));
  for (const k of ['label', 'plain', 'effect']) {
    if (typeof e[k] !== 'string' || !e[k].trim()) errs.push(`empty ${k} on ${e.id}`);
    if (e[k] !== e[k].trim()) errs.push(`untrimmed ${k} on ${e.id}`);
  }
  if (!IMPACT.includes(e.impactKind)) errs.push('bad kind ' + e.id);
  if (!CONF.includes(e.confidence)) errs.push('bad conf ' + e.id);
  if (e.label.length < 4 || e.label.length > 12) errs.push(`label length ${e.label.length} on ${e.id}: ${e.label}`);
  if (/[A-Za-z]{4,}/.test(e.label)) errs.push(`latin label ${e.id}: ${e.label}`);
  if (/的的|，，|。。|、、/.test(e.plain + e.effect)) errs.push('double punctuation ' + e.id);
  if (e.plain.includes('字段名不足以确定')) genericOpaque++;
  labelLen.push([e.id, e.label.length]);
}
// concrete sample values must not appear in text
let valueLeaks = 0;
for (const f of inp.fields) {
  for (const s of f.samples || []) {
    const vals = [s.old, s.new].filter((v) => typeof v === 'string' && v.length >= 3 && !/[锟鈥鏁]/.test(v) && /^[0-9.,%-]+$/.test(v) === false && v.length <= 24);
    const e = out.entries.find((x) => x.id === f.id);
    if (!e) continue;
    for (const v of vals) if (e.plain.includes(v) || e.effect.includes(v)) { valueLeaks++; errs.push(`value leak ${f.id}: ${v}`); }
  }
}
const avg = (labelLen.reduce((a, b) => a + b[1], 0) / labelLen.length).toFixed(2);
console.log('entries', out.entries.length, 'input', inIds.length);
console.log('label length avg', avg, 'min', Math.min(...labelLen.map((x) => x[1])), 'max', Math.max(...labelLen.map((x) => x[1])));
console.log('kinds', [...new Set(out.entries.map((e) => e.impactKind))].join(','));
console.log('confidence', [...new Set(out.entries.map((e) => e.confidence))].join(','));
console.log('opaque-cautious entries', genericOpaque, 'value leaks', valueLeaks);
console.log(errs.length ? 'FAIL:\n' + errs.slice(0, 40).join('\n') : 'VALIDATION PASS');
