#!/usr/bin/env node
/** Merge the six batch glossaries and validate complete id coverage. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASE = path.join(ROOT, 'data', 'history', 'field-glossary');
const inventory = JSON.parse(fs.readFileSync(path.join(BASE, 'inventory.json'), 'utf8'));
const expected = new Set(inventory.fields.map((field) => field.id));
const entries = new Map();
const errors = [];

for (let index = 1; index <= 6; index += 1) {
  const file = path.join(BASE, 'output', `chunk-${String(index).padStart(2, '0')}.json`);
  if (!fs.existsSync(file)) {
    errors.push(`missing ${file}`);
    continue;
  }
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const entry of parsed.entries ?? []) {
    if (!entry.id || !expected.has(entry.id)) {
      errors.push(`unknown id ${entry.id} in chunk ${index}`);
      continue;
    }
    if (entries.has(entry.id)) {
      errors.push(`duplicate id ${entry.id}`);
      continue;
    }
    if (!entry.label || !entry.plain || !entry.effect) {
      errors.push(`empty fields for ${entry.id}`);
      continue;
    }
    entries.set(entry.id, {
      id: entry.id,
      label: entry.label,
      plain: entry.plain,
      effect: entry.effect,
      impactKind: entry.impactKind ?? 'unknown',
      confidence: ['high', 'medium', 'low'].includes(entry.confidence) ? entry.confidence : 'low',
    });
  }
}

const missing = [...expected].filter((id) => !entries.has(id));
if (missing.length) errors.push(`missing ids ${missing.length}`);
if (errors.length) {
  console.error(errors.slice(0, 30).join('\n'));
  console.error(`ERRORS ${errors.length}; entries ${entries.size}/${expected.size}`);
  process.exitCode = 1;
}

const output = {
  generatedAt: new Date().toISOString(),
  source: 'six LLM-generated batch glossaries, one entry per normalized field identity',
  total: expected.size,
  covered: entries.size,
  missing,
  entries: [...entries.values()],
};
fs.writeFileSync(path.join(BASE, 'glossary.json'), `${JSON.stringify(output, null, 2)}\n`, 'utf8');
fs.mkdirSync(path.join(ROOT, 'public', 'data', 'history'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'public', 'data', 'history', 'field-glossary.json'), `${JSON.stringify(output, null, 2)}\n`, 'utf8');
console.log({ expected: expected.size, covered: entries.size, missing: missing.length, errors: errors.length });
