#!/usr/bin/env node
/**
 * Build the unique field inventory used for one-time field glossaries.
 * Field identities are root|leaf with numeric array indices normalized so a
 * family such as AileronCd[0] / AileronCd[1] shares one explanation.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const HISTORY = path.join(ROOT, 'public', 'data', 'history');
const OUT = path.join(ROOT, 'data', 'history', 'field-glossary', 'input');
fs.mkdirSync(OUT, { recursive: true });

const identityParts = (fieldPath) => {
  const normalized = String(fieldPath || '')
    .replace(/\/\d+(?=\/|$)/g, '/[]')
    .replace(/\[\d+\]/g, '[]')
    .replace(/#\d+$/g, '#[]');
  const parts = normalized.split(/[./]/).filter(Boolean);
  return {
    root: parts[0] || '(root)',
    key: parts.at(-1) || '(root)',
    normalized,
  };
};

const inventory = new Map();
for (const file of fs.readdirSync(HISTORY).filter((name) => name.endsWith('.json') && name !== 'index.json')) {
  const config = JSON.parse(fs.readFileSync(path.join(HISTORY, file), 'utf8'));
  const rows = [
    ...config.commits.flatMap((commit) => commit.changes),
    ...(config.shared?.flightModels ?? []).flatMap((model) => model.commits.flatMap((commit) => commit.changes)),
  ];
  for (const change of rows) {
    const { root, key, normalized } = identityParts(change.fieldPath);
    const id = `${root}|${key}`;
    if (!inventory.has(id)) {
      inventory.set(id, {
        id,
        root,
        key,
        category: change.categoryLabel || change.category || '未分类',
        count: 0,
        changeTypes: new Set(),
        samplePaths: new Set(),
        samples: [],
      });
    }
    const entry = inventory.get(id);
    entry.count += 1;
    entry.changeTypes.add(change.changeType);
    if (entry.samplePaths.size < 3) entry.samplePaths.add(normalized);
    if (entry.samples.length < 2) {
      entry.samples.push({
        type: change.changeType,
        old: String(change.oldText ?? '').slice(0, 120),
        new: String(change.newText ?? '').slice(0, 120),
        version: change.version ?? null,
      });
    }
    entry.category = entry.category || change.categoryLabel || change.category;
  }
}

const rows = [...inventory.values()]
  .map((entry) => ({
    ...entry,
    changeTypes: [...entry.changeTypes].sort(),
    samplePaths: [...entry.samplePaths],
  }))
  .sort((a, b) => a.category.localeCompare(b.category, 'zh-CN') || b.count - a.count || a.id.localeCompare(b.id));

fs.writeFileSync(path.join(ROOT, 'data', 'history', 'field-glossary', 'inventory.json'), `${JSON.stringify({ generatedAt: new Date().toISOString(), count: rows.length, fields: rows }, null, 2)}\n`, 'utf8');

const CHUNKS = 6;
const chunks = Array.from({ length: CHUNKS }, () => []);
rows.forEach((row, index) => chunks[index % CHUNKS].push(row));
chunks.forEach((chunk, index) => {
  const file = `chunk-${String(index + 1).padStart(2, '0')}.json`;
  fs.writeFileSync(path.join(OUT, file), `${JSON.stringify({ chunk: index + 1, totalChunks: CHUNKS, generatedAt: new Date().toISOString(), fields: chunk }, null, 2)}\n`, 'utf8');
  console.log(file, chunk.length);
});
console.log('inventory', rows.length);
