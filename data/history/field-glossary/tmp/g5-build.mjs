import fs from 'node:fs';
import { A } from './g5-data-a.mjs';
import { B } from './g5-data-b.mjs';
import { ruleField, IMPACT, CONF } from './g5-rules.mjs';

const IN = 'data/history/field-glossary/input/chunk-05.json';
const OUT = 'data/history/field-glossary/output/chunk-05.json';
const data = JSON.parse(fs.readFileSync(IN, 'utf8'));
const explicit = { ...A, ...B };
const entries = [];
const missing = [];
const problems = [];
const labelLens = [];
const labelCount = new Map();

for (const f of data.fields) {
  let row = explicit[f.id];
  let src = 'explicit';
  if (!row) { row = ruleField(f.root, f.key, f.id); src = 'rule'; }
  if (!row) { missing.push(f.id); continue; }
  const [label, plain, effect, impactKind, confidence] = row;
  if (!label || !plain || !effect) problems.push(`${f.id}: empty field`);
  if (!IMPACT.includes(impactKind)) problems.push(`${f.id}: bad impactKind ${impactKind}`);
  if (!CONF.includes(confidence)) problems.push(`${f.id}: bad confidence ${confidence}`);
  const cjk = (label.match(/[\u4e00-\u9fff]/g) || []).length;
  labelLens.push([f.id, label, label.length, cjk]);
  labelCount.set(label, (labelCount.get(label) || 0) + 1);
  entries.push({ id: f.id, label, plain, effect, impactKind, confidence });
}

const outIds = new Set(entries.map((e) => e.id));
const inIds = data.fields.map((f) => f.id);
const dupIn = inIds.length - new Set(inIds).size;
const unusedExplicit = Object.keys(explicit).filter((id) => !outIds.has(id));

const tooShort = labelLens.filter(([, , len]) => len < 4);
const tooLong = labelLens.filter(([, , len]) => len > 12);
const dupLabels = [...labelCount.entries()].filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]);

console.log('input fields', inIds.length, 'entries', entries.length, 'missing', missing.length, 'problems', problems.length);
console.log('dup input ids', dupIn, 'explicit unused', unusedExplicit.length);
console.log('labels <4 chars', tooShort.length, '>12 chars', tooLong.length, 'duplicate labels', dupLabels.length);
if (missing.length) console.log('MISSING:\n' + missing.join('\n'));
if (problems.length) console.log('PROBLEMS:\n' + problems.join('\n'));
if (unusedExplicit.length) console.log('UNUSED EXPLICIT:\n' + unusedExplicit.join('\n'));
if (tooShort.length) console.log('SHORT LABELS:\n' + tooShort.map((r) => r.join(' | ')).join('\n'));
if (tooLong.length) console.log('LONG LABELS:\n' + tooLong.map((r) => r.join(' | ')).join('\n'));
console.log('top duplicate labels:\n' + dupLabels.slice(0, 15).map(([l, c]) => `${c}x ${l}`).join('\n'));

if (missing.length === 0 && problems.length === 0) {
  fs.mkdirSync('data/history/field-glossary/output', { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ chunk: data.chunk, entries }, null, 2) + '\n', 'utf8');
  console.log('WROTE', OUT);
  const back = JSON.parse(fs.readFileSync(OUT, 'utf8'));
  console.log('verify: chunk', back.chunk, 'entries', back.entries.length, 'ids match order',
    JSON.stringify(back.entries.map((e) => e.id)) === JSON.stringify(inIds));
}
