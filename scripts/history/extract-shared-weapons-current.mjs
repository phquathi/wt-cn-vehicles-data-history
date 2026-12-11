#!/usr/bin/env node
/**
 * Read every shared weapon path referenced by the 84 vehicles and extract the
 * current gameplay-relevant facts. This is an inventory of current files, not
 * a fabricated history; historical changes remain in the separate weapon layer.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'history', 'shared', 'weapons-paths-all.json'), 'utf8'));
const OUT = path.join(ROOT, 'data', 'history', 'shared', 'weapons-current');
fs.mkdirSync(OUT, { recursive: true });

const IMPORTANT = /shotfreq|reload|bullets|burst|salvo|caliber|^mass$|mass$|speed|maxdistance|range|overload|loadfactor|glimit|maxg|reqaccel|finslataccel|mach|endspeed|force|timefire|timelife|warhead|warheadmass|guidance|guidelinetype|guidancetype|seeker|lock|launch|explosive|armorpower|armorpower|penetration|thrust|booster|burntime|dispersion|accuracy|spread|damage|^hp$|armorthickness|armorclass|armorthrough|drag|cxk|maxdeltaangle|wingarea/i;
const IGNORE = /fx|sound|visual|model|mesh|skin|texture|image|icon|animation|emitter|decal|node/i;

function extract(root) {
  const fields = [];
  const walk = (value, keyPath) => {
    if (fields.length >= 240) return;
    if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, `${keyPath}/${index}`));
      return;
    }
    if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) {
        if (IGNORE.test(key)) continue;
        walk(child, keyPath ? `${keyPath}/${key}` : key);
      }
      return;
    }
    const leaf = keyPath.split('/').at(-1) ?? '';
    if (!IMPORTANT.test(leaf) || value === null || value === '') return;
    fields.push({
      path: keyPath,
      label: leaf,
      value,
      type: typeof value,
    });
  };
  walk(root, '');
  return fields;
}

async function fetchOne(entry) {
  const url = `https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/master/${entry.path}`;
  try {
    const response = await fetch(url, { headers: { 'User-Agent': 'wt-cn-shared-weapons' } });
    if (!response.ok) return { ...entry, status: response.status, fields: [] };
    const text = await response.text();
    const parsed = JSON.parse(text);
    return { ...entry, status: 200, bytes: text.length, fields: extract(parsed), sourceUrl: url };
  } catch (error) {
    return { ...entry, status: 'parse-error', error: String(error), fields: [] };
  }
}

const results = [];
for (let index = 0; index < manifest.length; index += 12) {
  const batch = manifest.slice(index, index + 12);
  results.push(...(await Promise.all(batch.map(fetchOne))));
  console.log(`${Math.min(index + 12, manifest.length)} / ${manifest.length}`);
}

fs.writeFileSync(path.join(OUT, 'facts.json'), `${JSON.stringify({
  generatedAt: new Date().toISOString(),
  source: 'Datamine master raw files',
  requested: manifest.length,
  ok: results.filter((row) => row.status === 200).length,
  missing: results.filter((row) => row.status === 404).length,
  errors: results.filter((row) => row.status !== 200 && row.status !== 404).length,
  files: results,
}, null, 2)}\n`, 'utf8');

const byVehicle = new Map();
for (const row of results) {
  if (row.status !== 200 || !row.fields.length) continue;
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

for (const file of fs.readdirSync(path.join(ROOT, 'public', 'data', 'history')).filter((name) => name.endsWith('.json') && !['index.json', 'field-glossary.json'].includes(name))) {
  const target = path.join(ROOT, 'public', 'data', 'history', file);
  const config = JSON.parse(fs.readFileSync(target, 'utf8'));
  config.sharedWeapons = byVehicle.get(config.vehicleId) ?? [];
  fs.writeFileSync(target, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
}

console.log({
  requested: results.length,
  ok: results.filter((row) => row.status === 200).length,
  missing: results.filter((row) => row.status === 404).length,
  vehicles: byVehicle.size,
  facts: [...byVehicle.values()].reduce((sum, rows) => sum + rows.reduce((n, row) => n + row.fields.length, 0), 0),
});
