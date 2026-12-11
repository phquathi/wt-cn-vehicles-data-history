#!/usr/bin/env node
/**
 * Resolve the observed dependency reference forms to current repository paths.
 * This is an index, not a historical diff: unresolved paths are reported, not
 * guessed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DEPS = path.join(ROOT, 'data', 'history', 'dependencies');
const tree = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'history', 'source', 'tree.json'), 'utf8'));
const refs = JSON.parse(fs.readFileSync(path.join(DEPS, 'index.json'), 'utf8'));
const paths = new Set(tree.tree.filter((item) => item.type === 'blob').map((item) => item.path.toLowerCase()));
const prefix = 'aces.vromfs.bin_u/';

function candidates(input) {
  let value = input.toLowerCase().replaceAll('\\', '/');
  if (value.endsWith('.blk')) value = `${value}x`;
  const out = new Set([value]);
  const replacements = [
    ['/flightmodels/gamedata/flightmodels/weaponpresets/', '/gamedata/units/tankmodels/weaponpresets/'],
    ['/flightmodels/gamedata/flightmodels/dm/', '/gamedata/flightmodels/dm/'],
    ['/flightmodels/gamedata/weapons/', '/gamedata/weapons/'],
    ['/units/tankmodels/gamedata/weapons/', '/gamedata/weapons/'],
    ['/units/tankmodels/gamedata/sensors/', '/gamedata/sensors/'],
    ['/flightmodels/gamedata/weapons/', '/gamedata/weapons/'],
  ];
  for (const [from, to] of replacements) {
    if (value.includes(from)) out.add(value.replace(from, to));
  }
  out.add(value.replaceAll('/gamedata/flightmodels/gamedata/', '/gamedata/'));
  out.add(value.replaceAll('/gamedata/units/tankmodels/gamedata/', '/gamedata/'));
  out.add(value.replace(/^aces\.vromfs\.bin_u\/gameData\//i, prefix));
  for (const candidate of [...out]) {
    if (candidate.startsWith('gamedata/')) out.add(`${prefix}${candidate}`);
    if (candidate.startsWith('flightmodels/')) out.add(`${prefix}gamedata/${candidate}`);
  }
  return [...out];
}

const resolved = [];
const unresolved = [];
const byVehicle = new Map();
for (const item of refs.paths) {
  const options = candidates(item.path);
  const hit = options.find((candidate) => paths.has(candidate));
  const row = {
    reference: item.path,
    resolvedPath: hit ?? null,
    vehicles: item.vehicles,
    occurrences: item.count,
    resolutionStatus: hit ? 'current-path-index' : 'unresolved',
    candidates: hit ? undefined : options.slice(0, 6),
  };
  if (hit) resolved.push(row);
  else unresolved.push(row);
  for (const vehicle of item.vehicles) {
    if (!byVehicle.has(vehicle)) byVehicle.set(vehicle, { vehicleId: vehicle, resolved: 0, unresolved: 0, paths: new Set() });
    const entry = byVehicle.get(vehicle);
    if (hit) { entry.resolved += 1; entry.paths.add(hit); } else entry.unresolved += 1;
  }
}
const output = {
  generatedAt: new Date().toISOString(),
  source: 'current master tree (GitHub git/trees, truncated at 56,766 entries)',
  references: refs.paths.length,
  resolved: resolved.length,
  unresolved: unresolved.length,
  resolvedRows: resolved,
  unresolvedRows: unresolved,
  byVehicle: [...byVehicle.values()].map((entry) => ({ ...entry, paths: [...entry.paths] })),
};
fs.writeFileSync(path.join(DEPS, 'resolved-index.json'), `${JSON.stringify(output, null, 2)}\n`, 'utf8');
console.log({
  references: output.references,
  resolved: output.resolved,
  unresolved: output.unresolved,
});
console.log('top resolved shared', resolved.sort((a, b) => b.vehicles.length - a.vehicles.length).slice(0, 12).map((row) => [row.vehicles.length, row.resolvedPath]));
