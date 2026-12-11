import fs from 'node:fs';
const input = JSON.parse(fs.readFileSync('data/history/field-glossary/input/chunk-02.json', 'utf8')).fields;
const raw = fs.readFileSync('data/history/field-glossary/output/chunk-02.json', 'utf8');
const doc = JSON.parse(raw);
const KINDS = new Set(['armor', 'firepower', 'mobility', 'sensor', 'aerodynamics', 'structure', 'reference', 'visual', 'progression', 'unknown']);
const CONFS = new Set(['high', 'medium', 'low']);
const errs = [];
if (doc.chunk !== 2) errs.push('chunk != 2');
if (!Array.isArray(doc.entries)) errs.push('entries is not an array');
const entries = Array.isArray(doc.entries) ? doc.entries : [];
if (entries.length !== input.length) errs.push(`entries length ${entries.length} != input ${input.length}`);
if (entries.length !== 597) errs.push('entries length != 597');
const ids = entries.map((e) => e.id);
if (new Set(ids).size !== ids.length) errs.push('duplicate ids');
const inputIds = input.map((f) => f.id);
for (let i = 0; i < inputIds.length; i++) if (ids[i] !== inputIds[i]) { errs.push(`order mismatch at ${i}: ${ids[i]} != ${inputIds[i]}`); break; }
const idSet = new Set(inputIds);
for (const id of ids) if (!idSet.has(id)) errs.push('unknown id ' + id);
const cjk = (s) => (s.match(/[\u4e00-\u9fff]/g) || []).length;
const kinds = {}, confs = {};
for (const e of entries) {
  if (Object.keys(e).sort().join(',') !== 'confidence,effect,id,impactKind,label,plain') errs.push('field set ' + e.id);
  for (const f of ['label', 'plain', 'effect']) if (typeof e[f] !== 'string' || e[f].trim() === '') errs.push(`empty ${f} for ${e.id}`);
  if (!KINDS.has(e.impactKind)) errs.push(`bad impactKind ${e.impactKind} (${e.id})`);
  if (!CONFS.has(e.confidence)) errs.push(`bad confidence ${e.confidence} (${e.id})`);
  const c = cjk(e.label || '');
  if (c < 4 || c > 12) errs.push(`label CJK length ${c}: ${e.label} (${e.id})`);
  if (/[A-Za-z]/.test(e.label || '')) errs.push(`latin in label ${e.id}`);
  if (/—|=>|对象（|数组（|已截断/.test(e.plain + e.effect)) errs.push(`value marker ${e.id}`);
  if ((e.plain || '').length > 80) errs.push(`plain too long ${e.id}`);
  if ((e.effect || '').length > 110) errs.push(`effect too long ${e.id}`);
  kinds[e.impactKind] = (kinds[e.impactKind] || 0) + 1;
  confs[e.confidence] = (confs[e.confidence] || 0) + 1;
}
const eff = new Map();
for (const e of entries) eff.set(e.effect, (eff.get(e.effect) || 0) + 1);
const top = [...eff.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
console.log('bytes', raw.length, '| entries', entries.length, '| unique ids', new Set(ids).size);
console.log('impactKind', JSON.stringify(kinds));
console.log('confidence', JSON.stringify(confs));
console.log('unique effects', eff.size, '| top repeats', top.map(([s, c]) => c + 'x').join(', '));
console.log('samples:');
for (const id of ['rwr|[]', 'Aerodynamics|AfterCritDeclineCoeff', 'EngineType0|ThrustMaxCoeff_3_0', 'DamageParts|armor10', 'Mass|wing_r_dm', 'modifications|us_gbu_12']) {
  const e = entries.find((x) => x.id === id);
  console.log(' ', JSON.stringify(e));
}
console.log('VALIDATION', errs.length ? 'FAIL' : 'PASS');
for (const e of errs.slice(0, 20)) console.log(' -', e);
