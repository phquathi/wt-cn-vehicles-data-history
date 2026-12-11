#!/usr/bin/env node
/**
 * Fetch complete Datamine path history for every mapped Chinese vehicle.
 *
 * Uses the authenticated GitHub REST API (gh auth token), paginates the
 * per-path commit endpoint, and caches one JSON file per vehicle. It never
 * clones the Datamine repository.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'data', 'history', 'commits');
const REPO = 'gszabi99/War-Thunder-Datamine';
const PREFIX = 'aces.vromfs.bin_u/gamedata/';
const SINCE = process.env.DATAMINE_SINCE || '2022-01-01T00:00:00Z';
const CONCURRENCY = Number(process.env.DATAMINE_CONCURRENCY || 3);
const MAX_PAGES = Number(process.env.DATAMINE_MAX_PAGES || 50);

fs.mkdirSync(OUT, { recursive: true });
const token = process.env.GITHUB_TOKEN || execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim();
const headers = {
  'User-Agent': 'wt-cn-history-archive',
  Accept: 'application/vnd.github+json',
  Authorization: `Bearer ${token}`,
};

const paths = JSON.parse(fs.readFileSync(path.join(ROOT, 'research', 'datamine-path-map.json'), 'utf8'))
  .filter((item) => item.dataminePath);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchPage(url) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await fetch(url, { headers });
    if (response.status === 403 || response.status === 429) {
      const reset = Number(response.headers.get('x-ratelimit-reset') || 0) * 1000;
      const wait = Math.max(5000, Math.min(120000, reset - Date.now() || 10000));
      console.log('rate limited, waiting', wait, 'ms');
      await sleep(wait);
      continue;
    }
    if (!response.ok) throw new Error(`HTTP ${response.status} ${url}`);
    const data = await response.json();
    return { data, link: response.headers.get('link') || '', remaining: response.headers.get('x-ratelimit-remaining') };
  }
  throw new Error(`Failed after retries: ${url}`);
}

function nextLink(link) {
  const match = link.match(/<([^>]+)>;\s*rel="next"/);
  return match ? match[1] : null;
}

async function fetchVehicle(item) {
  const file = path.join(OUT, `${item.id}.json`);
  if (fs.existsSync(file)) {
    const cached = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (cached.complete && cached.path === `${PREFIX}${item.dataminePath}`) {
      return { id: item.id, cached: true, count: cached.commits.length };
    }
  }
  const repoPath = `${PREFIX}${item.dataminePath}`;
  let url = `https://api.github.com/repos/${REPO}/commits?path=${encodeURIComponent(repoPath)}&since=${encodeURIComponent(SINCE)}&per_page=100`;
  const commits = [];
  let page = 0;
  let complete = false;
  while (url && page < MAX_PAGES) {
    page += 1;
    const result = await fetchPage(url);
    for (const commit of result.data) {
      commits.push({
        sha: commit.sha,
        parents: (commit.parents || []).map((parent) => parent.sha),
        authorDate: commit.commit?.author?.date ?? null,
        committerDate: commit.commit?.committer?.date ?? null,
        message: (commit.commit?.message || '').split('\n')[0],
        htmlUrl: commit.html_url,
      });
    }
    console.log(item.id, 'page', page, 'total', commits.length, 'remaining', result.remaining);
    url = nextLink(result.link);
    if (!url) complete = true;
    await sleep(120);
  }
  const output = {
    vehicleId: item.id,
    unitId: item.unitId,
    path: repoPath,
    since: SINCE,
    fetchedAt: new Date().toISOString(),
    complete,
    pageCount: page,
    commits,
  };
  fs.writeFileSync(file, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
  return { id: item.id, cached: false, count: commits.length, complete, pages: page };
}

let cursor = 0;
const results = [];
async function worker() {
  while (cursor < paths.length) {
    const index = cursor;
    cursor += 1;
    const item = paths[index];
    try {
      results.push(await fetchVehicle(item));
    } catch (error) {
      results.push({ id: item.id, error: error.message });
      console.log('FAIL', item.id, error.message);
    }
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
fs.writeFileSync(path.join(ROOT, 'data', 'history', 'commits-summary.json'), `${JSON.stringify(results, null, 2)}\n`, 'utf8');
console.log('DONE', results.filter((r) => !r.error).length, 'vehicles');
console.log('commits', results.reduce((sum, r) => sum + (r.count || 0), 0));
console.log('errors', results.filter((r) => r.error).length);
