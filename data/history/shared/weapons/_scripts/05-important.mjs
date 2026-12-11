// Stage 5: flatten every high/medium (non-cosmetic) change into one JSONL for integration.
// Reads only data/history/shared/weapons/changes/*.json; writes important-changes.jsonl.
import fs from 'node:fs';
import path from 'node:path';
import { DIRS, BASE, ensureDirs, listManifest, pathHash, readJson, nowIso } from './lib.mjs';

ensureDirs();
const manifest = listManifest();
const outFile = path.join(BASE, 'important-changes.jsonl');
const stream = fs.createWriteStream(outFile, { encoding: 'utf8' });
const write = (s) => new Promise(resolve => { if (stream.write(s)) resolve(); else stream.once('drain', resolve); });

const IMPORTANT = new Set(['high', 'medium']);
const stats = { paths: 0, records: 0, byImportance: {}, byCategory: {}, bytes: 0, skippedPaths: [] };

for (const entry of manifest) {
  const hash = pathHash(entry.path);
  const file = path.join(DIRS.changes, `${hash}.json`);
  if (!fs.existsSync(file)) { stats.skippedPaths.push(entry.path); continue; }
  const doc = readJson(file);
  stats.paths++;
  for (const c of doc.changes) {
    if (!IMPORTANT.has(c.importance)) continue;
    const rec = {
      pathHash: hash,
      path: entry.path,
      basename: doc.basename,
      vehicles: entry.vehicles,
      field: c.field,
      changeType: c.changeType,
      oldType: c.oldType,
      newType: c.newType,
      oldValue: c.oldValue,
      newValue: c.newValue,
      importance: c.importance,
      importanceCategory: c.importanceCategory,
      importanceDomain: c.importanceDomain,
      importanceReason: c.importanceReason,
      version: c.version,
      channel: c.channel,
      fromVersion: c.fromVersion,
      fromChannel: c.fromChannel,
      channelPair: c.channelPair,
      crossChannel: c.crossChannel,
      series: c.series,
      date: c.date,
      commitSha: c.commitSha,
      noiseFlags: c.noiseFlags,
      sourceUrl: c.sourceUrl,
      rawUrl: c.rawUrl,
      rawFromUrl: c.rawFromUrl,
      comparison: c.comparison,
    };
    const line = JSON.stringify(rec) + '\n';
    stats.records++;
    stats.bytes += Buffer.byteLength(line);
    stats.byImportance[c.importance] = (stats.byImportance[c.importance] || 0) + 1;
    stats.byCategory[c.importanceCategory] = (stats.byCategory[c.importanceCategory] || 0) + 1;
    await write(line);
  }
}
await new Promise(resolve => stream.end(resolve));

const state = { stage: 'important', generatedAt: nowIso(), outFile: 'data/history/shared/weapons/important-changes.jsonl', ...stats };
fs.writeFileSync(path.join(DIRS.state, 'stage5-important.json'), JSON.stringify(state, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ records: stats.records, paths: stats.paths, bytes: stats.bytes, byImportance: stats.byImportance, skipped: stats.skippedPaths.length }, null, 2));
