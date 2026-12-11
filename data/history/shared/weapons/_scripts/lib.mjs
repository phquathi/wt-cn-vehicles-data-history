// Shared weapon-file dependency-history pipeline: common helpers.
// Scope: writes only under data/history/shared/weapons/.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

export const ROOT = 'D:/DeepSeek-harness/wt-cn-vehicles-page';
export const REPO = 'gszabi99/War-Thunder-Datamine';
export const BRANCH = 'master';
export const BASE = path.join(ROOT, 'data/history/shared/weapons');
export const DIRS = {
  base: BASE,
  commits: path.join(BASE, 'commits'),
  cache: path.join(BASE, 'cache'),
  changes: path.join(BASE, 'changes'),
  state: path.join(BASE, '_state'),
  scripts: path.join(BASE, '_scripts'),
};
export const SINCE = '2022-01-01T00:00:00Z';
export const SCHEMA = 1;
export const API = 'https://api.github.com';
export const RAW = 'https://raw.githubusercontent.com';
export const UA = 'wt-cn-weapon-research (+local archive study)';

export const MANIFEST = path.join(ROOT, 'data/history/shared/weapons-paths.json');
export const VERSION_INDEX = path.join(ROOT, 'data/history/version-index-full.json');

export function ensureDirs() {
  for (const d of Object.values(DIRS)) fs.mkdirSync(d, { recursive: true });
}

export function nowIso() { return new Date().toISOString(); }
export function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

export function sha256hex(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }

export function sha1hex(s) { return crypto.createHash('sha1').update(s, 'utf8').digest('hex'); }

export function basename(p) { return p.split('/').pop(); }

/** Stable, filesystem-safe per-path identifier. */
export function pathHash(p) {
  const b = basename(p).replace(/\.blkx$/i, '').replace(/[^A-Za-z0-9._-]+/g, '_');
  return `${b}_${sha1hex(p).slice(0, 10)}`;
}

export function writeJson(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(obj, null, 2) + '\n', 'utf8');
}

export function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function writeJsonGz(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const buf = zlib.gzipSync(Buffer.from(JSON.stringify(obj), 'utf8'), { level: 9 });
  fs.writeFileSync(file, buf);
  return buf.length;
}

export function readJsonGz(file) {
  return JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
}

export function listManifest() {
  return readJson(MANIFEST);
}

// ---------------------------------------------------------------- token / http

let TOKEN = null;
export function ghToken() {
  if (TOKEN) return TOKEN;
  TOKEN = execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim();
  if (!TOKEN) throw new Error('empty gh token');
  return TOKEN;
}

function isRetryableStatus(s) { return s === 429 || s === 500 || s === 502 || s === 503 || s === 504; }

function rateLimitWait(res, attempt) {
  const reset = Number(res.headers.get('x-ratelimit-reset') || 0);
  const remaining = Number(res.headers.get('x-ratelimit-remaining') || 1);
  if (remaining === 0 && reset) {
    const waitMs = Math.max(1000, reset * 1000 - Date.now() + 1500);
    return Math.min(waitMs, 20 * 60 * 1000);
  }
  const retryAfter = Number(res.headers.get('retry-after') || 0);
  if (retryAfter) return Math.min(retryAfter * 1000 + 500, 5 * 60 * 1000);
  return Math.min(60000, 1000 * 2 ** attempt);
}

/**
 * Authenticated GitHub REST GET with retry/backoff.
 * Returns {ok, status, json, headers, attempts, error}.
 */
export async function ghGet(url, opts = {}) {
  const retries = opts.retries ?? 6;
  let lastErr = null;
  for (let attempt = 0; attempt < retries; attempt++) {
    let res;
    try {
      res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${ghToken()}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': UA,
        },
        signal: AbortSignal.timeout(opts.timeoutMs ?? 60000),
      });
    } catch (e) {
      lastErr = `network: ${e?.message || e}`;
      await sleep(Math.min(30000, 1000 * 2 ** attempt));
      continue;
    }
    if (res.status === 200) {
      const text = await res.text();
      try {
        return { ok: true, status: 200, json: JSON.parse(text), headers: res.headers, attempts: attempt + 1 };
      } catch (e) {
        return { ok: false, status: 200, error: `bad-json: ${e.message}`, attempts: attempt + 1 };
      }
    }
    if (res.status === 404) return { ok: false, status: 404, error: 'not-found', attempts: attempt + 1 };
    if (isRetryableStatus(res.status)) {
      await sleep(rateLimitWait(res, attempt));
      lastErr = `http ${res.status}`;
      continue;
    }
    const body = await res.text().catch(() => '');
    return { ok: false, status: res.status, error: `http ${res.status}: ${body.slice(0, 300)}`, attempts: attempt + 1 };
  }
  return { ok: false, status: 0, error: `exhausted-retries: ${lastErr}` };
}

/**
 * Raw blob GET (public repo, no API quota). Retry/backoff on 5xx/429.
 * 404 is a definitive "path absent at this sha".
 * Returns {ok, status, text, bytes, error, attempts}.
 */
export async function rawGet(url, opts = {}) {
  const retries = opts.retries ?? 6;
  let lastErr = null;
  for (let attempt = 0; attempt < retries; attempt++) {
    let res;
    try {
      res = await fetch(url, {
        headers: { 'User-Agent': UA, 'Accept-Encoding': 'identity' },
        signal: AbortSignal.timeout(opts.timeoutMs ?? 90000),
      });
    } catch (e) {
      lastErr = `network: ${e?.message || e}`;
      await sleep(Math.min(30000, 1000 * 2 ** attempt));
      continue;
    }
    if (res.status === 200) {
      const buf = Buffer.from(await res.arrayBuffer());
      return { ok: true, status: 200, buf, text: buf.toString('utf8'), attempts: attempt + 1 };
    }
    if (res.status === 404) return { ok: false, status: 404, error: 'not-found', attempts: attempt + 1 };
    if (isRetryableStatus(res.status)) {
      await sleep(rateLimitWait(res, attempt));
      lastErr = `http ${res.status}`;
      continue;
    }
    return { ok: false, status: res.status, error: `http ${res.status}`, attempts: attempt + 1 };
  }
  return { ok: false, status: 0, error: `exhausted-retries: ${lastErr}` };
}

/** Bounded-concurrency map preserving input order. */
export async function pool(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length || 1) }, async () => {
    for (;;) {
      const i = next++;
      if (i >= items.length) return;
      results[i] = await worker(items[i], i);
    }
  });
  await Promise.all(runners);
  return results;
}

// ---------------------------------------------------------------- versions

export function loadVersionIndex() {
  const v = readJson(VERSION_INDEX);
  const bySha = new Map();
  const byVersion = new Map();
  for (const e of v.versions) {
    if (!bySha.has(e.commitSha)) bySha.set(e.commitSha, e);
    if (!byVersion.has(e.version)) byVersion.set(e.version, e);
  }
  const majors = new Map();
  for (const m of v.majors) majors.set(m.major, m);
  // parent sha -> the version entry whose commit has it as first parent
  const childOf = new Map();
  for (const e of v.versions) {
    const p = e.parents && e.parents[0];
    if (p && !childOf.has(p)) childOf.set(p, e);
  }
  return { raw: v, bySha, byVersion, majors, childOf };
}

export const VERSION_RE = /^\s*(\d+)\.(\d+)\.(\d+)(?:\.(\d+))?/;

/** Derive channel from major parity + official release date (task rule). */
export function deriveChannel(version, commitDateIso, majors) {
  if (!version) {
    return { channel: 'unknown', channelCycle: 'unknown', channelRule: 'no-version-attributable', channelConfidence: 'none' };
  }
  const m = VERSION_RE.exec(version);
  if (!m) return { channel: 'unknown', channelCycle: 'unknown', channelRule: 'unparsable-version', channelConfidence: 'none' };
  const major = `${m[1]}.${m[2]}`;
  const minor = Number(m[2]);
  const rec = majors.get(major) || null;
  const officialDate = rec?.official?.date || null;
  const dateOnly = String(commitDateIso || '').slice(0, 10);
  // A major inside the version index gives an authoritative release date for odd minors.
  const inScope = Boolean(rec);
  const base = { major, officialDate, officialName: rec?.official?.name || null, inVersionIndexScope: inScope };
  if (minor % 2 === 0) {
    return { ...base, channel: 'dev', channelCycle: `dev:${major}`, channelRule: 'even-minor', channelConfidence: 'high' };
  }
  if (officialDate && dateOnly && dateOnly >= officialDate) {
    return { ...base, channel: 'live', channelCycle: 'live', channelRule: 'odd-minor-on-or-after-official-release-date', channelConfidence: 'high' };
  }
  if (officialDate) {
    return { ...base, channel: 'dev', channelCycle: `dev:${major}`, channelRule: 'odd-minor-before-official-release-date', channelConfidence: 'high' };
  }
  // Odd minor with no release date in the index (majors before the index scope, e.g. 2.15).
  // The rule still resolves to dev, but this is not verifiable from project data.
  return {
    ...base,
    channel: 'dev',
    channelCycle: `dev:${major}`,
    channelRule: 'odd-minor-without-official-release-date',
    channelConfidence: 'low',
    channelCaveat: 'major has no official release date in version-index-full.json; dev is the mechanical rule result, not verified live/dev status',
  };
}

/**
 * Attribute a commit to a project version.
 * 1) exact tag sha in version index, 2) message-parsed version present in index,
 * 3) nearest release whose first parent is this commit, 4) unparsable message -> unresolved.
 */
export function attributeVersion(commit, vIdx) {
  const exact = vIdx.bySha.get(commit.sha);
  if (exact) {
    return {
      version: exact.version, versionBasis: 'tagged-commit-sha', versionTag: exact.tag,
      versionSha: exact.commitSha, indexChannel: exact.channel, indexChannelCycle: exact.channelCycle,
      officialMajorVersion: exact.officialMajor?.version || null,
      officialMajorDate: exact.officialMajor?.date || null,
    };
  }
  const mm = VERSION_RE.exec(commit.message || '');
  if (mm) {
    const candidate = `${mm[1]}.${mm[2]}.${mm[3]}${mm[4] ? '.' + mm[4] : ''}`;
    const entry = vIdx.byVersion.get(candidate);
    if (entry) {
      return {
        version: entry.version, versionBasis: 'message-version-index-match', versionTag: entry.tag,
        versionSha: entry.commitSha, indexChannel: entry.channel, indexChannelCycle: entry.channelCycle,
        officialMajorVersion: entry.officialMajor?.version || null,
        officialMajorDate: entry.officialMajor?.date || null,
      };
    }
    return {
      version: candidate, versionBasis: 'message-parse-not-in-index', versionTag: null,
      versionSha: null, indexChannel: null, indexChannelCycle: null,
      officialMajorVersion: null, officialMajorDate: null,
    };
  }
  const near = vIdx.childOf.get(commit.sha);
  if (near) {
    return {
      version: near.version, versionBasis: 'immediate-parent-of-release-commit', versionTag: near.tag,
      versionSha: near.commitSha, indexChannel: near.channel, indexChannelCycle: near.channelCycle,
      officialMajorVersion: near.officialMajor?.version || null,
      officialMajorDate: near.officialMajor?.date || null,
    };
  }
  return {
    version: null, versionBasis: 'unresolved', versionTag: null, versionSha: null,
    indexChannel: null, indexChannelCycle: null, officialMajorVersion: null, officialMajorDate: null,
  };
}

// ---------------------------------------------------------------- normalize / diff

/**
 * Legacy datamine blkx JSON encodes objects as arrays of single-key objects,
 * e.g. [{"a":1},{"b":2}] or [{"a":1},{"a":2}]. Normalize recursively into an object,
 * grouping repeated keys into arrays.
 */
export function normalizeNode(v) {
  if (Array.isArray(v)) {
    const parts = v.map(normalizeNode);
    const singleKey = parts.length > 0 && parts.every(
      it => it.value !== null && typeof it.value === 'object' && !Array.isArray(it.value) && Object.keys(it.value).length === 1,
    );
    if (singleKey) {
      const out = {};
      const repeated = new Set();
      let merges = 1;
      for (const it of parts) {
        const k = Object.keys(it.value)[0];
        const val = it.value[k];
        merges += it.merges;
        if (Object.prototype.hasOwnProperty.call(out, k)) {
          if (!repeated.has(k)) { out[k] = [out[k]]; repeated.add(k); }
          out[k].push(val);
        } else {
          out[k] = val;
        }
      }
      return { value: out, merges };
    }
    return { value: parts.map(p => p.value), merges: parts.reduce((a, b) => a + b.merges, 0) };
  }
  if (v !== null && typeof v === 'object') {
    const out = {};
    let merges = 0;
    for (const [k, val] of Object.entries(v)) {
      const r = normalizeNode(val);
      out[k] = r.value;
      merges += r.merges;
    }
    return { value: out, merges };
  }
  return { value: v, merges: 0 };
}

export function parseBlob(text) {
  const parsed = JSON.parse(text);
  const rootArray = Array.isArray(parsed);
  const norm = normalizeNode(parsed);
  const topKeys = norm.value && typeof norm.value === 'object' && !Array.isArray(norm.value) ? Object.keys(norm.value).length : 0;
  return {
    value: norm.value,
    format: rootArray ? 'legacy-array-wrapper' : 'modern-object',
    normalization: { rootWasArray: rootArray, mergesApplied: norm.merges, topLevelKeys: topKeys },
  };
}

/**
 * JSON value kind. integer/float are deliberately collapsed into 'number':
 * the datamine format conversion rewrites 0.0 <-> 0 without a value change,
 * and reporting that as a type flip would be a false change.
 */
export function typeOf(v) {
  if (v === undefined) return 'absent';
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  const t = typeof v;
  if (t === 'number') return 'number';
  if (t === 'object') return 'object';
  return t;
}

function isEmptyContainer(v) {
  return (Array.isArray(v) && v.length === 0) || (v !== null && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0);
}

export function stableStringify(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(stableStringify).join(',') + ']';
  const keys = Object.keys(v).sort();
  return '{' + keys.map(k => JSON.stringify(k) + ':' + stableStringify(v[k])).join(',') + '}';
}

export function deepEqual(a, b) {
  const ta = typeOf(a), tb = typeOf(b);
  if (ta !== tb) {
    // integers/floats are both numbers
    if ((ta === 'integer' && tb === 'float') || (ta === 'float' && tb === 'integer')) return Number(a) === Number(b);
    return false;
  }
  if (ta === 'object') {
    const ka = Object.keys(a), kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    for (const k of ka) if (!Object.prototype.hasOwnProperty.call(b, k) || !deepEqual(a[k], b[k])) return false;
    return true;
  }
  if (ta === 'array') {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!deepEqual(a[i], b[i])) return false;
    return true;
  }
  return a === b;
}

export const FLOAT_EPS = 1e-9;
export function numbersEqual(a, b) {
  if (a === b) return true;
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  const scale = Math.max(1, Math.abs(a), Math.abs(b));
  return Math.abs(a - b) <= FLOAT_EPS * scale;
}

const MAX_VALUE_CHARS = 4000;
export function clipValue(v) {
  const s = JSON.stringify(v, (k, val) => (typeof val === 'number' && !Number.isFinite(val) ? String(val) : val));
  if (s === undefined) return { value: null, truncated: false };
  if (s.length <= MAX_VALUE_CHARS) return { value: v, truncated: false };
  return { value: s.slice(0, MAX_VALUE_CHARS) + '…[truncated]', truncated: true, originalChars: s.length };
}

/**
 * Recursive structural diff. Emits one record per field-level change.
 * ctx collects counters/unknowns.
 */
export function diffValues(a, b, field, out, ctx) {
  const ta = typeOf(a), tb = typeOf(b);
  if (ta === 'number' && tb === 'number') {
    if (numbersEqual(a, b)) {
      if (a !== b) ctx.floatEpsilonSuppressed++;
      return;
    }
  } else if (deepEqual(a, b)) {
    return;
  }

  if (ta === 'object' && tb === 'object') {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of [...keys].sort()) {
      const childField = field ? `${field}.${k}` : k;
      if (!Object.prototype.hasOwnProperty.call(a, k)) {
        emitAdded(b[k], childField, out, ctx);
      } else if (!Object.prototype.hasOwnProperty.call(b, k)) {
        emitRemoved(a[k], childField, out, ctx);
      } else {
        diffValues(a[k], b[k], childField, out, ctx);
      }
    }
    return;
  }

  if (ta === 'array' && tb === 'array') {
    if (a.length === b.length && a.length > 0) {
      const sa = a.map(stableStringify), sb = b.map(stableStringify);
      const sortedA = [...sa].sort(), sortedB = [...sb].sort();
      if (sortedA.length === sortedB.length && sortedA.every((x, i) => x === sortedB[i])) {
        out.push(makeChange(field, 'reordered', a, b, ctx, { noiseFlags: ['array-reorder'] }));
        ctx.arrayReorders++;
        return;
      }
    }
    diffArrays(a, b, field, out, ctx);
    return;
  }

  if (ta !== tb) {
    // Legacy -> modern datamine format conversions rewrite empty objects as [] and
    // single "per-side" scalars as two-element arrays. Flag, never drop.
    const flags = [];
    if ((ta === 'array' || ta === 'object') && (tb === 'array' || tb === 'object') && isEmptyContainer(a) && isEmptyContainer(b)) {
      flags.push('empty-container-format-artifact');
    }
    const scalarSide = ta === 'number' || ta === 'string' || ta === 'boolean';
    if (scalarSide && tb === 'array' && b.length > 0 && b.length <= 4 && b.every(x => deepEqual(x, a))) {
      flags.push('scalar-to-pair-format-artifact');
    }
    if (ta === 'array' && (tb === 'number' || tb === 'string' || tb === 'boolean') && a.length > 0 && a.length <= 4 && a.every(x => deepEqual(x, b))) {
      flags.push('scalar-to-pair-format-artifact');
    }
    out.push(makeChange(field, 'type-changed', a, b, ctx, { noiseFlags: flags }));
    return;
  }
  if (ta === 'null') {
    out.push(makeChange(field, 'modified', a, b, ctx, { noiseFlags: ['null-to-null'] }));
    return;
  }
  if (ta === 'string') {
    const flags = String(a).trim() === String(b).trim() ? ['whitespace-only'] : [];
    out.push(makeChange(field, 'modified', a, b, ctx, { noiseFlags: flags }));
    return;
  }
  const flags = [];
  if (ta === 'number' && a !== 0 && Math.abs((b - a) / a) < 1e-6) flags.push('minor-float-change');
  out.push(makeChange(field, 'modified', a, b, ctx, { noiseFlags: flags }));
}

function emitAdded(value, field, out, ctx) {
  // A newly present key whose value is an object/array is expanded so no field is dropped.
  const t = typeOf(value);
  if (t === 'object' && Object.keys(value).length > 0) {
    out.push(makeChange(field, 'added', undefined, value, ctx, { noiseFlags: [], shallowContainer: true }));
    for (const k of Object.keys(value).sort()) {
      emitAdded(value[k], `${field}.${k}`, out, ctx);
    }
    return;
  }
  if (t === 'array' && value.length > 0) {
    out.push(makeChange(field, 'added', undefined, value, ctx, { noiseFlags: [], shallowContainer: true }));
    value.forEach((item, i) => emitAdded(item, `${field}[${i}]`, out, ctx));
    return;
  }
  out.push(makeChange(field, 'added', undefined, value, ctx, { noiseFlags: [] }));
}

function emitRemoved(value, field, out, ctx) {
  const t = typeOf(value);
  if (t === 'object' && Object.keys(value).length > 0) {
    out.push(makeChange(field, 'removed', value, undefined, ctx, { noiseFlags: [], shallowContainer: true }));
    for (const k of Object.keys(value).sort()) {
      emitRemoved(value[k], `${field}.${k}`, out, ctx);
    }
    return;
  }
  if (t === 'array' && value.length > 0) {
    out.push(makeChange(field, 'removed', value, undefined, ctx, { noiseFlags: [], shallowContainer: true }));
    value.forEach((item, i) => emitRemoved(item, `${field}[${i}]`, out, ctx));
    return;
  }
  out.push(makeChange(field, 'removed', value, undefined, ctx, { noiseFlags: [] }));
}

function diffArrays(a, b, field, out, ctx) {
  const MAX_LCS = 400;
  const pairs = a.length <= MAX_LCS && b.length <= MAX_LCS ? lcsPairs(a, b) : null;
  if (!pairs) {
    const min = Math.min(a.length, b.length);
    for (let i = 0; i < min; i++) diffValues(a[i], b[i], `${field}[${i}]`, out, ctx);
    for (let i = min; i < a.length; i++) emitRemoved(a[i], `${field}[${i}]`, out, ctx);
    for (let i = min; i < b.length; i++) emitAdded(b[i], `${field}[${i}]`, out, ctx);
    return;
  }
  // Align on LCS anchors, then pair equal-length gaps index-wise so a replaced element
  // reads as one 'modified' change instead of an unrelated remove+add pair.
  const anchors = [[-1, -1], ...pairs, [a.length, b.length]];
  for (let k = 0; k < anchors.length - 1; k++) {
    const [ai, bi] = anchors[k];
    const [aj, bj] = anchors[k + 1];
    const oldGap = [];
    const newGap = [];
    for (let i = ai + 1; i < aj; i++) oldGap.push(i);
    for (let j = bi + 1; j < bj; j++) newGap.push(j);
    const m = Math.min(oldGap.length, newGap.length);
    for (let t = 0; t < m; t++) diffValues(a[oldGap[t]], b[newGap[t]], `${field}[${newGap[t]}]`, out, ctx);
    for (let t = m; t < oldGap.length; t++) emitRemoved(a[oldGap[t]], `${field}[${oldGap[t]}]`, out, ctx);
    for (let t = m; t < newGap.length; t++) emitAdded(b[newGap[t]], `${field}[${newGap[t]}]`, out, ctx);
  }
}

function lcsPairs(a, b) {
  const sa = a.map(stableStringify), sb = b.map(stableStringify);
  const n = sa.length, m = sb.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = sa[i] === sb[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const pairs = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (sa[i] === sb[j]) { pairs.push([i, j]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return pairs;
}

function makeChange(field, changeType, oldValue, newValue, ctx, opts) {
  const oldC = oldValue === undefined ? { value: undefined, truncated: false } : clipValue(oldValue);
  const newC = newValue === undefined ? { value: undefined, truncated: false } : clipValue(newValue);
  const rec = {
    seq: ++ctx.seq,
    field,
    changeType,
    oldType: typeOf(oldValue),
    newType: typeOf(newValue),
    oldValue: oldC.value === undefined ? null : oldC.value,
    newValue: newC.value === undefined ? null : newC.value,
    noiseFlags: opts.noiseFlags || [],
  };
  if (oldC.truncated || newC.truncated) rec.valueTruncated = true;
  if (opts.shallowContainer) {
    // Container summaries only announce that a subtree was added/removed/reshaped; the leaves
    // below carry the values. Store a compact descriptor, not the whole subtree, to keep change
    // files small without dropping any field-level record.
    const desc = v => Array.isArray(v)
      ? { container: 'array', length: v.length }
      : (v !== null && typeof v === 'object' ? { container: 'object', keys: Object.keys(v).length } : v);
    rec.oldValue = oldValue === undefined ? null : desc(oldValue);
    rec.newValue = newValue === undefined ? null : desc(newValue);
    rec.valueTruncated = false;
    rec.containerSummary = true;
  }
  if (field.includes('[')) rec.arrayPath = true;
  return rec;
}

/** Convenience wrapper returning the change list plus diff counters. */
export function diffSnapshots(oldRoot, newRoot) {
  const out = [];
  const ctx = { seq: 0, floatEpsilonSuppressed: 0, arrayReorders: 0 };
  if (oldRoot === null && newRoot === null) return { changes: out, ctx };
  if (oldRoot === null) { emitAdded(newRoot, '', out, ctx); return { changes: out, ctx }; }
  if (newRoot === null) { emitRemoved(oldRoot, '', out, ctx); return { changes: out, ctx }; }
  diffValues(oldRoot, newRoot, '', out, ctx);
  return { changes: out, ctx };
}

export function topSection(field) {
  if (!field) return '(root)';
  const m = /^([^.[]+)/.exec(field);
  return m ? m[1] : '(root)';
}

export function incr(map, key, n = 1) { map[key] = (map[key] || 0) + n; }

export function sortObject(map) {
  return Object.fromEntries(Object.entries(map).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])));
}

// ---------------------------------------------------------------- weapon importance

/** Leaf key of a normalized field path: last object key, dropping array indices. */
export function leafKey(field) {
  const cleaned = String(field || '').replace(/\[\d+\]/g, '');
  const parts = cleaned.split(/[./]/).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : '';
}

/** Path segments that make a whole subtree presentational (fx/sound/model/collision effects). */
const COSMETIC_CONTEXT = /^(visual|visuals|fx|sfx|sound|sounds|audio|anim|animation|animations|effect|effects|tracer|trail|smoke|decal|decals|texture|textures|tex|model|models|mesh|material|materials|shader|particles|particle|muzzleflash|collisions?|ricochet\w*|icons?|camo|skin)$/i;
const COSMETIC_LEAF = /^(sfx\w*|sound\w*|audio\w*|fx\w*|effect\w*|visual\w*|anim\w*|animation\w*|model\w*|mesh\w*|tex\w*|texture\w*|skin\w*|camo\w*|icon\w*|image\w*|mat\w*|material\w*|shader\w*|decal\w*|particle\w*|light\w*|emissive\w*|emit\w*|uv\w*|node\w*|bone\w*|rig\w*|skeleton\w*|muzzleflash\w*|smoke\w*|spark\w*|tracer?\w*|trail\w*|color\w*|colour\w*|rgb\w*|alpha\w*|casing\w*|shellcasing\w*|hide\w*|show\w*|fresnel\w*|glow\w*|flash\w*)$/i;
const COSMETIC_SUFFIX = /(sound|sfx|fx|effect|visual|model|texture|animation|anim|color|colour|shader|icon|decal|material|mesh|skin|camo)$/i;
const TEXT_LEAF = /^(name|desc|description|text|title|hint|tooltip|shortname|fullname|localization|locname|username|displayname|string|label|comment)$/i;
const TEXT_SUFFIX = /(name|desc|text)$/i;
const SENSOR_LEAF = /(radar|irst|rwr|sensor|thermal|detection|tracking|scan|band|frequency|wavelength|azimuth|elevation|fieldofview|^fov$|magnification|zoom|laser|rangefinder|designator|warning|ecm|rcs|signature)/i;
const FIRE_RATE_LEAF = /^(shotfreq\w*|firerate\w*|fire_rate\w*|reload\w*|rof|rateoffire|cycletime|roundsperminute|rpm|autoreload\w*|shotinterval|shotdelay)$/i;
const DISPERSION_LEAF = /^(dispersion\w*|accuracy\w*|spread\w*|deviation\w*|scatter\w*|convergence\w*|recoil\w*|stabiliz\w*|stability\w*|stab\w*|overheat\w*|maxdeltaangle\w*|mindeltaangle\w*|deltaangle\w*|aimtime|aimspeed|traversespeed|elevationspeed|rotationspeed)$/i;
const MISSILE_PATH = /(missile|rocket|atgm|aatgm|bomb|torpedo|guided|agm|aam|airtoair|air_to_air)/i;
const MISSILE_LEAF = /(guidance\w*|seeker\w*|homing\w*|booster\w*|motor\w*|thrust\w*|burntime|sustainer\w*|warhead\w*|overload\w*|glimit|maxg|glos|loft\w*|navtype|proportional\w*|lock\w*|trackrate|launch\w*|proximity\w*|^mach$)/i;
const BURST_LEAF = /^(bullets?\w*|bulletcount\w*|burst\w*|salvo\w*|ammo\w*|ammunition\w*|belt\w*|cartridge\w*|magazine\w*|clip\w*|rounds?\w*|shots?\w*|shellcount\w*|countper\w*)$/i;
const BALLISTICS_LEAF = /(caliber|calibre|penetration|armorpower|armorpierce|armornp|hitpower|damage|explosive|explod|pressure|shatter|breach|fuse|fuze|demarre|kinetic|projectile|bullettype|shelltype|damagetype|relativevel|effectivedistance|rendinst|maxdistance|mindistance|armdistance|^range|range_|^mach$|maxspeed|speed|velocity|mass|weight|^aim|fragment|spall)/i;
const REFERENCE_LEAF = /(path|blk|file|url|href|template|preset|dm|animvar|nodename|bonename|damagepart|tag|^id$|_id$|rendinstname|modelname)$/i;

const CATEGORY_META = {
  'fire-rate': { domain: 'firepower', importance: 'high' },
  'burst-salvo': { domain: 'firepower', importance: 'high' },
  dispersion: { domain: 'firepower', importance: 'high' },
  missile: { domain: 'firepower', importance: 'high' },
  'ballistics-ammo': { domain: 'firepower', importance: 'high' },
  sensor: { domain: 'sensor', importance: 'high' },
  'other-numeric': { domain: 'other', importance: 'medium' },
  reference: { domain: 'reference', importance: 'low' },
  text: { domain: 'text', importance: 'low' },
  structure: { domain: 'structure', importance: 'low' },
  cosmetic: { domain: 'visual', importance: 'none' },
};

/**
 * Classify a field-level weapon change for importance triage.
 * High covers the requested gameplay families: shotFreq/reload, bullets/burst/salvo,
 * dispersion, missile range/speed/overload/guidance/seeker/warhead/booster/launch limits,
 * gun/ammo caliber/mass/speed/penetration/damage/explosive, and sensors/radar/IRST/RWR.
 * Unclassified numerics stay medium (retained for review); presentational subtrees
 * (visual/fx/sound/model/collision effects) are cosmetic and flagged, never dropped.
 */
export function classifyWeaponField(field, oldValue, newValue, changeType, opts = {}) {
  const leaf = leafKey(field);
  const segments = String(field || '').replace(/\[\d+\]/g, '').split(/[./]/).filter(Boolean);
  const parentSegments = segments.slice(0, -1);
  const isContainer = Boolean(opts.containerSummary);
  const t = opts.valueType || (newValue === undefined ? typeOf(oldValue) : typeOf(newValue));
  const numeric = t === 'number';
  const flag = (category, reason, override) => {
    const meta = CATEGORY_META[category] || CATEGORY_META['other-numeric'];
    return {
      category,
      domain: meta.domain,
      importance: override || meta.importance,
      reason,
      cosmetic: category === 'cosmetic',
    };
  };
  if (isContainer) return flag('structure', 'container-summary-record', 'low');
  if (COSMETIC_LEAF.test(leaf) || COSMETIC_SUFFIX.test(leaf)) return flag('cosmetic', `cosmetic-key:${leaf}`);
  const cosmeticParent = parentSegments.find(s => COSMETIC_CONTEXT.test(s));
  if (cosmeticParent) return flag('cosmetic', `cosmetic-context:${cosmeticParent}`);
  if (TEXT_LEAF.test(leaf) || TEXT_SUFFIX.test(leaf)) return flag('text', `text-key:${leaf}`);
  if (SENSOR_LEAF.test(leaf)) return flag('sensor', `sensor-key:${leaf}`);
  if (FIRE_RATE_LEAF.test(leaf)) return flag('fire-rate', `fire-rate-key:${leaf}`);
  if (DISPERSION_LEAF.test(leaf)) return flag('dispersion', `dispersion-stability-key:${leaf}`);
  if (MISSILE_PATH.test(String(field || '')) || MISSILE_LEAF.test(leaf)) return flag('missile', `missile-key:${leaf}`);
  if (BURST_LEAF.test(leaf)) return flag('burst-salvo', `ammo-burst-key:${leaf}`);
  if (BALLISTICS_LEAF.test(leaf)) return flag('ballistics-ammo', `ballistics-key:${leaf}`);
  if (REFERENCE_LEAF.test(leaf)) return flag('reference', `reference-key:${leaf}`);
  if (numeric) return flag('other-numeric', `unclassified-numeric:${leaf}`);
  return flag('text', `unclassified-non-numeric:${leaf}`, 'low');
}

export const IMPORTANCE_CATEGORIES = Object.keys(CATEGORY_META);
