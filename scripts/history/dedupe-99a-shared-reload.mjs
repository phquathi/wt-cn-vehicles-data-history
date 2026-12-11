#!/usr/bin/env node
/** Remove the shared-cannon shotFreq row duplicated by the explicit reload-chain event. */
import fs from 'node:fs';

const file = 'public/data/history/2.17-ztz99a.json';
const config = JSON.parse(fs.readFileSync(file, 'utf8'));
if (!Array.isArray(config.sharedWeaponsHistory)) process.exit(0);
let removed = 0;
config.sharedWeaponsHistory = config.sharedWeaponsHistory.filter((commit) => {
  const pathMatch = /125mm_type_99a_user_cannon\.blkx$/i.test(commit.dependencyPath ?? '');
  if (!pathMatch || commit.version !== '2.53.0.39') return true;
  const before = commit.changes.length;
  commit.changes = commit.changes.filter((change) => !/shotfreq/i.test(change.fieldPath ?? ''));
  removed += before - commit.changes.length;
  commit.changeCount = commit.changes.length;
  commit.categories = commit.changes.length ? { weapons: commit.changes.length } : {};
  return commit.changes.length > 0;
});
if (removed) {
  config.sharedWeaponsTotals = {
    files: new Set(config.sharedWeaponsHistory.map((commit) => commit.dependencyPath)).size,
    commits: config.sharedWeaponsHistory.length,
    changes: config.sharedWeaponsHistory.reduce((sum, commit) => sum + commit.changeCount, 0),
  };
  fs.writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
}
console.log({ removed, commits: config.sharedWeaponsHistory.length });
