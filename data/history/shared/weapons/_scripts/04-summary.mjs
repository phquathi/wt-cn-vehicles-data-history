// Stage 4: aggregate per-path weapon change files into summary.json + REPORT.md.
// Exact counts only; no re-analysis, no fabricated values.
import fs from 'node:fs';
import path from 'node:path';
import {
  DIRS, ROOT, REPO, SINCE, SCHEMA, BASE, listManifest, pathHash, writeJson, readJson, nowIso,
  sortObject, incr, leafKey, loadVersionIndex,
} from './lib.mjs';

const manifest = listManifest();
const generatedAt = nowIso();
const vIdx = loadVersionIndex();

function dirBytes(dir, ext) {
  if (!fs.existsSync(dir)) return 0;
  let n = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) n += dirBytes(p, ext);
    else if (!ext || e.name.endsWith(ext)) n += fs.statSync(p).size;
  }
  return n;
}

const totals = {
  paths: 0, pathsWithChanges: 0, pathsZeroChanges: 0,
  commitRows: 0, distinctCommits: 0,
  blobsRequested: 0, blobsFetched200: 0, blobsMissing404: 0, blobFetchFailures: 0,
  presentSnapshots: 0, emptySnapshots: 0, absentSnapshots: 0, unavailableSnapshots: 0,
  legacyArraySnapshots: 0, normalizedSnapshots: 0, mergeOperations: 0,
  comparisons: 0, comparisonsWithChanges: 0, comparisonsEmpty: 0,
  crossChannelComparisons: 0, withinChannelComparisons: 0,
  presenceTransitions: 0,
  changes: 0, contentChanges: 0, formatArtifactChanges: 0,
  importantChanges: 0, importantContentChanges: 0, cosmeticChanges: 0, gameplayRelevantChanges: 0,
  withinChannelChanges: 0, crossChannelChanges: 0, presenceChanges: 0,
  floatEpsilonSuppressed: 0, arrayReorders: 0,
  unresolvedEntries: 0,
};
const categories = {
  byChangeType: {}, bySection: {}, byChannelPair: {}, bySeries: {}, byNoiseFlag: {},
  byMajorVersion: {}, byTargetChannel: {}, byVersionBasis: {}, byBlobStatus: {},
  byImportance: {}, byImportanceCategory: {}, byImportanceDomain: {},
  byImportantLeaf: {}, byImportantChannelPair: {}, byCosmeticLeaf: {},
};
const perPath = [];
const missingBlobs = [];
const lowConfidenceSnapshots = [];
const unresolvedVersions = [];
const preWindowBaselines = [];
const importantByPath = [];
const notableImportant = [];
const commitsAll = new Set();
const commitDates = [];
const vehicleMap = new Map();
const channelCrossCheck = { compared: 0, agree: 0, mismatch: 0, examples: [] };
const baselineStats = { total: 0, present: 0, empty: 0, absent: 0, unavailable: 0 };

const IMPORTANT_TYPES = new Set(['high', 'medium']);

for (const entry of manifest) {
  const hash = pathHash(entry.path);
  const changeFile = path.join(DIRS.changes, `${hash}.json`);
  if (!fs.existsSync(changeFile)) {
    missingBlobs.push({ path: entry.path, pathHash: hash, kind: 'changes-file-missing' });
    continue;
  }
  const doc = readJson(changeFile);
  const idxFile = path.join(DIRS.cache, hash, '_index.json');
  const cacheIdx = fs.existsSync(idxFile) ? readJson(idxFile) : { order: [], counts: {} };
  const commitDoc = readJson(path.join(DIRS.commits, `${hash}.json`));

  totals.paths++;
  totals.commitRows += commitDoc.commits.length;
  for (const c of commitDoc.commits) { commitsAll.add(c.sha); commitDates.push(c.date); }
  totals.blobsRequested += cacheIdx.order.filter(o => o.sha).length;
  totals.blobsFetched200 += cacheIdx.order.filter(o => o.httpStatus === 200).length;
  totals.blobsMissing404 += cacheIdx.order.filter(o => o.httpStatus === 404).length;
  totals.blobFetchFailures += cacheIdx.order.filter(o => o.failed).length;

  const s = doc.stats;
  const cov = doc.coverage;
  totals.changes += s.changes;
  totals.contentChanges += s.contentChanges;
  totals.formatArtifactChanges += s.formatArtifactChanges;
  totals.importantChanges += s.importantChanges || 0;
  totals.importantContentChanges += s.importantContentChanges || 0;
  totals.cosmeticChanges += s.cosmeticChanges || 0;
  totals.gameplayRelevantChanges += s.gameplayRelevantChanges || 0;
  totals.floatEpsilonSuppressed += s.floatEpsilonSuppressed;
  totals.arrayReorders += s.arrayReorders;
  totals.comparisons += cov.comparisons;
  totals.crossChannelComparisons += s.crossChannelComparisons;
  totals.withinChannelComparisons += cov.comparisons - s.crossChannelComparisons;
  totals.presentSnapshots += cov.present;
  totals.emptySnapshots += cov.empty || 0;
  totals.absentSnapshots += cov.absent;
  totals.unavailableSnapshots += cov.unavailable;
  totals.presenceTransitions += cov.presenceTransitions;
  totals.unresolvedEntries += (doc.unresolved || []).length;
  if (s.changes > 0) totals.pathsWithChanges++; else totals.pathsZeroChanges++;

  let withChanges = 0;
  for (const cmp of doc.comparisons) if (cmp.counts.changes > 0) withChanges++;
  totals.comparisonsWithChanges += withChanges;
  totals.comparisonsEmpty += doc.comparisons.length - withChanges;

  const localSections = {};
  const localImportant = {};
  const notableLocal = [];
  for (const c of doc.changes) {
    if (c.changeType === 'file-created' || c.changeType === 'file-absent'
      || c.changeType === 'file-emptied' || c.changeType === 'file-populated') totals.presenceChanges++;
    if (c.series === 'cross-channel') totals.crossChannelChanges++;
    else if (c.series === 'within-channel') totals.withinChannelChanges++;
    incr(categories.byChangeType, c.changeType);
    incr(categories.bySection, c.field ? c.field.split(/[.[]/)[0] : '(file-level)');
    incr(categories.byChannelPair, c.channelPair || 'unknown');
    incr(categories.bySeries, c.series || 'unknown');
    incr(categories.byTargetChannel, c.channel || 'unknown');
    for (const f of c.noiseFlags || []) incr(categories.byNoiseFlag, f);
    const major = c.version ? c.version.split('.').slice(0, 2).join('.') : 'unknown';
    incr(categories.byMajorVersion, major);
    incr(localSections, c.field ? c.field.split(/[.[]/)[0] : '(file-level)');

    incr(categories.byImportance, c.importance || 'unknown');
    incr(categories.byImportanceCategory, c.importanceCategory || 'unknown');
    incr(categories.byImportanceDomain, c.importanceDomain || 'unknown');
    if (c.importanceCategory === 'cosmetic') incr(categories.byCosmeticLeaf, leafKey(c.field) || '(file-level)');
    if (IMPORTANT_TYPES.has(c.importance)) {
      incr(categories.byImportantLeaf, leafKey(c.field) || '(file-level)');
      incr(categories.byImportantChannelPair, c.channelPair || 'unknown');
      incr(localImportant, c.importanceCategory || 'unknown');
      if (c.importance === 'high' && (c.changeType === 'modified' || c.changeType === 'added' || c.changeType === 'removed')) {
        notableLocal.push({
          pathHash: hash, path: entry.path, basename: doc.basename, vehicles: entry.vehicles,
          field: c.field, changeType: c.changeType, oldValue: c.oldValue, newValue: c.newValue,
          importanceCategory: c.importanceCategory, version: c.version, channel: c.channel,
          date: c.date, commitSha: c.commitSha, sourceUrl: c.sourceUrl, rawUrl: c.rawUrl,
          crossChannel: c.crossChannel, noiseFlags: c.noiseFlags,
        });
      }
    }
  }

  for (const sn of doc.snapshots) {
    incr(categories.byVersionBasis, sn.versionBasis || 'unknown');
    incr(categories.byBlobStatus, sn.presence);
    if (sn.presence === 'present' && sn.normalization) {
      if (sn.normalization.rootWasArray) totals.legacyArraySnapshots++;
      if (sn.normalization.mergesApplied > 0) {
        totals.normalizedSnapshots++;
        totals.mergeOperations += sn.normalization.mergesApplied;
      }
    }
    const idxEntry = sn.version ? vIdx.byVersion.get(sn.version) : null;
    if (idxEntry) {
      channelCrossCheck.compared++;
      if (idxEntry.channel === sn.channel) channelCrossCheck.agree++;
      else {
        channelCrossCheck.mismatch++;
        if (channelCrossCheck.examples.length < 20) {
          channelCrossCheck.examples.push({
            path: entry.path, basename: doc.basename, sha: sn.sha, version: sn.version, date: sn.date,
            derivedChannel: sn.channel, indexChannel: idxEntry.channel, indexEvidence: idxEntry.channelEvidence, rule: sn.channelRule,
          });
        }
      }
    }
    const minor = sn.version ? Number(sn.version.split('.')[1]) : null;
    if (minor !== null && minor % 2 === 1 && !sn.officialMajorDate) {
      lowConfidenceSnapshots.push({
        path: entry.path, basename: doc.basename, sha: sn.sha, version: sn.version,
        channel: sn.channel, date: sn.date, presence: sn.presence,
        reason: 'odd minor with no official release date in version-index-full.json (major outside index range)',
      });
    }
    if (sn.versionBasis === 'message-parse-not-in-index') {
      unresolvedVersions.push({ path: entry.path, basename: doc.basename, sha: sn.sha, version: sn.version, date: sn.date, basis: sn.versionBasis });
    }
    if (sn.preWindow) {
      baselineStats.total++;
      baselineStats[sn.presence] = (baselineStats[sn.presence] || 0) + 1;
      preWindowBaselines.push({ path: entry.path, sha: sn.sha, date: sn.date, version: sn.version, presence: sn.presence });
    }
  }

  const miss = cacheIdx.order.filter(o => o.httpStatus === 404);
  if (miss.length) {
    missingBlobs.push({
      path: entry.path, pathHash: hash, count: miss.length,
      shas: miss.map(m => m.sha), roles: miss.map(m => m.role),
      versions: miss.map(m => (doc.snapshots.find(sn => sn.sha === m.sha) || {}).version || null),
    });
  }

  for (const v of entry.vehicles) {
    if (!vehicleMap.has(v)) vehicleMap.set(v, { id: v, paths: 0, changes: 0, importantChanges: 0 });
    const rec = vehicleMap.get(v);
    rec.paths++;
    rec.changes += s.changes;
    rec.importantChanges += s.importantChanges || 0;
  }

  if (notableLocal.length) {
    notableLocal.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    for (const n of notableLocal.slice(0, 3)) notableImportant.push(n);
  }

  perPath.push({
    pathHash: hash,
    path: entry.path,
    basename: doc.basename,
    vehicles: entry.vehicles,
    vehicleCount: entry.vehicles.length,
    commits: commitDoc.commits.length,
    blobs: cacheIdx.order.filter(o => o.sha).length,
    blobs200: cacheIdx.order.filter(o => o.httpStatus === 200).length,
    blobs404: miss.length,
    presentSnapshots: cov.present,
    emptySnapshots: cov.empty || 0,
    absentSnapshots: cov.absent,
    unavailableSnapshots: cov.unavailable,
    snapshots: cov.snapshots,
    comparisons: cov.comparisons,
    changes: s.changes,
    contentChanges: s.contentChanges,
    importantChanges: s.importantChanges || 0,
    importantContentChanges: s.importantContentChanges || 0,
    cosmeticChanges: s.cosmeticChanges || 0,
    withinChannelChanges: s.withinChannelChanges,
    crossChannelChanges: s.crossChannelChanges,
    crossChannelComparisons: s.crossChannelComparisons,
    presenceTransitions: cov.presenceTransitions,
    firstCommitDate: cov.firstCommitDate,
    lastCommitDate: cov.lastCommitDate,
    channels: sortObject(doc.snapshots.reduce((a, x) => { incr(a, x.channel); return a; }, {})),
    topSections: Object.entries(sortObject(localSections)).slice(0, 5),
    importanceCategories: sortObject(localImportant),
    changesFile: `changes/${hash}.json`,
  });
  importantByPath.push({ pathHash: hash, path: entry.path, basename: doc.basename, vehicles: entry.vehicles, importantChanges: s.importantChanges || 0 });
}

let sameVersionPairs = 0;
let formatConversionComparisons = 0;
for (const entry of manifest) {
  const f = path.join(DIRS.changes, `${pathHash(entry.path)}.json`);
  if (!fs.existsSync(f)) continue;
  const doc = readJson(f);
  for (const c of doc.comparisons) {
    if (c.sameVersionPair) sameVersionPairs++;
    if (c.formatConversion) formatConversionComparisons++;
  }
}

perPath.sort((a, b) => b.changes - a.changes);
importantByPath.sort((a, b) => b.importantChanges - a.importantChanges);
notableImportant.sort((a, b) => String(b.date).localeCompare(String(a.date)));
commitDates.sort();

const vehicles = [...vehicleMap.values()].sort((a, b) => b.paths - a.paths || a.id.localeCompare(b.id));

const disk = {
  commitsBytes: dirBytes(DIRS.commits, '.json'),
  cacheBytesGzip: dirBytes(DIRS.cache, '.gz'),
  changesBytes: dirBytes(DIRS.changes, '.json'),
  totalBytes: dirBytes(BASE),
  cacheBlobFiles: fs.existsSync(DIRS.cache)
    ? fs.readdirSync(DIRS.cache).reduce((n, h) => n + fs.readdirSync(path.join(DIRS.cache, h)).filter(x => x.endsWith('.json.gz')).length, 0)
    : 0,
};

const summary = {
  schemaVersion: SCHEMA,
  generatedAt,
  title: 'Shared weapon-file dependency history — Chinese-vehicle archive',
  repo: REPO,
  branch: 'master',
  window: {
    since: SINCE,
    firstPathTouchingCommit: commitDates[0] || null,
    lastPathTouchingCommit: commitDates[commitDates.length - 1] || null,
  },
  inputs: {
    manifest: 'data/history/shared/weapons-paths.json',
    manifestPaths: manifest.length,
    versionIndex: 'data/history/version-index-full.json',
    vehicleMappingPolicy: 'current-reference — vehicle IDs map a path to the archive current vehicle, not proven historical ownership',
  },
  counts: {
    ...totals,
    distinctCommits: commitsAll.size,
    blobsOkPct: totals.blobsRequested ? Number((100 * totals.blobsFetched200 / totals.blobsRequested).toFixed(2)) : 0,
    sameVersionPairComparisons: sameVersionPairs,
    formatConversionComparisons,
    lowConfidenceChannelSnapshots: lowConfidenceSnapshots.length,
    unresolvedVersionSnapshots: unresolvedVersions.length,
    pathsWithMissingBlobs: missingBlobs.filter(m => m.count).length,
    baselineBlobPresentPaths: baselineStats.present,
    importantSharePct: totals.changes ? Number((100 * totals.importantChanges / totals.changes).toFixed(2)) : 0,
    cosmeticSharePct: totals.changes ? Number((100 * totals.cosmeticChanges / totals.changes).toFixed(2)) : 0,
    reconciliation: {
      changes: totals.contentChanges + totals.formatArtifactChanges + totals.presenceChanges,
      note: 'field-level changes = content + format-artifact-flagged + presence records; presence records carry a series label too',
    },
  },
  channelCrossCheck: {
    note: 'Derived channel (parity + official major date) compared against the per-version channel recorded in data/history/version-index-full.json. Compared only where the version appears in the index.',
    ...channelCrossCheck,
  },
  changeSemantics: {
    objectPaths: 'Dotted field paths address object keys at every level (for example 125mm_china_DTW_APDS_FS.bullet.armorpower.ArmorPower0m).',
    arrayPaths: 'Array elements use absolute indices [i]. Arrays are aligned with an LCS anchor pass and equal-length gaps are paired element-wise, so a replaced element reports as one modified record. An added/removed record at [i] means the destination/source element at index i was unpaired, not that index i was absent from the other snapshot: with insertions or deletions a shifted element can occupy the same index. modified records always carry the exact old and new values at that path.',
    reconstruction: 'To reconstruct a build state, read the gzip-cached blob (cache/<pathHash>/<sha>.json.gz → rawText); do not replay index-based added/removed deltas onto a previous snapshot.',
    importance: 'importance/importanceCategory are field-name triage labels, not proof of a gameplay effect; every raw change is retained.',
  },
  importanceModel: {
    purpose: 'Triage changes for the site: high/medium are kept as gameplay-relevant; cosmetic (visual/sound/text/model) changes are retained in the data but flagged so a summary can omit them.',
    high: ['fire-rate (shotFreq/reload)', 'burst-salvo (bullets/burst/salvo/ammo counts)', 'dispersion/stability', 'missile (range/speed/mach/overload/guidance/seeker/warhead/booster/launch)', 'ballistics-ammo (caliber/mass/speed/penetration/damage/explosive)', 'sensor (radar/IRST/RWR/thermal/laser)'],
    medium: ['other-numeric (unclassified numeric field — retained for review)'],
    low: ['reference (path/id/dm/template)', 'text (name/desc/label)', 'structure (container summary)', 'presence (file created/absent)'],
    none: ['cosmetic (sfx/sound/fx/visual/anim/model/texture/color/hide/show)'],
    caveat: 'Classification is by field name and value type, not a semantic proof that a given field affects gameplay. Every raw change is retained; importance is a filterable label.',
  },
  categories: {
    byChangeType: sortObject(categories.byChangeType),
    bySection: sortObject(categories.bySection),
    byChannelPair: sortObject(categories.byChannelPair),
    bySeries: sortObject(categories.bySeries),
    byNoiseFlag: sortObject(categories.byNoiseFlag),
    byMajorVersion: sortObject(categories.byMajorVersion),
    byTargetChannel: sortObject(categories.byTargetChannel),
    byVersionBasis: sortObject(categories.byVersionBasis),
    bySnapshotStatus: sortObject(categories.byBlobStatus),
    byImportance: sortObject(categories.byImportance),
    byImportanceCategory: sortObject(categories.byImportanceCategory),
    byImportanceDomain: sortObject(categories.byImportanceDomain),
    byImportantLeaf: Object.fromEntries(Object.entries(sortObject(categories.byImportantLeaf)).slice(0, 40)),
    byImportantChannelPair: sortObject(categories.byImportantChannelPair),
    byCosmeticLeaf: Object.fromEntries(Object.entries(sortObject(categories.byCosmeticLeaf)).slice(0, 30)),
  },
  vehicleCoverage: {
    distinctVehicles: vehicles.length,
    manifestVehicleReferences: manifest.reduce((a, e) => a + e.vehicles.length, 0),
    policy: 'current-reference: each vehicle ID is the archive current mapping for the path; shared files attribute the same path changes to every referencing vehicle, so per-vehicle sums are not deduplicated history.',
    vehicles,
  },
  paths: perPath,
  topPathsByChanges: perPath.slice(0, 15).map(p => ({ pathHash: p.pathHash, path: p.path, basename: p.basename, changes: p.changes, importantChanges: p.importantChanges, commits: p.commits })),
  topPathsByImportantChanges: importantByPath.slice(0, 15),
  notableImportantChanges: notableImportant.slice(0, 200),
  missingBlobs: {
    total: totals.blobsMissing404,
    note: 'HTTP 404 at raw.githubusercontent.com for the exact path at that commit: the path does not exist in that build (dev-only file absent from a live build, or vice versa). Explicit absence, not a fetch failure.',
    byPath: missingBlobs.filter(m => m.count).sort((a, b) => b.count - a.count),
  },
  failures: {
    commitFetch: [],
    blobFetch: [],
    jsonParse: [],
    changesStage: [],
    note: 'Populated from stage state files; empty means every attempted request returned a usable response.',
  },
  unresolved: {
    lowConfidenceChannelSnapshots: lowConfidenceSnapshots,
    versionsNotInIndex: unresolvedVersions,
    baselineStats,
    preWindowBaselines,
    baselineNote: 'Every path has one pre-window baseline snapshot (the parent of its oldest in-window commit). Only baselines with a present blob can start a content comparison; that first comparison is flagged baseline-before-window and is outside the 2022-01-01+ window.',
  },
  artifacts: {
    summary: 'data/history/shared/weapons/summary.json',
    report: 'data/history/shared/weapons/REPORT.md',
    changesDir: 'data/history/shared/weapons/changes/<pathHash>.json',
    importantChangesJsonl: 'data/history/shared/weapons/important-changes.jsonl',
    commitsDir: 'data/history/shared/weapons/commits/<pathHash>.json',
    cacheDir: 'data/history/shared/weapons/cache/<pathHash>/<sha>.json.gz',
    scripts: 'data/history/shared/weapons/_scripts/',
    state: 'data/history/shared/weapons/_state/',
    bytes: disk,
  },
};

for (const [stage, key] of [['stage1-commits.json', 'commitFetch'], ['stage2-blobs.json', 'blobFetch']]) {
  const p = path.join(DIRS.state, stage);
  if (!fs.existsSync(p)) continue;
  const st = readJson(p);
  summary.failures[key] = st.failures || [];
}
const stage3File = path.join(DIRS.state, 'stage3-changes.json');
if (fs.existsSync(stage3File)) summary.failures.changesStage = (readJson(stage3File).failures) || [];

writeJson(path.join(BASE, 'summary.json'), summary);

// ------------------------------------------------------------------ REPORT.md

const c = summary.counts;
const topPaths = perPath.slice(0, 12);
const topImportant = importantByPath.slice(0, 12);
const md = [];
md.push('# Shared weapon-file dependency history');
md.push('');
md.push(`Generated ${generatedAt} · repo \`${REPO}\` (${summary.branch}) · window since ${SINCE} · ${c.paths}/${manifest.length} manifest paths covered · ${summary.vehicleCoverage.distinctVehicles} vehicles.`);
md.push('');
md.push('Scope: the 186 weapon, gun, ammunition, missile, sensor and weapon-preset `.blkx` files that the archive currently maps to Chinese vehicles, plus their full commit history and field-level value changes. This is a shared weapon dependency layer, not a per-vehicle dossier. It reads only public upstream data; nothing here asserts historical vehicle ownership of a file.');
md.push('');
md.push('## 1. Exact counts');
md.push('');
md.push('| Metric | Value |');
md.push('| --- | --- |');
md.push(`| Manifest paths | ${manifest.length} |`);
md.push(`| Vehicles referenced (current-reference mapping) | ${summary.vehicleCoverage.distinctVehicles} |`);
md.push(`| Vehicle-path references | ${summary.vehicleCoverage.manifestVehicleReferences} |`);
md.push(`| Paths with a change file | ${c.paths} |`);
md.push(`| Paths with at least one change | ${c.pathsWithChanges} (${c.pathsZeroChanges} with none) |`);
md.push(`| Commit rows fetched (path × commit) | ${c.commitRows} |`);
md.push(`| Distinct commits | ${c.distinctCommits} |`);
md.push(`| Blob requests (commits + pre-window baselines) | ${c.blobsRequested} |`);
md.push(`| Blobs retrieved (HTTP 200) | ${c.blobsFetched200} (${c.blobsOkPct}%) |`);
md.push(`| Blobs explicitly missing (HTTP 404) | ${c.blobsMissing404} |`);
md.push(`| Blob fetch failures | ${c.blobFetchFailures} |`);
md.push(`| Snapshots parsed | ${c.presentSnapshots} present + ${c.emptySnapshots} zero-byte + ${c.absentSnapshots} absent + ${c.unavailableSnapshots} unavailable |`);
md.push(`| Snapshot records (pre-window baselines + commits) | ${c.presentSnapshots + c.emptySnapshots + c.absentSnapshots + c.unavailableSnapshots} |`);
md.push(`| Snapshots needing legacy normalization | ${c.normalizedSnapshots} (${c.legacyArraySnapshots} root arrays, ${c.mergeOperations} merge operations) |`);
md.push(`| Snapshot comparisons (diffed pairs) | ${c.comparisons} |`);
md.push(`| Comparisons producing changes | ${c.comparisonsWithChanges} (${c.comparisonsEmpty} empty) |`);
md.push(`| Within-channel comparisons | ${c.withinChannelComparisons} |`);
md.push(`| Cross-channel comparisons | ${c.crossChannelComparisons} |`);
md.push(`| **Field-level changes (all)** | **${c.changes}** |`);
md.push(`| — important (high + medium) | ${c.importantChanges} (${c.importantSharePct}% of all) |`);
md.push(`| — important and not a format artifact | ${c.importantContentChanges} |`);
md.push(`| — gameplay-relevant (not cosmetic) | ${c.gameplayRelevantChanges} |`);
md.push(`| — cosmetic (visual/sound/text/model) | ${c.cosmeticChanges} (${c.cosmeticSharePct}%) |`);
md.push(`| — content changes | ${c.contentChanges} |`);
md.push(`| — format-conversion artifacts flagged | ${c.formatArtifactChanges} |`);
md.push(`| — presence records (file-created / file-absent / file-emptied / file-populated) | ${c.presenceChanges} |`);
md.push(`| — within-channel changes | ${c.withinChannelChanges} |`);
md.push(`| — cross-channel changes | ${c.crossChannelChanges} |`);
md.push(`| Float changes suppressed by 1e-9 tolerance | ${c.floatEpsilonSuppressed} |`);
md.push(`| Array reorder-only changes | ${c.arrayReorders} |`);
md.push(`| Same-tag re-commit comparisons | ${c.sameVersionPairComparisons} |`);
md.push(`| Format-conversion-commit comparisons | ${c.formatConversionComparisons} |`);
md.push(`| Failed paths (stage 3) | ${summary.failures.changesStage.length} |`);
md.push('');
md.push('## 2. What was fetched');
md.push('');
md.push(`* Complete commit history per path from the GitHub REST API (\`/repos/${REPO}/commits?path=…&since=${SINCE}&per_page=100\`), paginated until a short page, authenticated with the local \`gh\` token. Stored oldest-first: \`commits/<pathHash>.json\`.`);
md.push(`* The actual blob at every path-changing commit from \`raw.githubusercontent.com/${REPO}/<sha>/<path>\`, plus one pre-window baseline (the parent of the oldest in-window commit). Gzip envelope cache: \`cache/<pathHash>/<sha>.json.gz\` with \`httpStatus\`, \`sha256\`, \`byteLength\`, \`sourceUrl\`, \`rawText\`.`);
md.push('* 404s are written as their own envelopes (`httpStatus: 404`, `missing: true`, `reason`) — an explicit record that the path does not exist in that build, never a silent skip.');
md.push(`* Zero-byte blobs (${c.emptySnapshots} snapshots) are recorded as a distinct \`empty\` presence state (verified HTTP 200 with Content-Length 0 upstream), not as a fetch failure. ${summary.categories.byChangeType['file-populated'] || 0} are immediately followed by the first populated snapshot (\`file-populated\`); none follows content (\`file-emptied\` = ${summary.categories.byChangeType['file-emptied'] || 0}). A zero-byte snapshot is never diffed as a full-tree removal.`);
md.push('* Concurrency 6 with exponential backoff on 429/5xx (`Retry-After` / `x-ratelimit-reset`); each fetched blob is cached immediately, so a rerun resumes from disk and never re-fetches a cached SHA.');
md.push('');
md.push(`Cache footprint: ${(disk.cacheBytesGzip / 1048576).toFixed(2)} MiB gzipped across ${disk.cacheBlobFiles} blob files; commits ${(disk.commitsBytes / 1024).toFixed(0)} KiB; change files ${(disk.changesBytes / 1048576).toFixed(2)} MiB.`);
md.push('');
md.push('## 3. Importance triage');
md.push('');
md.push('Every change carries `importance` (`high`/`medium`/`low`/`none`), `importanceCategory`, `importanceDomain` and `importanceReason`, derived from the leaf field name and value type. High covers the requested gameplay families: shotFreq/reload, bullets/burst/salvo/ammo counts, dispersion, missile range/speed/mach/overload/guidance/seeker/warhead/booster/launch limits, gun/ammo caliber/mass/speed/penetration/damage/explosive, and sensors/radar/IRST/RWR. Unclassified numeric fields are `medium` (kept for review); references, text, containers and presence records are `low`; sfx/sound/fx/anim/model/texture/color keys are `none` and flagged `cosmetic-field`. The classification is a field-name heuristic, not proof of gameplay effect; all raw changes are retained.');
md.push('');
md.push('| Importance | Changes |');
md.push('| --- | --- |');
for (const [k, v] of Object.entries(summary.categories.byImportance)) md.push(`| \`${k}\` | ${v} |`);
md.push('');
md.push('| Category | Changes |');
md.push('| --- | --- |');
for (const [k, v] of Object.entries(summary.categories.byImportanceCategory)) md.push(`| \`${k}\` | ${v} |`);
md.push('');
md.push('| Domain | Changes |');
md.push('| --- | --- |');
for (const [k, v] of Object.entries(summary.categories.byImportanceDomain)) md.push(`| \`${k}\` | ${v} |`);
md.push('');
md.push('Most frequent important leaf fields:');
md.push('');
md.push('| Field | Important changes |');
md.push('| --- | --- |');
for (const [k, v] of Object.entries(summary.categories.byImportantLeaf).slice(0, 20)) md.push(`| \`${k}\` | ${v} |`);
md.push('');
md.push(`\`important-changes.jsonl\` flattens exactly these ${c.importantChanges} high/medium records (one JSON object per line, with field path, old/new values and types, version, date, channel, commit and source URLs) so an integration step does not need to parse the ${(disk.changesBytes / 1048576).toFixed(0)} MiB of full change files.`);
md.push('');
md.push('## 4. Change categories');
md.push('');
for (const [title, key] of [
  ['By change type', 'byChangeType'],
  ['By top-level section (field prefix)', 'bySection'],
  ['By channel transition', 'byChannelPair'],
  ['By noise flag', 'byNoiseFlag'],
  ['By target version major', 'byMajorVersion'],
  ['By destination channel', 'byTargetChannel'],
]) {
  const rows = Object.entries(summary.categories[key]).slice(0, 15);
  md.push(`**${title}**`);
  md.push('');
  md.push('| Key | Changes |');
  md.push('| --- | --- |');
  for (const [k, v] of rows) md.push(`| \`${k}\` | ${v} |`);
  md.push('');
}
md.push('## 5. Dev/live separation');
md.push('');
md.push('Channel is derived from `data/history/version-index-full.json`, never assumed:');
md.push('');
md.push('* even minor → **dev** (`dev:<major>` cycle);');
md.push('* odd minor → **live** when the commit date is on/after that major\'s official release date, otherwise **dev**.');
md.push('');
md.push(`Across ${c.presentSnapshots + c.emptySnapshots + c.absentSnapshots + c.unavailableSnapshots} snapshot records the ${c.changes} changes split by destination channel: **dev ${summary.categories.byTargetChannel.dev || 0}** · **live ${summary.categories.byTargetChannel.live || 0}** · **unknown ${summary.categories.byTargetChannel.unknown || 0}**. Each comparison carries \`fromChannel\`/\`toChannel\`/\`channelPair\`/\`series\`, and every change repeats them.`);
md.push('');
md.push(`Version attribution provenance: ${summary.categories.byVersionBasis['tagged-commit-sha'] || 0} snapshots matched a \`versions[].commitSha\` exactly, ${summary.categories.byVersionBasis['message-version-index-match'] || 0} matched a version by commit message (datamine \`_new_format\` re-tags), ${summary.categories.byVersionBasis['message-parse-not-in-index'] || 0} carry a message-only version (§8).`);
md.push('');
md.push(`Rule-vs-index channel cross-check: of ${channelCrossCheck.compared} snapshots whose version appears in \`version-index-full.json\`, ${channelCrossCheck.agree} agree with the index channel and ${channelCrossCheck.mismatch} disagree${channelCrossCheck.mismatch ? ` (examples: ${channelCrossCheck.examples.slice(0, 5).map(e => `${e.basename} ${e.version} rule=${e.derivedChannel} index=${e.indexChannel}`).join('; ')})` : ''}. The mandated parity/date rule is what labels every change; the index comparison is an audit, not a replacement.`);
md.push('');
md.push('Cross-channel comparisons are labelled `cross-channel-comparison` and are **not** evidence of a continuous live-server adjustment: they bracket a channel boundary. Consumers wanting a clean per-channel timeline should filter `series == "within-channel"`.');
md.push('');
md.push(`**Why cross-channel pairs occur (${c.crossChannelComparisons}/${c.comparisons}):** the datamine \`master\` branch alternates dev-build and live-build commits. A weapon file that exists only in dev builds is present in a dev commit and *absent* in the interleaved live commit (hence the ${c.blobsMissing404} 404s), then re-added in the next dev commit. The diff engine skips absent snapshots and compares the next present snapshot against the last present one, recording the absence itself as a \`file-absent\` / \`file-created\` presence change rather than fabricating a full-file removal.`);
md.push('');
md.push('## 6. Parsing, normalization and noise flags');
md.push('');
md.push(`* Files are ordinary JSON. The legacy datamine encoding (arrays of single-key objects, repeated keys grouped into arrays) is normalized recursively: ${c.legacyArraySnapshots} snapshots were root arrays and ${c.normalizedSnapshots} needed ${c.mergeOperations} merge operations in total. Counts are stored per snapshot (\`normalization.mergesApplied\`, \`rootWasArray\`).`);
md.push('* Diffs are recursive over objects, arrays and scalars. Arrays are aligned with an LCS anchor pass and equal-length gaps are paired, so a replaced element reports as one `modified` change instead of an unrelated remove+add pair. Pure reorders report one `reordered` change flagged `array-reorder`.');
md.push('* **Array index semantics:** an `added`/`removed` record at `[i]` means the element at index `i` of the destination/source array was unpaired by the LCS alignment, not that index `i` was absent from the other snapshot — with an insertion or deletion a shifted element can occupy the same index. `modified` records always carry the exact values found at that path in both blobs. To reconstruct a build state, read the cached blob rather than replaying index deltas.');
md.push('* No field is dropped: new keys are `added` with their full value (large containers also emit a `containerSummary` record plus one record per leaf), removed keys are `removed`, kind flips are `type-changed`.');
md.push('* Numeric comparison uses `|a−b| ≤ 1e-9·max(1,|a|,|b|)`; below it a float change is suppressed and counted, above it the change is kept. Strings, booleans and nulls compare exactly.');
md.push('* Noise flags: `cross-channel-comparison`, `format-conversion-commit`, `previous-snapshot-format-conversion`, `same-version-recommit`, `empty-container-format-artifact`, `scalar-to-pair-format-artifact`, `array-reorder`, `null-to-null`, `whitespace-only`, `minor-float-change`, `file-absent-at-this-build`, `zero-byte-file-at-this-build`, `after-zero-byte-blob`, `baseline-before-window`, `cosmetic-field`.');
md.push('');
md.push(`Format artifacts are flagged, not deleted: legacy↔modern conversion rewrites empty objects as \`[]\` and single per-side scalars as two-element arrays. ${c.formatArtifactChanges} changes carry a format-artifact flag.`);
md.push('');
md.push('## 7. Most-changed and most-important paths');
md.push('');
md.push('| Path | Weapon file | Vehicles | Commits | Changes | Important | Within ch. | Cross ch. | First → last commit |');
md.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
for (const p of topPaths) {
  md.push(`| \`${p.pathHash}\` | ${p.basename} | ${p.vehicleCount} | ${p.commits} | ${p.changes} | ${p.importantChanges} | ${p.withinChannelChanges} | ${p.crossChannelChanges} | ${String(p.firstCommitDate).slice(0, 10)} → ${String(p.lastCommitDate).slice(0, 10)} |`);
}
md.push('');
md.push('Highest important-change counts:');
md.push('');
md.push('| Path | Weapon file | Vehicles | Important changes |');
md.push('| --- | --- | --- | --- |');
for (const p of topImportant) md.push(`| \`${p.pathHash}\` | ${p.basename} | ${p.vehicles.length} | ${p.importantChanges} |`);
md.push('');
md.push('Representative high-importance changes (latest 10):');
md.push('');
md.push('| Date | Version | Channel | File | Type | Field | Old → New |');
md.push('| --- | --- | --- | --- | --- | --- | --- |');
for (const n of notableImportant.slice(0, 10)) {
  const oldV = JSON.stringify(n.oldValue);
  const newV = JSON.stringify(n.newValue);
  const clip = s => (String(s).length > 60 ? String(s).slice(0, 57) + '…' : String(s));
  md.push(`| ${String(n.date).slice(0, 10)} | ${n.version || '—'} | ${n.channel} | ${n.basename} | ${n.changeType} | \`${n.field}\` | ${clip(oldV)} → ${clip(newV)} |`);
}
md.push('');
md.push('## 8. Unresolved and caveated cases');
md.push('');
md.push(`1. **${c.blobsMissing404} blobs are explicitly missing (404).** They are expected build-presence absences, not failures: dev-only files do not exist in live builds. Every one is listed in \`summary.json\` → \`missingBlobs.byPath\` with commit SHAs and versions.`);
md.push(`2. **${lowConfidenceSnapshots.length} snapshots have a low-confidence channel.** Their major is outside the version-index range, so no official release date exists; parity still resolves them, but the dev/live status is not verifiable from project data. Listed in \`summary.json\` → \`unresolved.lowConfidenceChannelSnapshots\`.`);
md.push(`3. **${unresolvedVersions.length} snapshots have a version attested only by the commit message** (\`message-parse-not-in-index\`), e.g. \`2.25.1.57\` (a known \`version-index-full.json\` gap) and pre-index builds. No version was invented: each is verbatim from the commit message.`);
md.push(`4. **Every path has one pre-window baseline snapshot** (parent of its oldest in-window commit): ${baselineStats.present} baselines contain a blob and start a comparison flagged \`baseline-before-window\` (outside the 2022-01-01+ window); ${baselineStats.absent} are 404 and ${baselineStats.empty} zero-byte, so they start no content diff.`);
md.push(`5. **${c.sameVersionPairComparisons} comparisons pair two commits with the same version tag** (same-tag re-commit); flagged \`same-version-recommit\`.`);
md.push(`6. **Vehicle mapping is current-reference only.** \`vehicles\` in each change file comes from the manifest, i.e. the archive current mapping of that file to a vehicle. Files can be renamed, re-used or shared across vehicles over time; this dataset does not prove historical ownership.`);
md.push('7. **Path renames are not followed.** History is queried for the exact current path, so a file that previously lived under another name/extension only shows history from the point it took its current path.');
md.push(`8. **${c.comparisonsEmpty} comparisons are real no-ops** — the commit touched the path without changing content.`);
md.push(`9. **Importance is a heuristic label.** It is derived from field names and value types; it is not a claim that every high-tier numeric change is visible in game or that every cosmetic change is inert. Raw changes and raw diff counts are always retained.`);
md.push('');
md.push('## 9. Artifact layout');
md.push('');
md.push('```');
md.push('data/history/shared/weapons/');
md.push('  summary.json                     # counts, categories, vehicle coverage, per-path index, missing blobs, failures');
md.push('  REPORT.md                        # this file');
md.push('  changes/<pathHash>.json          # path + vehicles + coverage + snapshots + comparisons + every field-level change');
md.push('  important-changes.jsonl          # one compact line per high/medium (non-cosmetic) change, for integration');
md.push('  commits/<pathHash>.json          # paginated commit history for the path (oldest-first)');
md.push('  cache/<pathHash>/<sha>.json.gz   # gzipped blob envelope (rawText) or explicit 404 record');
md.push('  cache/<pathHash>/_index.json     # per-path blob order/status index');
md.push('  _scripts/                        # reproducible pipeline (01 commits, 02 blobs, 03 changes, 04 summary, 05 important jsonl)');
md.push('  _state/                          # stage progress, totals and failure records');
md.push('```');
md.push('');
md.push('Re-run with `node data/history/shared/weapons/_scripts/01-commits.mjs`, `02-blobs.mjs`, `03-changes.mjs`, `04-summary.mjs`, `05-important.mjs`; each stage is idempotent and resumes from existing files.');
md.push('');
const report = md.join('\n');
fs.writeFileSync(path.join(BASE, 'REPORT.md'), report, 'utf8');

const agentDir = path.join(ROOT, 'research/agents/shared-weapons');
fs.mkdirSync(agentDir, { recursive: true });
fs.writeFileSync(path.join(agentDir, 'REPORT.md'), [
  '# shared-weapons — result',
  '',
  `Generated ${generatedAt}. Dataset: \`data/history/shared/weapons/\` (summary.json, REPORT.md, changes/, important-changes.jsonl, commits/, cache/).`,
  '',
  `* ${c.paths}/${manifest.length} manifest paths covered; ${summary.vehicleCoverage.distinctVehicles} vehicles referenced; ${c.commitRows} commit rows (${c.distinctCommits} distinct commits) since ${SINCE}.`,
  `* ${c.blobsRequested} blobs requested: ${c.blobsFetched200} fetched (${c.blobsOkPct}%), ${c.blobsMissing404} explicit HTTP 404 (build-presence absences), ${c.blobFetchFailures} failures.`,
  `* ${c.comparisons} snapshot comparisons → ${c.changes} field-level changes (${c.contentChanges} content, ${c.formatArtifactChanges} format-artifact-flagged, ${c.presenceChanges} presence).`,
  `* Important changes (high+medium): ${c.importantChanges} (${c.importantSharePct}%); important non-artifact: ${c.importantContentChanges}; cosmetic: ${c.cosmeticChanges} (${c.cosmeticSharePct}%).`,
  `* Integration file: \`important-changes.jsonl\` (${c.importantChanges} lines, one per high/medium change); full records in \`changes/<pathHash>.json\`.`,
  `* Rule-vs-index channel cross-check: ${channelCrossCheck.agree}/${channelCrossCheck.compared} versioned snapshots agree with \`version-index-full.json\` (${channelCrossCheck.mismatch} mismatches).`,
  `* Within-channel changes ${c.withinChannelChanges}; cross-channel changes ${c.crossChannelChanges} (${c.crossChannelComparisons} of ${c.comparisons} comparisons cross a dev/live boundary — labelled, never reported as continuous live changes).`,
  `* Importance categories: ${Object.entries(summary.categories.byImportanceCategory).map(([k, v]) => `${k} ${v}`).join(', ')}.`,
  `* Unresolved: ${c.blobsMissing404} explicit missing blobs (listed with SHAs), ${lowConfidenceSnapshots.length} low-confidence pre-index channel snapshots, ${unresolvedVersions.length} message-only versions, ${c.sameVersionPairComparisons} same-tag re-commits, ${c.comparisonsEmpty} empty comparisons, ${baselineStats.present} content-bearing pre-window baselines (${baselineStats.total} baseline records).`,
  `* Failures: ${summary.failures.commitFetch.length + summary.failures.blobFetch.length + summary.failures.changesStage.length}.`,
  '',
  'Caveats: vehicle IDs in each change file are the archive *current* reference for that path, not proven historical ownership; shared files attribute one path history to every referencing vehicle; path renames are not followed; 404s are build-presence absences, not fetch errors; importance is a field-name heuristic while every raw change is retained.',
].join('\n') + '\n', 'utf8');

console.log(JSON.stringify({
  paths: c.paths,
  vehicles: summary.vehicleCoverage.distinctVehicles,
  commits: c.commitRows,
  distinctCommits: c.distinctCommits,
  blobsRequested: c.blobsRequested,
  blobs200: c.blobsFetched200,
  blobs404: c.blobsMissing404,
  blobFailures: c.blobFetchFailures,
  comparisons: c.comparisons,
  changes: c.changes,
  contentChanges: c.contentChanges,
  formatArtifactChanges: c.formatArtifactChanges,
  importantChanges: c.importantChanges,
  importantContentChanges: c.importantContentChanges,
  cosmeticChanges: c.cosmeticChanges,
  withinChannelChanges: c.withinChannelChanges,
  crossChannelChanges: c.crossChannelChanges,
  crossChannelComparisons: c.crossChannelComparisons,
  lowConfidenceSnapshots: lowConfidenceSnapshots.length,
  unresolvedVersions: unresolvedVersions.length,
  sameVersionPairs,
  disk,
}, null, 2));
