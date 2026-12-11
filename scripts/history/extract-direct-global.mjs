#!/usr/bin/env node
/**
 * Direct-config extractor, global chronological pass.
 *
 * Every consecutive client snapshot is diffed so a one-commit dev cycle is not
 * falsely reported as "zero changes". Changes across dev/live boundaries are
 * explicitly tagged `comparison_type: "cross-channel"` and retain both channel
 * labels; they are not presented as continuous live-server adjustments.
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
const sha1 = (value) => crypto.createHash('sha1').update(value).digest('hex');
const commitVersion = (commit) => (String(commit.message || '').match(/(\d+\.\d+\.\d+\.\d+)/) || [])[1] ?? null;

function sortCommits(commits) {
  return [...commits].sort((a, b) => {
    const date = String(a.committerDate || a.authorDate || '').localeCompare(String(b.committerDate || b.authorDate || ''));
    return date !== 0 ? date : a.sha.localeCompare(b.sha);
  });
}

function loadSnapshot(vehicleId, sha) {
  const file = path.join(CACHE, vehicleId, `${sha}.json.gz`);
  const missing = path.join(CACHE, vehicleId, `${sha}.missing`);
  if (fs.existsSync(missing)) return { status: 'missing' };
  if (!fs.existsSync(file)) return { status: 'not-cached' };
  const text = zlib.gunzipSync(fs.readFileSync(file)).toString('utf8');
  const parsed = parseBlkx(text);
  if (parsed.flags.parseMode === 'failed') return { status: 'parse-failed', flags: parsed.flags };
  return { status: 'ok', value: parsed.value, flags: parsed.flags };
}

function emptyContainer(value) {
  return (Array.isArray(value) && value.length === 0) || (value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0);
}

const summaries = [];
let totalCommits = 0;
let totalChanges = 0;

for (const file of fs.readdirSync(COMMITS).filter((name) => name.endsWith('.json')).sort()) {
  const history = JSON.parse(fs.readFileSync(path.join(COMMITS, file), 'utf8'));
  const vehicleId = history.vehicleId;
  const commits = sortCommits(history.commits);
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
    baselineCommits: 0,
    changesTotal: 0,
    sameChannelChanges: 0,
    crossChannelChanges: 0,
    changesByCategory: {},
    changesByChangeType: {},
    changesByChannel: {},
    changesByVersion: {},
    formatMigrations: 0,
    noiseChanges: 0,
    unclassifiedChanges: 0,
    channels: {},
    firstCommit: commits[0]?.sha ?? null,
    lastCommit: commits.at(-1)?.sha ?? null,
    firstVersion: commits.find((commit) => commitVersion(commit)) ? commitVersion(commits.find((commit) => commitVersion(commit))) : null,
    lastVersion: [...commits].reverse().find((commit) => commitVersion(commit))
      ? commitVersion([...commits].reverse().find((commit) => commitVersion(commit)))
      : null,
    errors: [],
  };
  let previous = null;
  let previousCommit = null;

  for (const commit of commits) {
    const version = commitVersion(commit);
    if (!version) {
      summary.errors.push({ commit: commit.sha, error: 'version-not-parsed', message: commit.message });
      continue;
    }
    const channelInfo = classifyCommit(version, commit.committerDate || commit.authorDate);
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
    const cycleKey = channelInfo.cycle;
    if (!summary.channels[cycleKey]) {
      summary.channels[cycleKey] = { cycle: cycleKey, channel: channelInfo.channel, evidence: channelInfo.evidence, commits: 0, changes: 0 };
    }
    summary.channels[cycleKey].commits += 1;

    if (!previous || !previousCommit) {
      summary.baselineCommits += 1;
      previous = snapshot;
      previousCommit = { ...commit, version, channelInfo };
      continue;
    }

    const comparisonType = previousCommit.channelInfo.cycle === channelInfo.cycle ? 'same-channel' : 'cross-channel';
    const formatMigration = Boolean(
      String(commit.message || '').includes('_new_format') ||
      (previous.flags.format === 'legacy-map-array' && snapshot.flags.format === 'object'),
    );
    if (formatMigration) summary.formatMigrations += 1;
    const changes = diffValues(previous.value, snapshot.value);
    if (formatMigration) {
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
        release_channel: channelInfo.channel,
        previous_release_channel: previousCommit.channelInfo.channel,
        channel_cycle: channelInfo.cycle,
        previous_channel_cycle: previousCommit.channelInfo.cycle,
        comparison_type: comparisonType,
        release_channel_evidence: channelInfo.evidence,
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
      summary.channels[cycleKey].changes += 1;
    }

    for (const change of changes) {
      const classification = classifyPath(change.path);
      const noise = [...change.noise_flags];
      if (formatMigration) noise.push('format-migration');
      if ((change.change_type === 'added' || change.change_type === 'removed') && emptyContainer(change.old_value ?? change.new_value)) {
        noise.push('empty-container');
      }
      if (change.old_type === 'array' || change.old_type === 'object' || change.new_type === 'array' || change.new_type === 'object') {
        if (emptyContainer(change.old_value) || emptyContainer(change.new_value)) noise.push('empty-container');
      }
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
        release_channel: channelInfo.channel,
        previous_release_channel: previousCommit.channelInfo.channel,
        channel_cycle: channelInfo.cycle,
        previous_channel_cycle: previousCommit.channelInfo.cycle,
        comparison_type: comparisonType,
        release_channel_evidence: channelInfo.evidence,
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
        noise_flags: [...new Set(noise)],
        file_sha256: snapshot.flags.sha256,
        previous_file_sha256: previous.flags.sha256,
      };
      stream.write(`${JSON.stringify(record)}\n`);
      summary.changesTotal += 1;
      summary.channels[cycleKey].changes += 1;
      if (comparisonType === 'same-channel') summary.sameChannelChanges += 1;
      else summary.crossChannelChanges += 1;
      summary.changesByCategory[record.category] = (summary.changesByCategory[record.category] ?? 0) + 1;
      summary.changesByChangeType[record.change_type] = (summary.changesByChangeType[record.change_type] ?? 0) + 1;
      summary.changesByChannel[record.release_channel] = (summary.changesByChannel[record.release_channel] ?? 0) + 1;
      summary.changesByVersion[record.game_version] = (summary.changesByVersion[record.game_version] ?? 0) + 1;
      if (record.classification_status === 'unclassified') summary.unclassifiedChanges += 1;
      if (record.noise_flags.length) summary.noiseChanges += 1;
    }
    previous = snapshot;
    previousCommit = { ...commit, version, channelInfo };
  }

  await new Promise((resolve, reject) => {
    stream.end(() => resolve());
    stream.on('error', reject);
  });
  fs.renameSync(tmpFile, outputFile);
  summary.channels = Object.values(summary.channels);
  fs.writeFileSync(path.join(SUMMARIES, `${vehicleId}.json`), `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  if (summary.errors.length) {
    fs.writeFileSync(path.join(ERRORS, `${vehicleId}.json`), `${JSON.stringify(summary.errors, null, 2)}\n`, 'utf8');
  }
  summaries.push(summary);
  totalCommits += summary.commitsProcessed;
  totalChanges += summary.changesTotal;
  console.log(vehicleId, {
    commits: summary.commitsProcessed,
    changes: summary.changesTotal,
    same: summary.sameChannelChanges,
    cross: summary.crossChannelChanges,
    categories: summary.changesByCategory,
    formatMigrations: summary.formatMigrations,
  });
}

fs.writeFileSync(
  path.join(ROOT, 'data', 'history', 'raw-index.json'),
  `${JSON.stringify({
    generatedAt: new Date().toISOString(),
    vehicles: summaries.length,
    commitsProcessed: totalCommits,
    changesTotal: totalChanges,
    summaries: summaries.map((summary) => ({
      vehicleId: summary.vehicleId,
      path: summary.path,
      commitsTotal: summary.commitsTotal,
      commitsProcessed: summary.commitsProcessed,
      baselineCommits: summary.baselineCommits,
      changesTotal: summary.changesTotal,
      sameChannelChanges: summary.sameChannelChanges,
      crossChannelChanges: summary.crossChannelChanges,
      categories: summary.changesByCategory,
      channels: summary.channels,
      missingBlob: summary.commitsMissingBlob,
      notCached: summary.commitsNotCached,
      parseFailed: summary.commitsParseFailed,
      formatMigrations: summary.formatMigrations,
    })),
  }, null, 2)}\n`,
  'utf8',
);
console.log('DONE', { vehicles: summaries.length, commits: totalCommits, changes: totalChanges });
