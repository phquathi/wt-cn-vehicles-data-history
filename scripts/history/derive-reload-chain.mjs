#!/usr/bin/env node
/**
 * Derive an explicit reload chain when a vehicle override is layered on top of
 * a shared weapon file. This is intentionally narrow and evidence-labelled:
 * it never invents a live-server series, and each row keeps both source files.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { parseBlkx } from './lib/blkx.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CONFIG = path.join(ROOT, 'public', 'data', 'history', '2.17-ztz99a.json');
const VEHICLE_COMMITS = path.join(ROOT, 'data', 'history', 'commits', '2.17-ztz99a.json');
const CANNON_HISTORY = path.join(ROOT, 'data', 'history', 'shared', 'weapons', '125mm_type_99a_user_cannon', 'history.json');
const OUT = path.join(ROOT, 'data', 'history', 'derived', '2.17-ztz99a-reload.json');

const vehicle = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
const commits = JSON.parse(fs.readFileSync(VEHICLE_COMMITS, 'utf8')).commits;
const cannon = JSON.parse(fs.readFileSync(CANNON_HISTORY, 'utf8'));

const current = commits.find((commit) => commit.message === '2.53.0.39');
const previous = commits.find((commit) => commit.message === '2.50.0.17');
if (!current || !previous) throw new Error('missing 99A reload boundary commits');

function cacheValue(sha) {
  const file = path.join(ROOT, 'data', 'history', 'cache', '2.17-ztz99a', `${sha}.json.gz`);
  const parsed = parseBlkx(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
  return parsed.value?.commonWeapons?.Weapon?.[0]?.shotFreq ?? null;
}

const vehicleOld = cacheValue(previous.sha);
const vehicleNew = cacheValue(current.sha);
const cannonOld = cannon.find((row) => row.sha === previous.sha)?.shotFreq ?? null;
const cannonNew = cannon.find((row) => row.sha === current.sha)?.shotFreq ?? null;
if (vehicleOld !== null || vehicleNew !== 0.15 || !cannonOld || !cannonNew) {
  throw new Error(`unexpected values vehicle ${vehicleOld}->${vehicleNew} cannon ${cannonOld}->${cannonNew}`);
}

const seconds = (frequency) => 1 / frequency;
const round = (value) => Number(value.toFixed(3));
const oldBase = round(seconds(cannonOld));
const newBase = round(seconds(cannonNew));
const effectiveOld = round(seconds(vehicleOld ?? cannonOld));
const effectiveNew = round(seconds(vehicleNew));
const pct = (newValue, oldValue) => ((newValue - oldValue) / oldValue) * 100;

const weaponUrl = (sha) => `https://github.com/gszabi99/War-Thunder-Datamine/blob/${sha}/aces.vromfs.bin_u/gamedata/weapons/groundmodels_weapons/125mm_type_99a_user_cannon.blkx`;
const vehicleUrl = (sha) => `https://github.com/gszabi99/War-Thunder-Datamine/blob/${sha}/aces.vromfs.bin_u/gamedata/units/tankmodels/cn_ztz_99a.blkx`;

const changes = [
  {
    fieldPath: '/derived/weaponReload',
    fieldLabel: '武器文件装填时间',
    fieldKey: 'weaponReload',
    unit: 's',
    changeType: 'modified',
    oldValue: oldBase,
    newValue: newBase,
    oldText: `${oldBase.toFixed(1)} s`,
    newText: `${newBase.toFixed(1)} s`,
    category: 'weapons',
    categoryLabel: '武器与弹药',
    subcategory: 'reload-chain',
    focus: 'weapon',
    direction: 'buff',
    interpretation: '共享武器文件的 shotFreq 从基准 7.1 秒变为 7.0 秒；这是基础装填时间，车辆配置可以用自己的 shotFreq 覆盖它。',
    impact: '数值调整',
    deltaText: `${(newBase - oldBase).toFixed(2)} s（${pct(newBase, oldBase).toFixed(1)}%）`,
    aiMeaning: '共享武器文件中 shotFreq 换算出的基础装填时间。',
    aiChange: `本次由 ${oldBase.toFixed(1)} s 变为 ${newBase.toFixed(1)} s。`,
    aiEffect: '武器文件决定基础装填；若车辆配置存在 shotFreq 覆盖，最终装填以覆盖值为准。',
    aiDirection: '装填时间降低，按当前规则属于增强向。',
    aiConfidence: 'high',
    glossaryId: null,
    classificationStatus: 'derived',
    noiseFlags: [],
    sourceUrl: weaponUrl(current.sha),
    previousSourceUrl: weaponUrl(previous.sha),
    derivedFrom: ['weapon-file'],
  },
  {
    fieldPath: '/derived/vehicleReloadOverride',
    fieldLabel: '车辆覆盖装填时间',
    fieldKey: 'vehicleReloadOverride',
    unit: 's',
    changeType: 'modified',
    oldValue: newBase,
    newValue: effectiveNew,
    oldText: `${newBase.toFixed(1)} s`,
    newText: `${effectiveNew.toFixed(1)} s`,
    category: 'weapons',
    categoryLabel: '武器与弹药',
    subcategory: 'reload-chain',
    focus: 'weapon',
    direction: 'buff',
    interpretation: '车辆配置在 2.53.0.39 新增 shotFreq: 0.15，覆盖共享武器文件的 7.0 秒基础值，使最终装填再变为约 6.7 秒。',
    impact: '数值调整',
    deltaText: `${(effectiveNew - newBase).toFixed(2)} s（${pct(effectiveNew, newBase).toFixed(1)}%）`,
    aiMeaning: '车辆配置中覆盖共享武器文件装填频率的 shotFreq。',
    aiChange: `本次新增覆盖值，使最终装填由 ${newBase.toFixed(1)} s 再变为 ${effectiveNew.toFixed(1)} s。`,
    aiEffect: '车辆覆盖优先于共享武器文件；覆盖值决定实际装填，不能只看武器文件的 7.0 秒。',
    aiDirection: '装填时间降低，按当前规则属于增强向。',
    aiConfidence: 'high',
    glossaryId: null,
    classificationStatus: 'derived',
    noiseFlags: [],
    sourceUrl: vehicleUrl(current.sha),
    previousSourceUrl: vehicleUrl(previous.sha),
    derivedFrom: ['vehicle-config-override'],
  },
];

const commit = {
  commitSha: current.sha,
  version: current.message,
  previousVersion: previous.message,
  date: current.committerDate,
  channel: 'live',
  previousChannel: 'dev',
  comparisonType: 'cross-channel',
  fallbackCrossChannel: false,
  derived: 'reload-chain',
  derivedNote: '同一更新中，共享武器文件与车辆覆盖两层分别列出；不是连续正式服数值序列。',
  sourceUrl: vehicleUrl(current.sha),
  previousSourceUrl: vehicleUrl(previous.sha),
  officialSourceUrl: null,
  changeCount: changes.length,
  categories: { weapons: changes.length },
  changes,
};

const previousDerived = vehicle.commits.find((row) => row.derived === 'reload-chain' && row.version === commit.version);
vehicle.commits = vehicle.commits.filter((row) => !(row.derived === 'reload-chain' && row.version === commit.version));
vehicle.commits.push(commit);
vehicle.commits.sort((a, b) => String(b.date).localeCompare(String(a.date)));
vehicle.totals.commits = vehicle.commits.length;
vehicle.totals.changes = vehicle.totals.changes - (previousDerived?.changeCount ?? 0) + changes.length;
vehicle.totals.categories.weapons = (vehicle.totals.categories.weapons ?? 0) - (previousDerived?.categories?.weapons ?? 0) + changes.length;

fs.writeFileSync(CONFIG, `${JSON.stringify(vehicle, null, 2)}\n`, 'utf8');

const indexFile = path.join(ROOT, 'public', 'data', 'history', 'index.json');
if (fs.existsSync(indexFile)) {
  const index = JSON.parse(fs.readFileSync(indexFile, 'utf8'));
  const row = index.vehicles?.find((item) => item.vehicleId === '2.17-ztz99a');
  if (row) {
    row.commits = vehicle.totals.commits;
    row.changes = vehicle.totals.changes;
    row.categories = vehicle.totals.categories;
    index.generatedAt = new Date().toISOString();
    fs.writeFileSync(indexFile, `${JSON.stringify(index, null, 2)}\n`, 'utf8');
  }
}

const summaryFile = path.join(ROOT, 'data', 'history', 'standard-summary.json');
if (fs.existsSync(summaryFile)) {
  const summary = JSON.parse(fs.readFileSync(summaryFile, 'utf8'));
  const row = summary.summaries.find((item) => item.vehicleId === '2.17-ztz99a');
  if (row) {
    row.commits = vehicle.totals.commits;
    row.changes = vehicle.totals.changes;
    row.categories = vehicle.totals.categories;
    summary.commits = summary.summaries.reduce((sum, item) => sum + item.commits, 0);
    summary.changes = summary.summaries.reduce((sum, item) => sum + item.changes, 0);
    summary.generatedAt = new Date().toISOString();
    fs.writeFileSync(summaryFile, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  }
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, `${JSON.stringify({
  generatedAt: new Date().toISOString(),
  vehicleId: '2.17-ztz99a',
  boundary: {
    version: current.message,
    previousVersion: previous.message,
    date: current.committerDate,
    previousDate: previous.committerDate,
    commitSha: current.sha,
    previousCommitSha: previous.sha,
  },
  raw: { vehicleOld, vehicleNew, cannonOld, cannonNew },
  effectiveReloadSeconds: { old: effectiveOld, new: effectiveNew },
  changes,
}, null, 2)}\n`, 'utf8');
console.log({ boundary: commit.version, previous: commit.previousVersion, effectiveOld, effectiveNew, changes: changes.length });
