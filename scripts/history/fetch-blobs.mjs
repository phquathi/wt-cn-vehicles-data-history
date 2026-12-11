#!/usr/bin/env node
/**
 * Download the actual .blkx blob at each path-changing Datamine commit.
 * Cache is gzip-compressed per vehicle/commit. Nothing is cloned.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const COMMITS = path.join(ROOT, 'data', 'history', 'commits');
const CACHE = path.join(ROOT, 'data', 'history', 'cache');
const REPO = 'gszabi99/War-Thunder-Datamine';
const CONCURRENCY = Number(process.env.DATAMINE_BLOB_CONCURRENCY || 8);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
fs.mkdirSync(CACHE, { recursive: true });

const jobs = [];
for (const file of fs.readdirSync(COMMITS).filter((name) => name.endsWith('.json'))) {
  const history = JSON.parse(fs.readFileSync(path.join(COMMITS, file), 'utf8'));
  for (const commit of history.commits) {
    jobs.push({ vehicleId: history.vehicleId, path: history.path, sha: commit.sha });
  }
}

let cursor = 0;
let downloaded = 0;
let skipped = 0;
let missing = 0;
let failed = 0;
const failures = [];

async function fetchBlob(job) {
  const outDir = path.join(CACHE, job.vehicleId);
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `${job.sha}.json.gz`);
  const missingFile = path.join(outDir, `${job.sha}.missing`);
  if (fs.existsSync(outFile) || fs.existsSync(missingFile)) {
    skipped += 1;
    return;
  }
  const url = `https://raw.githubusercontent.com/${REPO}/${job.sha}/${job.path}`;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const response = await fetch(url, { headers: { 'User-Agent': 'wt-cn-history-archive' } });
      if (response.status === 404) {
        fs.writeFileSync(missingFile, `${new Date().toISOString()}\n${url}\n`, 'utf8');
        missing += 1;
        return;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      if (!text.trim()) throw new Error('empty response');
      fs.writeFileSync(outFile, zlib.gzipSync(Buffer.from(text, 'utf8'), { level: 6 }));
      downloaded += 1;
      return;
    } catch (error) {
      if (attempt === 4) {
        failed += 1;
        failures.push({ ...job, error: error.message });
        console.log('FAIL', job.vehicleId, job.sha.slice(0, 8), error.message);
      } else {
        await sleep(500 * (attempt + 1));
      }
    }
  }
}

async function worker() {
  while (cursor < jobs.length) {
    const job = jobs[cursor];
    cursor += 1;
    await fetchBlob(job);
    const done = downloaded + skipped + missing + failed;
    if (done % 100 === 0) {
      console.log('progress', done, '/', jobs.length, { downloaded, skipped, missing, failed });
    }
    await sleep(15);
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, worker));
fs.writeFileSync(
  path.join(ROOT, 'data', 'history', 'blob-fetch-summary.json'),
  `${JSON.stringify({ total: jobs.length, downloaded, skipped, missing, failed, failures }, null, 2)}\n`,
  'utf8',
);
console.log('DONE', { total: jobs.length, downloaded, skipped, missing, failed });
