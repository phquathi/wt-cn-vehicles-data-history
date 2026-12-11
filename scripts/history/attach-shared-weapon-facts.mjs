#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const facts = JSON.parse(fs.readFileSync('data/history/shared/weapons-current/facts.json', 'utf8'));
const byVehicle = new Map();
for (const row of facts.files) {
  if (row.status !== 200 || !row.fields?.length) continue;
  for (const vehicle of row.vehicles) {
    if (!byVehicle.has(vehicle)) byVehicle.set(vehicle, []);
    byVehicle.get(vehicle).push({
      path: row.path,
      name: path.posix.basename(row.path, '.blkx'),
      sourceUrl: row.sourceUrl,
      fields: row.fields.slice(0, 80),
    });
  }
}
for (const name of fs.readdirSync('public/data/history').filter((x) => x.endsWith('.json') && !['index.json', 'field-glossary.json'].includes(x))) {
  const target = path.join('public/data/history', name);
  const config = JSON.parse(fs.readFileSync(target, 'utf8'));
  config.sharedWeapons = byVehicle.get(config.vehicleId) ?? [];
  fs.writeFileSync(target, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
}
console.log({ vehicles: byVehicle.size });
