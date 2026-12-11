#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const dir = 'public/data/history';
let files = 0;
for (const name of fs.readdirSync(dir).filter((x) => x.endsWith('.json') && !['index.json', 'field-glossary.json'].includes(x))) {
  const target = path.join(dir, name);
  const config = JSON.parse(fs.readFileSync(target, 'utf8'));
  if (!Array.isArray(config.sharedWeapons)) continue;
  const seen = new Set();
  const deduped = [];
  for (const file of config.sharedWeapons) {
    const key = file.path.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push({ ...file, fields: file.fields.slice(0, 40) });
  }
  deduped.sort((a, b) => b.fields.length - a.fields.length);
  config.sharedWeapons = deduped.slice(0, 20);
  fs.writeFileSync(target, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  files += 1;
}
console.log({ files });
