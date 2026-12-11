import fs from 'node:fs';
import crypto from 'node:crypto';
const BASE = 'data/history/field-glossary';
const inp = JSON.parse(fs.readFileSync(`${BASE}/input/chunk-01.json`, 'utf8')).fields;
const raw = fs.readFileSync(`${BASE}/output/chunk-01.json`);
const out = JSON.parse(raw.toString('utf8'));
const ids = out.entries.map(e => e.id);
const sameOrder = ids.length === inp.length && ids.every((id, i) => id === inp[i].id);
const uniq = new Set(ids).size === ids.length;
const empty = out.entries.filter(e => !['id', 'label', 'plain', 'effect', 'impactKind', 'confidence'].every(k => typeof e[k] === 'string' && e[k].trim()));
const kinds = new Set(out.entries.map(e => e.impactKind));
const confs = new Set(out.entries.map(e => e.confidence));
console.log(JSON.stringify({
  entries: out.entries.length,
  inputFields: inp.length,
  sameOrder,
  uniqueIds: uniq,
  emptyFields: empty.length,
  labelRange: [Math.min(...out.entries.map(e => e.label.length)), Math.max(...out.entries.map(e => e.label.length))],
  impactKinds: [...kinds].sort(),
  confidences: [...confs].sort(),
  sha256: crypto.createHash('sha256').update(raw).digest('hex'),
  bytes: raw.length,
}, null, 2));
