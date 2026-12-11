// Stage 1: fetch complete GitHub commit history per manifest path (since 2022-01-01), paginated.
import fs from 'node:fs';
import path from 'node:path';
import {
  DIRS, API, REPO, SINCE, SCHEMA, ensureDirs, listManifest, pathHash, writeJson, readJson,
  nowIso, ghGet, pool, incr,
} from './lib.mjs';

ensureDirs();
const manifest = listManifest();
const args = new Set(process.argv.slice(2));
const only = args.has('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
const targets = only ? manifest.filter(m => pathHash(m.path) === only || m.path.includes(only)) : manifest;

const state = {
  stage: 'commits',
  generatedAt: nowIso(),
  repo: REPO,
  since: SINCE,
  concurrency: 6,
  paths: {},
  failures: [],
};

function commitCount(file) {
  try { return readJson(file).commits.length; } catch { return null; }
}

async function fetchPath(entry) {
  const hash = pathHash(entry.path);
  const outFile = path.join(DIRS.commits, `${hash}.json`);
  const existing = commitCount(outFile);
  if (existing !== null && !args.has('--force')) {
    return { hash, path: entry.path, status: 'cached', commits: existing, pages: readJson(outFile).pagesFetched };
  }
  const commits = [];
  let page = 1;
  let pagesFetched = 0;
  const errors = [];
  for (; page <= 60; page++) {
    const url = `${API}/repos/${REPO}/commits?path=${encodeURIComponent(entry.path)}&since=${SINCE}&per_page=100&page=${page}`;
    const r = await ghGet(url);
    if (!r.ok) { errors.push({ page, status: r.status, error: r.error }); break; }
    if (!Array.isArray(r.json)) { errors.push({ page, status: r.status, error: 'non-array-response' }); break; }
    pagesFetched++;
    for (const c of r.json) {
      commits.push({
        sha: c.sha,
        parents: (c.parents || []).map(p => p.sha),
        date: c.commit?.committer?.date || c.commit?.author?.date || null,
        authorDate: c.commit?.author?.date || null,
        message: c.commit?.message || '',
        htmlUrl: c.html_url || `https://github.com/${REPO}/commit/${c.sha}`,
        apiUrl: c.url || `${API}/repos/${REPO}/commits/${c.sha}`,
      });
    }
    if (r.json.length < 100) break;
  }
  // GitHub returns newest-first; store oldest-first for chronological diffing.
  commits.reverse();
  const dedup = [];
  const seen = new Set();
  for (const c of commits) { if (!seen.has(c.sha)) { seen.add(c.sha); dedup.push(c); } }
  const doc = {
    schemaVersion: SCHEMA,
    stage: 'commits',
    repo: REPO,
    pathHash: hash,
    path: entry.path,
    since: SINCE,
    fetchedAt: nowIso(),
    pagesFetched,
    complete: errors.length === 0,
    order: 'oldest-first',
    commitCount: dedup.length,
    errors,
    commits: dedup,
  };
  writeJson(outFile, doc);
  return { hash, path: entry.path, status: errors.length ? 'partial' : 'ok', commits: dedup.length, pages: pagesFetched, errors };
}

const t0 = Date.now();
const results = await pool(targets, 6, async (entry) => {
  try {
    const r = await fetchPath(entry);
    state.paths[pathHash(entry.path)] = { path: entry.path, commits: r.commits, pages: r.pages, status: r.status };
    if (r.status === 'partial') state.failures.push({ path: entry.path, pathHash: r.hash, kind: 'commits-pagination', errors: r.errors });
    return r;
  } catch (e) {
    state.failures.push({ path: entry.path, pathHash: pathHash(entry.path), kind: 'commits-exception', error: String(e?.message || e) });
    return { status: 'error', path: entry.path, error: String(e?.message || e) };
  }
});

state.elapsedMs = Date.now() - t0;
state.totals = {
  paths: targets.length,
  ok: results.filter(r => r.status === 'ok').length,
  cached: results.filter(r => r.status === 'cached').length,
  partial: results.filter(r => r.status === 'partial').length,
  error: results.filter(r => r.status === 'error').length,
  commits: results.reduce((a, r) => a + (r.commits || 0), 0),
};
writeJson(path.join(DIRS.state, 'stage1-commits.json'), state);
console.log(JSON.stringify(state.totals, null, 2));
if (state.failures.length) console.log('FAILURES:', JSON.stringify(state.failures, null, 2));
