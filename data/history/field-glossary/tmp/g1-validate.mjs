import fs from 'node:fs';
const BASE = 'data/history/field-glossary';
const input = JSON.parse(fs.readFileSync(`${BASE}/input/chunk-01.json`, 'utf8'));
const out = JSON.parse(fs.readFileSync(`${BASE}/output/chunk-01.json`, 'utf8'));
const errs = [];
const ok = (c, m) => { if (!c) errs.push(m); };
ok(out.chunk === 1, 'chunk !== 1');
ok(Array.isArray(out.entries), 'entries not array');
ok(out.entries.length === input.fields.length, `length ${out.entries?.length} != ${input.fields.length}`);
const KINDS = ['armor', 'firepower', 'mobility', 'sensor', 'aerodynamics', 'structure', 'reference', 'visual', 'progression', 'unknown'];
const CONFS = ['high', 'medium', 'low'];
const seen = new Set();
for (let i = 0; i < Math.min(out.entries.length, input.fields.length); i++) {
  const e = out.entries[i];
  const f = input.fields[i];
  if (e.id !== f.id) errs.push(`order ${i}: ${e.id} != ${f.id}`);
  if (seen.has(e.id)) errs.push(`duplicate ${e.id}`);
  seen.add(e.id);
  for (const k of ['label', 'plain', 'effect']) {
    if (typeof e[k] !== 'string' || !e[k].trim()) errs.push(`empty ${k} ${e.id}`);
  }
  if (!KINDS.includes(e.impactKind)) errs.push(`kind ${e.id} ${e.impactKind}`);
  if (!CONFS.includes(e.confidence)) errs.push(`conf ${e.id} ${e.confidence}`);
  if (e.label && (e.label.length < 4 || e.label.length > 12)) errs.push(`label len ${e.label.length} ${e.id} ${e.label}`);
  if (/\d+(\.\d+)?\s*(mm|km\/h|m\/s|hp|kg)\b/i.test(e.plain + e.effect)) errs.push(`value-like ${e.id}`);
}
ok(seen.size === input.fields.length, `id set size ${seen.size}`);
for (const f of input.fields) if (!seen.has(f.id)) errs.push(`missing ${f.id}`);

const plainCount = new Map();
for (const e of out.entries) plainCount.set(e.plain, (plainCount.get(e.plain) || 0) + 1);
const topDup = [...plainCount].filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]);
console.log('duplicate plain sentences:', topDup.length, 'covering', topDup.reduce((s, [, c]) => s + c, 0), 'entries');
console.log('top:', topDup.slice(0, 5).map(([t, c]) => `${c}x ${t}`).join('\n'));
const asciiLabels = out.entries.filter(e => /[A-Za-z]/.test(e.label));
console.log('labels with latin:', asciiLabels.length);
console.log(asciiLabels.map(e => `${e.id} -> ${e.label}`).join('\n'));
console.log('errors:', errs.length);
console.log(errs.slice(0, 50).join('\n'));
