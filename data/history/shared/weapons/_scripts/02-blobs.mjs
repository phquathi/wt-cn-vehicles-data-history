// Stage 2: fetch the .blkx blob at every path-changing commit (plus a pre-window baseline),
// gzip-cache per path, and record 404/missing explicitly.
import fs from 'node:fs';
import path from 'node:path';
import {
  DIRS, RAW, REPO, SCHEMA, ensureDirs, listManifest, pathHash, writeJson, readJson, readJsonGz,
  writeJsonGz, nowIso, rawGet, pool, sha256hex,
} from './lib.mjs';

ensureDirs();
const manifest = listManifest();
const args = new Set(process.argv.slice(2));
const only = args.has('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
const targets = only ? manifest.filter(m => pathHash(m.path) === only || m.path.includes(only)) : manifest;

const global = {
  stage: 'blobs',
  generatedAt: nowIso(),
  repo: REPO,
  concurrency: 6,
  paths: {},
  failures: [],
  totals: { requested: 0, fetched: 0, missing404: 0, failed: 0, skippedCached: 0, bytes: 0, gzBytes: 0 },
};

function cachePath(hash, sha) { return path.join(DIRS.cache, hash, `${sha}.json.gz`); }

function blobEnvelope(doc) {
  try { return readJsonGz(doc); } catch { return null; }
}

async function fetchOne(hash, filePath, sha, role) {
  const gz = cachePath(hash, sha);
  if (fs.existsSync(gz)) {
    const env = blobEnvelope(gz);
    if (env && typeof env.httpStatus === 'number') {
      global.totals.skippedCached++;
      return { sha, role, httpStatus: env.httpStatus, cached: true, cacheFile: path.relative(DIRS.base, gz).split(path.sep).join('/'), bytes: env.byteLength || 0, gzBytes: fs.statSync(gz).size };
    }
  }
  const sourceUrl = `${RAW}/${REPO}/${sha}/${filePath}`;
  const r = await rawGet(sourceUrl);
  const baseEnv = {
    schemaVersion: SCHEMA,
    pathHash: hash,
    path: filePath,
    sha,
    role,
    sourceUrl,
    fetchedAt: nowIso(),
  };
  if (r.ok) {
    const env = {
      ...baseEnv,
      httpStatus: 200,
      byteLength: r.buf.length,
      sha256: sha256hex(r.buf),
      rawText: r.text,
    };
    const gzBytes = writeJsonGz(gz, env);
    global.totals.fetched++;
    global.totals.bytes += r.buf.length;
    global.totals.gzBytes += gzBytes;
    return { sha, role, httpStatus: 200, cacheFile: path.relative(DIRS.base, gz).split(path.sep).join('/'), bytes: r.buf.length, gzBytes, sha256: env.sha256 };
  }
  if (r.status === 404) {
    const env = { ...baseEnv, httpStatus: 404, missing: true, reason: 'raw-404-not-found-at-this-sha' };
    const gzBytes = writeJsonGz(gz, env);
    global.totals.missing404++;
    global.totals.gzBytes += gzBytes;
    return { sha, role, httpStatus: 404, missing: true, cacheFile: path.relative(DIRS.base, gz).split(path.sep).join('/'), gzBytes };
  }
  global.totals.failed++;
  return { sha, role, httpStatus: r.status || 0, failed: true, error: r.error };
}

const t0 = Date.now();
const results = await pool(targets, 6, async (entry) => {
  const hash = pathHash(entry.path);
  const dir = path.join(DIRS.cache, hash);
  fs.mkdirSync(dir, { recursive: true });
  const commitDoc = readJson(path.join(DIRS.commits, `${hash}.json`));
  const commits = commitDoc.commits; // oldest-first
  const oldest = commits[0];
  const baselineSha = oldest && oldest.parents && oldest.parents.length ? oldest.parents[0] : null;
  const order = [];
  if (baselineSha) order.push({ sha: baselineSha, role: 'baseline' });
  else order.push({ sha: null, role: 'baseline', httpStatus: null, unresolved: 'no-parent-of-oldest-commit' });
  for (const c of commits) order.push({ sha: c.sha, role: 'commit' });

  const fetched = [];
  for (const item of order) {
    if (!item.sha) { fetched.push(item); continue; }
    const res = await fetchOne(hash, entry.path, item.sha, item.role);
    fetched.push(res);
    if (res.failed) global.failures.push({ path: entry.path, pathHash: hash, sha: item.sha, role: item.role, kind: 'blob-fetch-failed', error: res.error });
  }
  const doc = {
    schemaVersion: SCHEMA,
    stage: 'blobs',
    repo: REPO,
    pathHash: hash,
    path: entry.path,
    fetchedAt: nowIso(),
    commitCount: commits.length,
    baselineSha,
    order: fetched,
    counts: {
      blobs: fetched.filter(x => x.sha).length,
      ok: fetched.filter(x => x.httpStatus === 200).length,
      missing404: fetched.filter(x => x.httpStatus === 404).length,
      failed: fetched.filter(x => x.failed).length,
    },
  };
  writeJson(path.join(dir, '_index.json'), doc);
  global.totals.requested += doc.counts.blobs;
  global.paths[hash] = { path: entry.path, ...doc.counts };
  return { hash, path: entry.path, ...doc.counts };
});

global.elapsedMs = Date.now() - t0;
global.pathCount = results.length;
writeJson(path.join(DIRS.state, 'stage2-blobs.json'), global);
console.log(JSON.stringify(global.totals, null, 2));
if (global.failures.length) console.log('FAILURES:', JSON.stringify(global.failures.slice(0, 20), null, 2));
