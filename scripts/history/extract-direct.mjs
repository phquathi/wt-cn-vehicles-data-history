#!/usr/bin/env node
/**
 * Extract direct vehicle-config history from cached Datamine blobs.
 *
 * Every path-changing commit is parsed and recursively diffed against the
 * previous state **within the same release/dev cycle**. Live and dev snapshots
 * are never treated as one continuous series. Raw changes retain unknown
 * fields and are written as JSONL; no display filtering happens here.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseBlkx } from './lib/blkx.mjs';
import { diffValues } from './lib/diff.mjs';
import { classifyPath } from './lib/categories.mjs';
import { classifyCommit } from './lib/channels.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const COMMITS = path.join(ROOT, 'data', 'history', 'commits');
const CACHE = path.join(ROOT, 'data', 'history', 'cache');
const RAW = path.join(ROOT, 'data', 'history', 'raw');
const SUMMARIES = path.join(ROOT, 'data', 'history', 'raw-summary');
const ERRORS = path.join(ROOT, 'data', 'history', 'errors');
fs.mkdirSync(RAW, { recursive: true });
fs.mkdirSync(SUMMARIES, { recursive: true });
fs.mkdirSync(ERRORS, { recursive: true });
const REPO = 'gszabi99/War-Thunder-Datamine';

function sha1(value) {
  return crypto.createHash('sha1').update(value).digest('hex');
}

function commitVersion(commit) {
  const match = String(commit.message || '').match(/(\d+\.\d+\.\d+\.\d+)/);
  return match ? match[0] : null;
}

function loadSnapshot(vehicleId, sha) {
  const file = path.join(CACHE, vehicleId, `${sha}.json.gz`);
  const missing = path.join(CACHE, vehicleId, `${sha}.missing`);
  if (fs.existsSync(missing)) return { status: 'missing' };
  if (!fs.existsSync(file)) return { status: 'not-cached' };
  const text = zlib.gunzipSync(fs.readFileSync(file)).toString('utf8');
  const parsed = parseBlkx(text);
  if (parsed.flags.parseMode === 'failed') return { status: 'parse-failed', flags: parsed.flags };
  return { status: 'ok', value: parsed.value, flags: parsed.flags, text };
}

function sortCommits(commits) {
  return [...commits].sort((a, b) => {
    const date = String(a.committerDate || a.authorDate || '').localeCompare(String(b.committerDate || b.authorDate || ''));
    return date !== 0 ? date : a.sha.localeCompare(b.sha);
  });
}

function channelize(history) {
  const groups = new Map();
  for (const commit of history.commits) {
    const version = commitVersion(commit);
    const info = classifyCommit(version, commit.committerDate || commit.authorDate);
    const key = info.cycle;
    if (!groups.has(key)) groups.set(key, { key, channel: info.channel, evidence: info.evidence, commits: [] });
    const group = groups.get(key);
    group.commits.push({ ...commit, version, channelInfo: info });
  }
  for (const group of groups.values()) group.commits = sortCommits(group.commits);
  return [...groups.values()].sort((a, b) => {
    const firstA = a.commits[0]?.committerDate || '';
    const firstB = b.commits[0]?.committerDate || '';
    return firstA.localeCompare(firstB);
  });
}

let totalVehicles = 0;
let totalCommits = 0;
let totalChanges = 0;
const globalErrors = [];
const vehicleSummaries = [];
const files = fs.readdirSync(COMMITS).filter((name) => name.endsWith('.json')).sort();

for (const file of files) {
  const history = JSON.parse(fs.readFileSync(path.join(COMMITS, file), 'utf8'));
  const vehicleId = history.vehicleId;
  const groups = channelize(history);
  const outputFile = path.join(RAW, `${vehicleId}.jsonl`);
  const tmpFile = `${outputFile}.tmp`;
  const stream = fs.createWriteStream(tmpFile, { encoding: 'utf8' });
  const summary = {
    vehicleId,
    unitId: history.unitId,
    path: history.path,
    generatedAt: new Date().toISOString(),
    commitsTotal: history.commits.length,
    commitsProcessed: 0,
    commitsMissingBlob: 0,
    commitsNotCached: 0,
    commitsParseFailed: 0,
    changesTotal: 0,
    changesByCategory: {},
    changesByChangeType: {},
    changesByChannel: {},
    changesByVersion: {},
    formatMigrations: 0,
    noiseChanges: 0,
    unclassifiedChanges: 0,
    channels: [],
    errors: [],
  };

  for (const group of groups) {
    let previous = null;
    let previousCommit = null;
    const channelSummary = {
      cycle: group.key,
      channel: group.channel,
      evidence: group.evidence,
      commits: group.commits.length,
      processed: 0,
      changes: 0,
      firstVersion: group.commits.find((commit) => commitVersion(commit))?.version ?? null,
      lastVersion: [...group.commits].reverse().find((commit) => commitVersion(commit))?.version ?? null,
      firstCommit: group.commits[0]?.sha ?? null,
      lastCommit: group.commits.at(-1)?.sha ?? null,
    };
    for (const commit of group.commits) {
      const version = commit.version;
      if (!version) {
        summary.errors.push({ commit: commit.sha, error: 'version-not-parsed', message: commit.message });
        continue;
      }
      const snapshot = loadSnapshot(vehicleId, commit.sha);
      if (snapshot.status === 'not-cached') {
        summary.commitsNotCached += 1;
        continue;
      }
      if (snapshot.status === 'missing') {
        summary.commitsMissingBlob += 1;
        previous = null;
        previousCommit = null;
        continue;
      }
      if (snapshot.status === 'parse-failed') {
        summary.commitsParseFailed += 1;
        summary.errors.push({ commit: commit.sha, error: 'parse-failed', detail: snapshot.flags?.error ?? null });
        previous = null;
        previousCommit = null;
        continue;
      }
      summary.commitsProcessed += 1;
      channelSummary.processed += 1;
      if (!previous || !previousCommit) {
        previous = snapshot;
        previousCommit = commit;
        continue;
      }

      const formatMigration = Boolean(
        String(commit.message || '').includes('_new_format') ||
        (previous.flags.format === 'legacy-map-array' && snapshot.flags.format === 'object'),
      );
      const changes = diffValues(previous.value, snapshot.value);
      if (formatMigration) {
        summary.formatMigrations += 1;
        const migrationRecord = {
          change_id: sha1(`${vehicleId}:${commit.sha}:/:file_format_migration`),
          vehicle_id: vehicleId,
          unit_id: history.unitId ?? null,
          game_version: version,
          previous_game_version: previousCommit.version ?? null,
          commit_sha: commit.sha,
          parent_commit_sha: commit.parents?.[0] ?? null,
          previous_commit_sha: previousCommit.sha,
          commit_date: commit.committerDate ?? commit.authorDate ?? null,
          author_date: commit.authorDate ?? null,
          release_channel: group.channel,
          channel_cycle: group.key,
          release_channel_evidence: group.evidence,
          source_repository: REPO,
          source_path: history.path,
          previous_source_path: history.path,
          field_path: '/',
          change_type: 'file_format_migration',
          old_value: previous.flags.format,
          new_value: snapshot.flags.format,
          category: 'format',
          subcategory: 'migration',
          dependency_type: 'direct',
          dependency_path: null,
          affected_vehicles: [vehicleId],
          source_url: `https://github.com/${REPO}/blob/${commit.sha}/${history.path}`,
          previous_source_url: `https://github.com/${REPO}/blob/${previousCommit.sha}/${history.path}`,
          official_source_url: null,
          verification_status: 'raw-commit-blob',
          classification_status: 'format-migration',
          noise_flags: ['format-migration'],
          file_sha256: snapshot.flags.sha256,
          previous_file_sha256: previous.flags.sha256,
        };
        stream.write(`${JSON.stringify(migrationRecord)}\n`);
        summary.changesTotal += 1;
        channelSummary.changes += 1;
      }
      for (const change of changes) {
        const classification = classifyPath(change.path);
        const noise = [...change.noise_flags];
        if (formatMigration) noise.push('format-migration');
        const record = {
          change_id: sha1(`${vehicleId}:${commit.sha}:${change.path}:${change.change_type}:${JSON.stringify(change.old_value)}:${JSON.stringify(change.new_value)}`),
          vehicle_id: vehicleId,
          unit_id: history.unitId ?? null,
          game_version: version,
          previous_game_version: previousCommit.version ?? null,
          commit_sha: commit.sha,
          parent_commit_sha: commit.parents?.[0] ?? null,
          previous_commit_sha: previousCommit.sha,
          commit_date: commit.committerDate ?? commit.authorDate ?? null,
          author_date: commit.authorDate ?? null,
          release_channel: group.channel,
          channel_cycle: group.key,
          release_channel_evidence: group.evidence,
          source_repository: REPO,
          source_path: history.path,
          previous_source_path: history.path,
          field_path: change.path,
          change_type: change.change_type,
          old_value: change.old_value,
          new_value: change.new_value,
          old_type: change.old_type,
          new_type: change.new_type,
          category: classification.category,
          subcategory: classification.subcategory,
          dependency_type: 'direct',
          dependency_path: null,
          affected_vehicles: [vehicleId],
          source_url: `https://github.com/${REPO}/blob/${commit.sha}/${history.path}`,
          previous_source_url: `https://github.com/${REPO}/blob/${previousCommit.sha}/${history.path}`,
          official_source_url: null,
          verification_status: 'raw-commit-blob',
          classification_status: noise.includes('format-migration') ? 'format-migration' : classification.classification_status,
          noise_flags: noise,
          file_sha256: snapshot.flags.sha256,
          previous_file_sha256: previous.flags.sha256,
        };
        stream.write(`${JSON.stringify(record)}\n`);
        summary.changesTotal += 1;
        channelSummary.changes += 1;
        summary.changesByCategory[record.category] = (summary.changesByCategory[record.category] ?? 0) + 1;
        summary.changesByChangeType[record.change_type] = (summary.changesByChangeType[record.change_type] ?? 0) + 1;
        summary.changesByChannel[record.release_channel] = (summary.changesByChannel[record.release_channel] ?? 0) + 1;
        summary.changesByVersion[record.game_version] = (summary.changesByVersion[record.game_version] ?? 0) + 1;
        if (record.classification_status === 'unclassified') summary.unclassifiedChanges += 1;
        if (noise.length) summary.noiseChanges += 1;
      }
      previous = snapshot;
      previousCommit = commit;
    }
    summary.channels.push(channelSummary);
  }

  await new Promise((resolve, reject) => {
    stream.end(() => resolve());
    stream.on('error', reject);
  });
  fs.renameSync(tmpFile, outputFile);
  fs.writeFileSync(path.join(SUMMARIES, `${vehicleId}.json`), `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  if (summary.errors.length) {
    fs.writeFileSync(path.join(ERRORS, `${vehicleId}.json`), `${JSON.stringify(summary.errors, null, 2)}\n`, 'utf8');
  }
  vehicleSummaries.push(summary);
  totalVehicles += 1;
  totalCommits += summary.commitsProcessed;
  totalChanges += summary.changesTotal;
  console.log(vehicleId, {
    commits: summary.commitsProcessed,
    changes: summary.changesTotal,
    categories: summary.changesByCategory,
    missing: summary.commitsMissingBlob,
    notCached: summary.commitsNotCached,
    parseFailed: summary.commitsParseFailed,
    formatMigrations: summary.formatMigrations,
  });
}

fs.writeFileSync(
  path.join(ROOT, 'data', 'history', 'raw-index.json'),
  `${JSON.stringify({
    generatedAt: new Date().toISOString(),
    vehicles: totalVehicles,
    commitsProcessed: totalCommits,
    changesTotal: totalChanges,
    summaries: vehicleSummaries.map((summary) => ({
      vehicleId: summary.vehicleId,
      path: summary.path,
      commitsTotal: summary.commitsTotal,
      commitsProcessed: summary.commitsProcessed,
      changesTotal: summary.changesTotal,
      categories: summary.changesByCategory,
      channels: summary.channels.map((channel) => ({ cycle: channel.cycle, channel: channel.channel, commits: channel.commits, changes: channel.changes })),
      missingBlob: summary.commitsMissingBlob,
      notCached: summary.commitsNotCached,
      parseFailed: summary.commitsParseFailed,
      formatMigrations: summary.formatMigrations,
    })),
  }, null, 2)}\n`,
  'utf8',
);
console.log('DONE', { vehicles: totalVehicles, commits: totalCommits, changes: totalChanges });
