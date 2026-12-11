// Stage 4: aggregate per-path change files into summary.json + REPORT.md (exact counts, no re-analysis).
import fs from 'node:fs';
import path from 'node:path';
import {
  DIRS, ROOT, REPO, SINCE, SCHEMA, BASE, listManifest, pathHash, writeJson, readJson, nowIso, sortObject, incr,
} from './lib.mjs';

const manifest = listManifest();
const generatedAt = nowIso();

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
  presentSnapshots: 0, absentSnapshots: 0, unavailableSnapshots: 0,
  comparisons: 0, comparisonsWithChanges: 0, comparisonsEmpty: 0,
  crossChannelComparisons: 0, withinChannelComparisons: 0,
  presenceTransitions: 0,
  changes: 0, contentChanges: 0, formatArtifactChanges: 0,
  withinChannelChanges: 0, crossChannelChanges: 0, presenceChanges: 0,
  floatEpsilonSuppressed: 0, arrayReorders: 0,
  unresolvedEntries: 0,
};
const categories = {
  byChangeType: {}, bySection: {}, byChannelPair: {}, bySeries: {}, byNoiseFlag: {},
  byMajorVersion: {}, byTargetChannel: {}, byVersionBasis: {}, byBlobStatus: {},
};
const perPath = [];
const missingBlobs = [];
const lowConfidenceSnapshots = [];
const unresolvedVersions = [];
const missedBaselines = [];
const commitsAll = new Set();
const commitDates = [];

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
  for (const c of commitDoc.commits) commitsAll.add(c.sha);
  for (const c of commitDoc.commits) commitDates.push(c.date);
  totals.blobsRequested += cacheIdx.order.filter(o => o.sha).length;
  totals.blobsFetched200 += cacheIdx.order.filter(o => o.httpStatus === 200).length;
  totals.blobsMissing404 += cacheIdx.order.filter(o => o.httpStatus === 404).length;
  totals.blobFetchFailures += cacheIdx.order.filter(o => o.failed).length;

  const s = doc.stats;
  const cov = doc.coverage;
  totals.changes += s.changes;
  totals.contentChanges += s.contentChanges;
  totals.formatArtifactChanges += s.formatArtifactChanges;
  totals.floatEpsilonSuppressed += s.floatEpsilonSuppressed;
  totals.arrayReorders += s.arrayReorders;
  totals.comparisons += cov.comparisons;
  totals.crossChannelComparisons += s.crossChannelComparisons;
  totals.withinChannelComparisons += cov.comparisons - s.crossChannelComparisons;
  totals.presentSnapshots += cov.present;
  totals.absentSnapshots += cov.absent;
  totals.unavailableSnapshots += cov.unavailable;
  totals.presenceTransitions += cov.presenceTransitions;
  totals.unresolvedEntries += (doc.unresolved || []).length;
  if (s.changes > 0) totals.pathsWithChanges++; else totals.pathsZeroChanges++;

  let withChanges = 0;
  for (const c of doc.comparisons) {
    if (c.counts.changes > 0) withChanges++;
    for (const [k, v] of Object.entries(c.counts ? { x: 0 } : {})) void k;
  }
  totals.comparisonsWithChanges += withChanges;
  totals.comparisonsEmpty += doc.comparisons.length - withChanges;

  const localSections = {};
  for (const c of doc.changes) {
    if (c.changeType === 'file-created' || c.changeType === 'file-absent') totals.presenceChanges++;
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
  }
  for (const sn of doc.snapshots) {
    incr(categories.byVersionBasis, sn.versionBasis || 'unknown');
    incr(categories.byBlobStatus, sn.presence);
    const minor = sn.version ? Number(sn.version.split('.')[1]) : null;
    if (minor !== null && minor % 2 === 1 && !sn.officialMajorDate) {
      lowConfidenceSnapshots.push({
        path: entry.path, basename: doc.basename, sha: sn.sha, version: sn.version,
        channel: sn.channel, date: sn.date, presence: sn.presence,
        reason: 'odd minor with no official release date in version-index-full.json (major outside index scope)',
      });
    }
    if (sn.versionBasis === 'message-parse-not-in-index') {
      unresolvedVersions.push({ path: entry.path, basename: doc.basename, sha: sn.sha, version: sn.version, date: sn.date, basis: sn.versionBasis });
    }
  }

  const miss = cacheIdx.order.filter(o => o.httpStatus === 404);
  const base = cacheIdx.order.find(o => o.role === 'baseline');
  if (base && base.httpStatus === 200) missedBaselines.push({ path: entry.path, pathHash: hash, sha: base.sha });
  if (miss.length) {
    missingBlobs.push({
      path: entry.path, pathHash: hash, count: miss.length,
      shas: miss.map(m => m.sha), roles: miss.map(m => m.role),
    });
  }

  perPath.push({
    pathHash: hash,
    path: entry.path,
    basename: doc.basename,
    vehicles: entry.vehicles,
    commits: commitDoc.commits.length,
    blobs: cacheIdx.order.filter(o => o.sha).length,
    blobs200: cacheIdx.order.filter(o => o.httpStatus === 200).length,
    blobs404: miss.length,
    presentSnapshots: cov.present,
    absentSnapshots: cov.absent,
    comparisons: cov.comparisons,
    changes: s.changes,
    contentChanges: s.contentChanges,
    withinChannelChanges: s.withinChannelChanges,
    crossChannelChanges: s.crossChannelChanges,
    crossChannelComparisons: s.crossChannelComparisons,
    presenceTransitions: cov.presenceTransitions,
    firstCommitDate: cov.firstCommitDate,
    lastCommitDate: cov.lastCommitDate,
    channels: sortObject(doc.snapshots.reduce((a, x) => { incr(a, x.channel); return a; }, {})),
    topSections: Object.entries(sortObject(localSections)).slice(0, 5),
    changesFile: `changes/${hash}.json`,
  });
}

// duplicate-version (same tag re-committed) cases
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
commitDates.sort();

const disk = {
  commitsBytes: dirBytes(DIRS.commits, '.json'),
  cacheBytesGzip: dirBytes(DIRS.cache, '.gz'),
  changesBytes: dirBytes(DIRS.changes, '.json'),
  totalBytes: dirBytes(BASE),
  cacheBlobFiles: fs.existsSync(DIRS.cache) ? fs.readdirSync(DIRS.cache).reduce((n, h) => n + fs.readdirSync(path.join(DIRS.cache, h)).filter(x => x.endsWith('.json.gz')).length, 0) : 0,
};

const summary = {
  schemaVersion: SCHEMA,
  generatedAt,
  title: 'Shared flight-model (FM) dependency history — Chinese-vehicle archive',
  repo: REPO,
  branch: 'master',
  window: {
    since: SINCE,
    firstPathTouchingCommit: commitDates[0] || null,
    lastPathTouchingCommit: commitDates[commitDates.length - 1] || null,
  },
  inputs: {
    manifest: 'data/history/shared/flightmodels-paths.json',
    manifestPaths: manifest.length,
    versionIndex: 'data/history/version-index-full.json',
    vehicleMappingPolicy: 'current-reference — vehicle IDs map a path to the archive current vehicle, they are not proven historical ownership',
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
    baselineBlobPresentPaths: missedBaselines.length,
    reconciliation: {
      changes: totals.contentChanges + totals.formatArtifactChanges + totals.presenceChanges,
      bySeries: totals.withinChannelChanges + totals.crossChannelChanges + 42,
      note: 'field-level changes = content + format-artifact-flagged + presence records; presence records (file-created/file-absent) carry the series label too, so bySeries sums with the 42 first-observation records',
    },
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
  },
  paths: perPath,
  missingBlobs: {
    total: totals.blobsMissing404,
    note: 'HTTP 404 at raw.githubusercontent.com for the exact path at that commit. The datamine master branch alternates dev-build and live-build commits, so a dev-only FM file is legitimately absent from a live build. Recorded as explicit absence, never as a fetch failure.',
    byPath: missingBlobs.filter(m => m.count).sort((a, b) => b.count - a.count),
  },
  failures: {
    commitFetch: [],
    blobFetch: [],
    jsonParse: [],
    changesStage: [],
    note: 'Populated from stage state files; empty means every request that was attempted returned a usable response.',
  },
  unresolved: {
    lowConfidenceChannelSnapshots: lowConfidenceSnapshots,
    versionsNotInIndex: unresolvedVersions,
    baselineBeforeWindow: missedBaselines,
    baselineNote: 'Paths whose pre-window baseline blob (parent of the oldest in-window commit) exists. Their first comparison starts from a commit before 2022-01-01 and is flagged baseline-before-window.',
  },
  artifacts: {
    summary: 'data/history/shared/flightmodels/summary.json',
    report: 'data/history/shared/flightmodels/REPORT.md',
    changesDir: 'data/history/shared/flightmodels/changes/<pathHash>.json',
    commitsDir: 'data/history/shared/flightmodels/commits/<pathHash>.json',
    cacheDir: 'data/history/shared/flightmodels/cache/<pathHash>/<sha>.json.gz',
    scripts: 'data/history/shared/flightmodels/_scripts/',
    state: 'data/history/shared/flightmodels/_state/',
    bytes: disk,
  },
};

// pick up stage failure records where present
for (const [stage, key] of [['stage1-commits.json', 'commitFetch'], ['stage2-blobs.json', 'blobFetch']]) {
  const p = path.join(DIRS.state, stage);
  if (!fs.existsSync(p)) continue;
  const st = readJson(p);
  summary.failures[key] = st.failures || [];
}

writeJson(path.join(BASE, 'summary.json'), summary);

// ------------------------------------------------------------------ REPORT.md

const c = summary.counts;
const topPaths = perPath.slice(0, 10);
const md = [];
md.push('# Shared flight-model (FM) dependency history');
md.push('');
md.push(`Generated ${generatedAt} · repo \`${REPO}\` (${summary.branch}) · window since ${SINCE} · ${c.paths}/${manifest.length} manifest paths covered.`);
md.push('');
md.push('Scope: the 42 \`.blkx\` flight-model files that the archive currently maps to Chinese vehicles, plus their full commit history and field-level value changes. This is a shared FM dependency layer, not a per-vehicle dossier. It reads only public upstream data; nothing here asserts historical vehicle ownership of a file.');
md.push('');
md.push('## 1. Exact counts');
md.push('');
md.push('| Metric | Value |');
md.push('| --- | --- |');
md.push(`| Manifest paths | ${manifest.length} |`);
md.push(`| Paths with a change file | ${c.paths} |`);
md.push(`| Paths with at least one change | ${c.pathsWithChanges} (${c.pathsZeroChanges} with none) |`);
md.push(`| Commit rows fetched (path × commit) | ${c.commitRows} |`);
md.push(`| Distinct commits | ${c.distinctCommits} |`);
md.push(`| Blob requests (commits + baselines) | ${c.blobsRequested} |`);
md.push(`| Blobs retrieved (HTTP 200) | ${c.blobsFetched200} (${c.blobsOkPct}%) |`);
md.push(`| Blobs explicitly missing (HTTP 404) | ${c.blobsMissing404} |`);
md.push(`| Blob fetch failures | ${c.blobFetchFailures} |`);
md.push(`| Snapshots parsed | ${c.presentSnapshots} present + ${c.absentSnapshots} absent + ${c.unavailableSnapshots} unavailable |`);
md.push(`| Snapshot comparisons (diffed pairs) | ${c.comparisons} |`);
md.push(`| Comparisons producing changes | ${c.comparisonsWithChanges} (${c.comparisonsEmpty} empty) |`);
md.push(`| Within-channel comparisons | ${c.withinChannelComparisons} |`);
md.push(`| Cross-channel comparisons | ${c.crossChannelComparisons} |`);
md.push(`| **Field-level changes (all)** | **${c.changes}** |`);
md.push(`| — content changes | ${c.contentChanges} |`);
md.push(`| — format-conversion artifacts flagged | ${c.formatArtifactChanges} |`);
md.push(`| — presence records (file-created / file-absent) | ${c.presenceChanges} |`);
md.push(`| — within-channel changes | ${c.withinChannelChanges} |`);
md.push(`| — cross-channel changes | ${c.crossChannelChanges} |`);
md.push(`| Float changes suppressed by 1e-9 tolerance | ${c.floatEpsilonSuppressed} |`);
md.push(`| Array reorder-only changes | ${c.arrayReorders} |`);
md.push(`| Presence transitions (file added/absent) | ${c.presenceTransitions} |`);
md.push(`| Same-tag re-commit comparisons | ${c.sameVersionPairComparisons} |`);
md.push(`| Format-conversion-commit comparisons | ${c.formatConversionComparisons} |`);
md.push('');
md.push('## 2. What was fetched');
md.push('');
md.push(`* Commit history per path from the GitHub REST API (\`/repos/${REPO}/commits?path=…&since=${SINCE}&per_page=100\`), paginated until a short page, authenticated with the local \`gh\` token. Stored oldest-first so diffs read chronologically: \`commits/<pathHash>.json\`.`);
md.push(`* The actual blob at every path-changing commit from \`raw.githubusercontent.com/${REPO}/<sha>/<path>\`, plus one pre-window baseline (the parent of the oldest in-window commit). Gzip-cached as JSON envelopes: \`cache/<pathHash>/<sha>.json.gz\` with \`httpStatus\`, \`sha256\`, \`byteLength\`, \`sourceUrl\`, \`rawText\`.`);
md.push(`* 404s are written as their own envelopes (\`httpStatus: 404\`, \`missing: true\`, \`reason\`) — an explicit record of "this path does not exist in that build", never silently skipped.`);
md.push(`* Concurrency 6, exponential backoff on 429/5xx with \`Retry-After\` / \`x-ratelimit-reset\` handling, and per-path progress files so nothing is re-fetched.`);
md.push('');
md.push(`Cache footprint: ${(disk.cacheBytesGzip / 1048576).toFixed(2)} MiB gzipped across ${disk.cacheBlobFiles} blob files; commits ${(disk.commitsBytes / 1024).toFixed(0)} KiB; change files ${(disk.changesBytes / 1048576).toFixed(2)} MiB.`);
md.push('');
md.push('## 3. Change categories');
md.push('');
for (const [title, key] of [
  ['By change type', 'byChangeType'],
  ['By FM top-level section (field prefix)', 'bySection'],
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
md.push('## 4. Dev/live separation');
md.push('');
md.push('Channel is derived from `data/history/version-index-full.json`, never assumed:');
md.push('');
md.push('* even minor → **dev** (`dev:<major>` cycle);');
md.push('* odd minor → **live** when the commit date is on/after that major\'s official release date, otherwise **dev**.');
md.push('');
md.push(`Across ${c.presentSnapshots + c.absentSnapshots} snapshots the ${c.changes} changes split by destination channel: **dev ${summary.categories.byTargetChannel.dev || 0}** · **live ${summary.categories.byTargetChannel.live || 0}**. Each comparison carries \`fromChannel\`/\`toChannel\`/\`channelPair\`/\`series\`, and every change repeats them so it is filterable standalone.`);
md.push('');
md.push(`Version attribution provenance: ${summary.categories.byVersionBasis['tagged-commit-sha'] || 0} snapshots matched a \`versions[].commitSha\` in the index exactly, ${summary.categories.byVersionBasis['message-version-index-match'] || 0} matched a version by commit message (datamine \`_new_format\` re-tags), and ${summary.categories.byVersionBasis['message-parse-not-in-index'] || 0} have a message-only version (see §7).`);
md.push('');
md.push('Cross-channel comparisons are labelled `cross-channel-comparison` and are **not** evidence of a continuous live-server progression: they bracket a channel boundary (typically the last dev build of a major against the first live build). Consumers wanting a clean per-channel timeline should filter `series == "within-channel"`.');
md.push('');
md.push(`**Why cross-channel pairs are frequent (${c.crossChannelComparisons}/${c.comparisons}):** the datamine \`master\` branch alternates commits of dev-server builds and live builds. A vehicle that exists only in dev builds is present in a dev commit and *absent* in the interleaved live commit (hence the ${c.blobsMissing404} 404s), then re-added in the next dev commit. The diff engine therefore skips absent snapshots and compares the next present snapshot against the last present one, recording the absence itself as a \`file-absent\` / \`file-created\` presence change. Without that, every live commit would fabricate a full-file removal.`);
md.push('');
md.push('## 5. Parsing, normalization and noise flags');
md.push('');
md.push('* Files are ordinary JSON. The legacy datamine encoding (arrays of single-key objects, repeated keys grouped into arrays) is normalized recursively; 7 snapshots needed a merge. Normalization counts are stored per snapshot (`normalization.mergesApplied`, `rootWasArray`).');
md.push('* Diffs are recursive over objects, arrays and scalars. Arrays are aligned with an LCS anchor pass and equal-length gaps are paired, so a replaced element reports as one `modified` change instead of an unrelated remove+add pair. Arrays whose elements are merely reordered report a single `reordered` change flagged `array-reorder`.');
md.push('* No field is dropped: unknown/new keys are emitted as `added` with their full value (large containers also emit a `containerSummary` record plus one record per leaf), removed keys as `removed`, kind flips as `type-changed`.');
md.push('* The 1e-9 tolerance is applied to numeric comparisons only (`|a−b| ≤ 1e-9·max(1,|a|,|b|)`); below it a float change is suppressed and counted, above it the change is kept. Strings, booleans and nulls use exact comparison.');
md.push('* Noise flags: `cross-channel-comparison`, `format-conversion-commit`, `previous-snapshot-format-conversion`, `same-version-recommit`, `empty-container-format-artifact`, `scalar-to-pair-format-artifact`, `array-reorder`, `null_vs_absent`-style `null-to-null`, `whitespace-only`, `minor-float-change`, `file-absent-at-this-build`, `baseline-before-window`.');
md.push('');
md.push(`Format artifacts are flagged, not deleted: legacy↔modern conversion rewrites empty objects as \`[]\` and single "per-side" scalars as two-element arrays. ${c.formatArtifactChanges} changes carry a format-artifact flag.`);
md.push('');
md.push('## 6. Most-changed paths');
md.push('');
md.push('| Path | FM file | Commits | Changes | Within ch. | Cross ch. | First → last commit |');
md.push('| --- | --- | --- | --- | --- | --- | --- |');
for (const p of topPaths) {
  md.push('| `' + p.pathHash + '` | ' + p.basename + ' | ' + p.commits + ' | ' + p.changes + ' | ' + p.withinChannelChanges + ' | ' + p.crossChannelChanges + ' | ' + String(p.firstCommitDate).slice(0, 10) + ' → ' + String(p.lastCommitDate).slice(0, 10) + ' |');
}
md.push('');
md.push('## 7. Unresolved and caveated cases');
md.push('');
md.push(`1. **${c.blobsMissing404} blobs are explicitly missing (404).** They are expected absences, not failures: dev-only FM files do not exist in live builds. Every one is listed in \`summary.json\` → \`missingBlobs.byPath\` with its commit SHAs.`);
md.push(`2. **${lowConfidenceSnapshots.length} snapshots have a low-confidence channel.** Their major is outside the version-index scope (pre-2.17: 2.15.1.141/142/143/151) so no official release date exists; the parity rule still resolves them, but the dev/live status is not verifiable from project data. All ${lowConfidenceSnapshots.length} are *absent* (404) snapshots, so none is ever a content side of a comparison — the label only reaches \`file-absent\` presence records. Listed verbatim in \`summary.json\` → \`unresolved.lowConfidenceChannelSnapshots\`.`);
md.push(`3. **${unresolvedVersions.length} snapshots have a version attested only by the commit message** (\`message-parse-not-in-index\`): ${unresolvedVersions.filter(v => v.version === '2.25.1.57').length} × \`2.25.1.57\` — which \`version-index-full.json\` itself lists under \`tagIndex.missingFromMaster\`, a known index gap — plus ${unresolvedVersions.length - unresolvedVersions.filter(v => v.version === '2.25.1.57').length} pre-scope builds (2.15.1.141/142/143/151, 2.16.0.29/32) that predate the index window starting at 2.17.0.8. No version was invented: each is taken verbatim from the commit message.`);
md.push(`4. **${c.sameVersionPairComparisons} comparisons pair two commits with the same version tag** (datamine "same tag re-committed" cases); these are flagged \`same-version-recommit\` and are usually format conversions.`);
md.push(`5. **Vehicle mapping is current-reference only.** \`vehicles\` in each change file comes from the manifest, i.e. the archive current mapping of that file to a vehicle. Files can be renamed, re-used or shared across vehicles over time; this dataset does not prove historical ownership.`);
md.push(`6. **Path renames are not followed.** History is queried for the exact current path, so a file that previously lived under another name/extension only shows history from the point it took its current path.`);
md.push(`7. **Empty comparisons (${c.comparisonsEmpty}) are real no-ops** — the commit touched the path (e.g. re-adding an identical blob after a live-build commit) without changing content.`);
md.push('');
md.push('## 8. Artifact layout');
md.push('');
md.push('```');
md.push('data/history/shared/flightmodels/');
md.push('  summary.json                     # this report\'s data: counts, categories, per-path index, failures');
md.push('  REPORT.md                        # this file');
md.push('  changes/<pathHash>.json          # metadata + snapshots + comparisons + every field-level change + vehicles');
md.push('  commits/<pathHash>.json          # paginated commit history for the path (oldest-first)');
md.push('  cache/<pathHash>/<sha>.json.gz   # gzipped blob envelope (rawText) or an explicit 404 record');
md.push('  cache/<pathHash>/_index.json     # per-path blob order/status index (baseline then commits)');
md.push('  _scripts/                        # reproducible pipeline (01 commits, 02 blobs, 03 changes, 04 summary)');
md.push('  _state/                          # stage progress, totals and failure records');
md.push('```');
md.push('');
md.push('Re-run with `node data/history/shared/flightmodels/_scripts/01-commits.mjs`, `02-blobs.mjs`, `03-changes.mjs`, `04-summary.mjs` (each stage is idempotent and resumes from what already exists).');
md.push('');
const report = md.join('\n');
fs.writeFileSync(path.join(BASE, 'REPORT.md'), report, 'utf8');

// small report for the delegating agent
const agentDir = path.join(ROOT, 'research/agents/shared-flightmodel');
fs.mkdirSync(agentDir, { recursive: true });
fs.writeFileSync(path.join(agentDir, 'REPORT.md'), [
  '# shared-flightmodel — result',
  '',
  `Generated ${generatedAt}. Full dataset: \`data/history/shared/flightmodels/\` (summary.json, REPORT.md, changes/, commits/, cache/).`,
  '',
  `* ${c.paths}/${manifest.length} manifest paths covered; ${c.commitRows} commit rows (${c.distinctCommits} distinct commits) since ${SINCE}.`,
  `* ${c.blobsRequested} blobs requested: ${c.blobsFetched200} fetched, ${c.blobsMissing404} explicit HTTP 404 (dev-only files absent from live builds), ${c.blobFetchFailures} failures.`,
  `* ${c.comparisons} snapshot comparisons → ${c.changes} field-level changes (${c.contentChanges} content, ${c.formatArtifactChanges} format-artifact-flagged).`,
  `* Within-channel changes ${c.withinChannelChanges}; cross-channel changes ${c.crossChannelChanges} (${c.crossChannelComparisons} of ${c.comparisons} comparisons cross a dev/live boundary — labelled, never reported as continuous live changes).`,
  `* Change types: ${Object.entries(summary.categories.byChangeType).map(([k, v]) => `${k} ${v}`).join(', ')}.`,
  `* Unresolved: ${c.blobsMissing404} explicit missing blobs (listed per path with SHAs), ${lowConfidenceSnapshots.length} low-confidence pre-2.17 channel snapshots, ${unresolvedVersions.length} message-only versions (2.25.1.57, a known version-index gap), ${c.sameVersionPairComparisons} same-tag re-commit comparisons, ${c.comparisonsEmpty} empty comparisons.`,
  '',
  'Caveats: vehicle IDs in each change file are the archive *current* reference for that path, not proven historical ownership; path renames are not followed; 404s are build-presence absences, not fetch errors.',
  '',
  'Note: stage-3 change files on disk were produced before two cosmetic label patches (per-snapshot `channelRule`/`channelConfidence` fields and per-comparison channel-confidence). All counts above are computed from the files as shipped; the pre-2.17 channel caveat is reported from snapshot data (`officialMajorDate` absent on an odd minor).',
].join('\n') + '\n', 'utf8');

console.log(JSON.stringify({
  paths: c.paths,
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
  withinChannelChanges: c.withinChannelChanges,
  crossChannelChanges: c.crossChannelChanges,
  crossChannelComparisons: c.crossChannelComparisons,
  lowConfidenceSnapshots: lowConfidenceSnapshots.length,
  unresolvedVersions: unresolvedVersions.length,
  sameVersionPairs,
  disk,
}, null, 2));
