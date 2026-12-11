// Stage 3: parse/normalize cached blobs, diff consecutive present snapshots, write per-path change files.
import fs from 'node:fs';
import path from 'node:path';
import {
  DIRS, API, REPO, SINCE, SCHEMA, RAW, ensureDirs, listManifest, pathHash, writeJson, readJson, readJsonGz,
  nowIso, pool, parseBlob, diffSnapshots, topSection, incr, sortObject,
  loadVersionIndex, attributeVersion, deriveChannel, typeOf, ghGet, classifyWeaponField,
} from './lib.mjs';

ensureDirs();
const manifest = listManifest();
const args = new Set(process.argv.slice(2));
const only = args.has('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
const targets = only ? manifest.filter(m => pathHash(m.path) === only || m.path.includes(only)) : manifest;

const vIdx = loadVersionIndex();

// Baseline commits can be pre-window; fetch their metadata once (only where the baseline blob exists).
const baselineMetaFile = path.join(DIRS.state, 'baseline-commits.json');
const baselineMeta = fs.existsSync(baselineMetaFile) ? readJson(baselineMetaFile) : {};
async function commitMeta(sha) {
  if (baselineMeta[sha]) return baselineMeta[sha];
  const r = await ghGet(`${API}/repos/${REPO}/commits/${sha}`);
  if (!r.ok) return null;
  const c = r.json;
  const meta = {
    sha: c.sha,
    parents: (c.parents || []).map(p => p.sha),
    date: c.commit?.committer?.date || c.commit?.author?.date || null,
    authorDate: c.commit?.author?.date || null,
    message: c.commit?.message || '',
    htmlUrl: c.html_url || `https://github.com/${REPO}/commit/${c.sha}`,
  };
  baselineMeta[sha] = meta;
  writeJson(baselineMetaFile, baselineMeta);
  return meta;
}

function snapshotInfoFromCommit(commit) {
  const attr = attributeVersion(commit, vIdx);
  const ch = deriveChannel(attr.version, commit.date, vIdx.majors);
  return {
    sha: commit.sha,
    parents: commit.parents,
    date: commit.date,
    message: commit.message,
    htmlUrl: commit.htmlUrl,
    version: attr.version,
    versionBasis: attr.versionBasis,
    versionTag: attr.versionTag,
    indexChannel: attr.indexChannel,
    officialMajorDate: ch.officialDate,
    channel: ch.channel,
    channelCycle: ch.channelCycle,
    channelRule: ch.channelRule,
    channelConfidence: ch.channelConfidence,
    channelCaveat: ch.channelCaveat || null,
  };
}

async function processPath(entry) {
  const hash = pathHash(entry.path);
  const commitDoc = readJson(path.join(DIRS.commits, `${hash}.json`));
  const idxDoc = readJson(path.join(DIRS.cache, hash, '_index.json'));
  const bySha = new Map(idxDoc.order.filter(o => o.sha).map(o => [o.sha, o]));
  const cacheDir = path.join(DIRS.cache, hash);

  // Assemble snapshots: optional baseline (parent of oldest in-window commit) then commits oldest-first.
  const snapshots = [];
  const baselineSha = idxDoc.baselineSha;
  if (baselineSha) {
    const meta = await commitMeta(baselineSha);
    const info = meta
      ? snapshotInfoFromCommit(meta)
      : { sha: baselineSha, parents: [], date: null, message: null, htmlUrl: `https://github.com/${REPO}/commit/${baselineSha}`, version: null, versionBasis: 'baseline-commit-unavailable', versionTag: null, indexChannel: null, officialMajorDate: null, channel: 'unknown', channelCycle: 'unknown', channelRule: 'baseline-commit-unavailable' };
    info.role = 'baseline';
    info.preWindow = true;
    snapshots.push(info);
  }
  for (const c of commitDoc.commits) {
    const info = snapshotInfoFromCommit(c);
    info.role = 'commit';
    info.preWindow = false;
    snapshots.push(info);
  }

  // Load and parse cached blob for each snapshot.
  const unresolved = [];
  for (const s of snapshots) {
    const cacheRec = bySha.get(s.sha);
    const cacheFile = path.join(cacheDir, `${s.sha}.json.gz`);
    s.cacheFile = `${hash}/${s.sha}.json.gz`;
    s.sourceUrl = cacheRec?.httpStatus === 200 ? `${RAW}/${REPO}/${s.sha}/${entry.path}` : null;
    if (!fs.existsSync(cacheFile)) {
      s.presence = 'unavailable';
      s.reason = 'cache-file-missing';
      unresolved.push({ sha: s.sha, kind: 'cache-missing', role: s.role });
      continue;
    }
    let env;
    try { env = readJsonGz(cacheFile); } catch (e) {
      s.presence = 'unavailable';
      s.reason = `cache-decode-failed: ${e.message}`;
      unresolved.push({ sha: s.sha, kind: 'cache-decode-failed', role: s.role });
      continue;
    }
    s.httpStatus = env.httpStatus;
    s.bytes = env.byteLength || 0;
    s.sha256 = env.sha256 || null;
    if (env.httpStatus === 404) {
      s.presence = 'absent';
      s.reason = env.reason || 'raw-404-not-found-at-this-sha';
      continue;
    }
    if (env.httpStatus !== 200 || typeof env.rawText !== 'string') {
      s.presence = 'unavailable';
      s.reason = `blob-http-${env.httpStatus}`;
      unresolved.push({ sha: s.sha, kind: 'blob-http-error', role: s.role, status: env.httpStatus });
      continue;
    }
    if (env.rawText.trim() === '') {
      // A zero-byte .blkx is a real build state (verified 200 + Content-Length 0 upstream),
      // not a fetch failure: record it explicitly and never fabricate field diffs from it.
      s.presence = 'empty';
      s.reason = 'zero-byte-blob-at-this-commit';
      continue;
    }
    try {
      const parsed = parseBlob(env.rawText);
      s.presence = 'present';
      s.format = parsed.format;
      s.normalization = parsed.normalization;
      s.value = parsed.value;
      s.topLevelKeys = parsed.normalization.topLevelKeys;
    } catch (e) {
      s.presence = 'unavailable';
      s.reason = `json-parse-failed: ${String(e.message).slice(0, 160)}`;
      unresolved.push({ sha: s.sha, kind: 'json-parse-failed', role: s.role, error: String(e.message).slice(0, 200) });
    }
  }

  // Diff consecutive *present* snapshots; record presence transitions separately.
  const comparisons = [];
  const changes = [];
  const ctx = {
    seq: 0, floatEpsilonSuppressed: 0, arrayReorders: 0,
    comparisons: 0, presenceChanges: 0, crossChannelComparisons: 0,
    byChangeType: {}, bySection: {}, byChannelPair: {}, bySeries: {}, byNoiseFlag: {}, byMajor: {},
    byImportance: {}, byImportanceCategory: {}, byImportanceDomain: {},
    importantChanges: 0, importantContentChanges: 0, cosmeticChanges: 0, gameplayRelevantChanges: 0,
    contentChanges: 0, formatArtifactChanges: 0, withinChannelChanges: 0, crossChannelChanges: 0,
  };
  let lastPresent = null;
  let pendingAbsent = [];

  for (let i = 0; i < snapshots.length; i++) {
    const s = snapshots[i];
    if (s.presence === 'present') {
      if (!lastPresent) {
        // File first observed present within coverage: report creation, no field expansion (blob is cached).
        const prev = i > 0 ? snapshots[i - 1] : null;
        const afterEmpty = Boolean(prev && prev.presence === 'empty');
        const rec = baseChange(entry, s, null, ctx, 'file-presence');
        rec.oldValue = afterEmpty
          ? { present: true, empty: true, bytes: 0, sha: prev.sha, version: prev.version, channel: prev.channel }
          : { present: false };
        rec.newValue = { present: true, sha: s.sha, sha256: s.sha256, bytes: s.bytes, version: s.version, channel: s.channel, format: s.format, topLevelKeys: s.topLevelKeys };
        rec.changeType = afterEmpty ? 'file-populated' : 'file-created';
        rec.noiseFlags = s.preWindow ? ['baseline-before-window'] : [];
        if (afterEmpty) rec.noiseFlags.push('after-zero-byte-blob');
        changes.push(rec);
        ctx.presenceChanges++;
        incr(ctx.byChangeType, rec.changeType);
      } else {
        const cmp = {
          i: comparisons.length,
          fromSha: lastPresent.sha,
          toSha: s.sha,
          fromRole: lastPresent.role,
          toRole: s.role,
          fromVersion: lastPresent.version,
          toVersion: s.version,
          fromChannel: lastPresent.channel,
          toChannel: s.channel,
          channelPair: `${lastPresent.channel}->${s.channel}`,
          channelCyclePair: `${lastPresent.channelCycle}->${s.channelCycle}`,
          crossChannel: lastPresent.channel !== s.channel,
          series: lastPresent.channel !== s.channel ? 'cross-channel' : 'within-channel',
          sameVersionPair: Boolean(lastPresent.version) && lastPresent.version === s.version,
          formatConversion: /_new_format/.test(s.message || ''),
          previousSnapshotFormatConversion: /_new_format/.test(lastPresent.message || ''),
          fromDate: lastPresent.date,
          toDate: s.date,
          fromMessage: lastPresent.message,
          toMessage: s.message,
          toParents: s.parents,
          interveningAbsent: pendingAbsent.slice(),
          fromFormat: lastPresent.format,
          toFormat: s.format,
          sourceUrls: {
            commit: s.htmlUrl,
            rawFrom: `${RAW}/${REPO}/${lastPresent.sha}/${entry.path}`,
            rawTo: `${RAW}/${REPO}/${s.sha}/${entry.path}`,
          },
          counts: null,
        };
        const d = diffSnapshots(lastPresent.value, s.value);
        ctx.floatEpsilonSuppressed += d.ctx.floatEpsilonSuppressed;
        ctx.arrayReorders += d.ctx.arrayReorders;
        ctx.seq = d.ctx.seq;
        const cmpFlags = [];
        if (cmp.crossChannel) cmpFlags.push('cross-channel-comparison');
        if (cmp.formatConversion) cmpFlags.push('format-conversion-commit');
        else if (cmp.previousSnapshotFormatConversion) cmpFlags.push('previous-snapshot-format-conversion');
        if (cmp.sameVersionPair) cmpFlags.push('same-version-recommit');
        for (const ch of d.changes) {
          const full = { ...ch, ...contextFields(entry, cmp) };
          full.comparison = cmp.i;
          full.series = cmp.series;
          full.noiseFlags = [...new Set([...(full.noiseFlags || []), ...cmpFlags])];
          const cls = classifyWeaponField(full.field, full.oldValue, full.newValue, full.changeType, {
            containerSummary: Boolean(full.containerSummary),
            valueType: full.newType !== 'absent' ? full.newType : full.oldType,
          });
          full.importanceCategory = cls.category;
          full.importanceDomain = cls.domain;
          full.importance = cls.importance;
          full.importanceReason = cls.reason;
          full.cosmetic = cls.cosmetic;
          if (cls.cosmetic) full.noiseFlags = [...new Set([...full.noiseFlags, 'cosmetic-field'])];
          changes.push(full);
          incr(ctx.byChangeType, full.changeType);
          incr(ctx.bySection, topSection(full.field));
          incr(ctx.byChannelPair, cmp.channelPair);
          incr(ctx.bySeries, cmp.series);
          incr(ctx.byMajor, cmp.toVersion ? cmp.toVersion.split('.').slice(0, 2).join('.') : 'unknown');
          incr(ctx.byImportance, full.importance);
          incr(ctx.byImportanceCategory, full.importanceCategory);
          incr(ctx.byImportanceDomain, full.importanceDomain);
          const formatArtifact = full.noiseFlags.some(f => f === 'format-conversion-commit'
            || f === 'empty-container-format-artifact' || f === 'scalar-to-pair-format-artifact' || f === 'same-version-recommit');
          if (full.importance === 'high' || full.importance === 'medium') {
            ctx.importantChanges++;
            if (!formatArtifact) ctx.importantContentChanges++;
          }
          if (cls.cosmetic) ctx.cosmeticChanges++;
          else ctx.gameplayRelevantChanges++;
          for (const f of full.noiseFlags) incr(ctx.byNoiseFlag, f);
          if (formatArtifact) ctx.formatArtifactChanges++;
          else ctx.contentChanges++;
          if (cmp.series === 'cross-channel') ctx.crossChannelChanges++;
          else ctx.withinChannelChanges++;
        }
        cmp.counts = {
          changes: d.changes.length,
          floatEpsilonSuppressed: d.ctx.floatEpsilonSuppressed,
          arrayReorders: d.ctx.arrayReorders,
          crossChannel: cmp.crossChannel,
          artifactFlagged: d.changes.filter(c => (c.noiseFlags || []).length > 0).length,
        };
        comparisons.push(cmp);
        ctx.comparisons++;
        if (cmp.crossChannel) ctx.crossChannelComparisons++;
        incr(ctx.byChannelPair, cmp.channelPair, 0); // ensure key exists
      }
      lastPresent = s;
      pendingAbsent = [];
    } else if (s.presence === 'absent') {
      pendingAbsent.push(s.sha);
      if (lastPresent) {
        const rec = baseChange(entry, s, lastPresent, ctx, 'file-presence');
        rec.changeType = 'file-absent';
        rec.oldValue = { present: true, sha: lastPresent.sha, sha256: lastPresent.sha256, bytes: lastPresent.bytes, version: lastPresent.version, channel: lastPresent.channel };
        rec.newValue = { present: false, sha: s.sha, version: s.version, channel: s.channel, httpStatus: 404 };
        rec.noiseFlags = ['file-absent-at-this-build'];
        if (lastPresent.channel !== s.channel) rec.noiseFlags.push('cross-channel-comparison');
        changes.push(rec);
        ctx.presenceChanges++;
        incr(ctx.byChangeType, 'file-absent');
      }
    } else if (s.presence === 'empty') {
      // Zero-byte blob: an explicit build state. Keep the last content snapshot as the diff
      // anchor (like an absence), so the next populated commit is diffed against real content.
      pendingAbsent.push(s.sha);
      if (lastPresent) {
        const rec = baseChange(entry, s, lastPresent, ctx, 'file-presence');
        rec.changeType = 'file-emptied';
        rec.oldValue = { present: true, sha: lastPresent.sha, sha256: lastPresent.sha256, bytes: lastPresent.bytes, version: lastPresent.version, channel: lastPresent.channel };
        rec.newValue = { present: true, empty: true, sha: s.sha, version: s.version, channel: s.channel, httpStatus: 200, bytes: 0 };
        rec.noiseFlags = ['zero-byte-file-at-this-build'];
        if (lastPresent.channel !== s.channel) rec.noiseFlags.push('cross-channel-comparison');
        changes.push(rec);
        ctx.presenceChanges++;
        incr(ctx.byChangeType, 'file-emptied');
      }
    } else {
      unresolved.push({ sha: s.sha, kind: 'snapshot-unavailable', role: s.role, reason: s.reason });
    }
  }

  // Strip internal value payloads from snapshot records before serialising metadata.
  const snapshotMeta = snapshots.map(s => ({
    sha: s.sha, role: s.role, presence: s.presence, httpStatus: s.httpStatus ?? null,
    date: s.date, version: s.version, versionBasis: s.versionBasis, channel: s.channel,
    channelCycle: s.channelCycle, officialMajorDate: s.officialMajorDate,
    channelRule: s.channelRule, channelConfidence: s.channelConfidence, channelCaveat: s.channelCaveat ?? null,
    parents: s.parents, message: s.message, preWindow: s.preWindow,
    bytes: s.bytes ?? null, sha256: s.sha256 ?? null, format: s.format ?? null,
    topLevelKeys: s.topLevelKeys ?? null, normalization: s.normalization ?? null,
    reason: s.reason ?? null,
    sourceUrl: s.httpStatus === 200 ? `${RAW}/${REPO}/${s.sha}/${entry.path}` : null,
    commitUrl: s.htmlUrl,
    cacheFile: `cache/${s.cacheFile}`,
  }));

  const present = snapshotMeta.filter(s => s.presence === 'present').length;
  const doc = {
    schemaVersion: SCHEMA,
    generatedAt: nowIso(),
    pathHash: hash,
    path: entry.path,
    basename: entry.path.split('/').pop(),
    repo: REPO,
    branch: 'master',
    windowSince: SINCE,
    vehicles: entry.vehicles,
    vehicleMapping: {
      basis: 'data/history/shared/weapons-paths.json',
      policy: 'current-reference',
      note: 'Vehicle IDs are the archive current mapping of this file path; they are NOT proven historical ownership. A file can be shared, renamed, or repurposed across versions (see REPORT.md caveats).',
    },
    channelRules: {
      evenMinor: 'dev',
      oddMinor: 'live when commit date >= official release date of that major, otherwise dev',
      source: 'data/history/version-index-full.json',
      crossChannelPolicy: 'Comparisons across a channel boundary are labelled cross-channel-comparison and are not evidence of a continuous live-server change.',
    },
    importanceModel: {
      source: 'field-name + value-type heuristic (lib.classifyWeaponField); raw changes are never filtered out',
      high: ['fire-rate', 'burst-salvo', 'dispersion', 'missile', 'ballistics-ammo', 'sensor'],
      medium: ['other-numeric'],
      low: ['reference', 'text', 'structure', 'presence'],
      none: ['cosmetic'],
      note: 'importanceCategory is a triage label, not proof of gameplay effect; cosmetic changes carry the cosmetic-field noise flag.',
    },
    coverage: {
      commitCount: commitDoc.commitCount,
      snapshots: snapshotMeta.length,
      present,
      empty: snapshotMeta.filter(s => s.presence === 'empty').length,
      absent: snapshotMeta.filter(s => s.presence === 'absent').length,
      unavailable: snapshotMeta.filter(s => s.presence === 'unavailable').length,
      comparisons: comparisons.length,
      presenceTransitions: ctx.presenceChanges,
      firstCommitDate: commitDoc.commits.length ? commitDoc.commits[0].date : null,
      lastCommitDate: commitDoc.commits.length ? commitDoc.commits[commitDoc.commits.length - 1].date : null,
    },
    stats: {
      changes: changes.length,
      contentChanges: ctx.contentChanges,
      formatArtifactChanges: ctx.formatArtifactChanges,
      withinChannelChanges: ctx.withinChannelChanges,
      crossChannelChanges: ctx.crossChannelChanges,
      importantChanges: ctx.importantChanges,
      importantContentChanges: ctx.importantContentChanges,
      cosmeticChanges: ctx.cosmeticChanges,
      gameplayRelevantChanges: ctx.gameplayRelevantChanges,
      floatEpsilonSuppressed: ctx.floatEpsilonSuppressed,
      arrayReorders: ctx.arrayReorders,
      crossChannelComparisons: ctx.crossChannelComparisons,
      comparisons: ctx.comparisons,
      byChangeType: sortObject(ctx.byChangeType),
      bySection: sortObject(ctx.bySection),
      byChannelPair: sortObject(ctx.byChannelPair),
      bySeries: sortObject(ctx.bySeries),
      byNoiseFlag: sortObject(ctx.byNoiseFlag),
      byMajor: sortObject(ctx.byMajor),
      byImportance: sortObject(ctx.byImportance),
      byImportanceCategory: sortObject(ctx.byImportanceCategory),
      byImportanceDomain: sortObject(ctx.byImportanceDomain),
    },
    unresolved,
    snapshots: snapshotMeta,
    comparisons,
    changes,
  };
  writeJson(path.join(DIRS.changes, `${hash}.json`), doc);
  return {
    hash, path: entry.path, changes: changes.length, comparisons: comparisons.length,
    present, absent: snapshotMeta.filter(s => s.presence === 'absent').length,
    unresolved: unresolved.length, crossChannel: ctx.crossChannelComparisons,
    importantChanges: ctx.importantChanges, cosmeticChanges: ctx.cosmeticChanges,
  };
}

function contextFields(entry, cmp) {
  return {
    path: entry.path,
    commitSha: cmp.toSha,
    commitParents: cmp.toParents,
    version: cmp.toVersion,
    channel: cmp.toChannel,
    date: cmp.toDate,
    fromSha: cmp.fromSha,
    fromVersion: cmp.fromVersion,
    fromChannel: cmp.fromChannel,
    fromDate: cmp.fromDate,
    channelPair: cmp.channelPair,
    channelConfidence: cmp.toChannelConfidence,
    fromChannelConfidence: cmp.fromChannelConfidence,
    crossChannel: cmp.crossChannel,
    sourceUrl: cmp.sourceUrls.commit,
    rawUrl: cmp.sourceUrls.rawTo,
    rawFromUrl: cmp.sourceUrls.rawFrom,
  };
}

function baseChange(entry, to, from, ctx, kind) {
  const rec = {
    seq: ++ctx.seq,
    path: entry.path,
    field: '',
    changeType: kind,
    oldType: 'absent',
    newType: 'absent',
    oldValue: null,
    newValue: null,
    noiseFlags: [],
    importanceCategory: 'presence',
    importanceDomain: 'structure',
    importance: 'low',
    importanceReason: 'file-presence-transition',
    cosmetic: false,
    commitSha: to.sha,
    commitParents: to.parents,
    version: to.version,
    channel: to.channel,
    date: to.date,
    fromSha: from ? from.sha : null,
    fromVersion: from ? from.version : null,
    fromChannel: from ? from.channel : null,
    fromDate: from ? from.date : null,
    channelPair: `${from ? from.channel : 'none'}->${to.channel}`,
    crossChannel: from ? from.channel !== to.channel : false,
    series: from ? (from.channel !== to.channel ? 'cross-channel' : 'within-channel') : 'first-observation',
    sourceUrl: to.htmlUrl,
    rawUrl: to.httpStatus === 200 ? `${RAW}/${REPO}/${to.sha}/${entry.path}` : null,
    rawFromUrl: from && from.httpStatus === 200 ? `${RAW}/${REPO}/${from.sha}/${entry.path}` : null,
  };
  incr(ctx.byImportance, rec.importance);
  incr(ctx.byImportanceCategory, rec.importanceCategory);
  incr(ctx.byImportanceDomain, rec.importanceDomain);
  ctx.gameplayRelevantChanges++;
  return rec;
}

const t0 = Date.now();
const results = await pool(targets, 4, async (entry) => {
  try { return await processPath(entry); } catch (e) {
    return { path: entry.path, pathHash: pathHash(entry.path), error: String(e?.message || e), stack: String(e?.stack).slice(0, 800) };
  }
});
const failures = results.filter(r => r.error);
const state = {
  stage: 'changes',
  generatedAt: nowIso(),
  elapsedMs: Date.now() - t0,
  paths: results.length,
  failed: failures.length,
  failures,
  totals: {
    changes: results.reduce((a, r) => a + (r.changes || 0), 0),
    comparisons: results.reduce((a, r) => a + (r.comparisons || 0), 0),
    presentSnapshots: results.reduce((a, r) => a + (r.present || 0), 0),
    absentSnapshots: results.reduce((a, r) => a + (r.absent || 0), 0),
    crossChannelComparisons: results.reduce((a, r) => a + (r.crossChannel || 0), 0),
    unresolved: results.reduce((a, r) => a + (r.unresolved || 0), 0),
  },
  perPath: results,
};
writeJson(path.join(DIRS.state, 'stage3-changes.json'), state);
console.log(JSON.stringify(state.totals, null, 2));
if (failures.length) console.log('FAILURES', JSON.stringify(failures, null, 2));
