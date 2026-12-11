#!/usr/bin/env node
/**
 * Derive the 99A model-update armour-loss event from two removed 50 mm
 * gun-mask damage parts. The source rows are kept; the derived row only
 * makes the combined 100 mm loss explicit at the official update boundary.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CONFIG = path.join(ROOT, 'public', 'data', 'history', '2.17-ztz99a.json');
const OUT = path.join(ROOT, 'data', 'history', 'derived', '2.17-ztz99a-armor.json');
const vehicle = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));

const removalCommit = vehicle.commits.find((commit) => commit.version === '2.38.0.21');
if (!removalCommit) throw new Error('missing 2.38.0.21');
const removed = removalCommit.changes.filter((change) =>
  change.changeType === 'removed' &&
  /^\/DamageParts\/turret\/gun_mask_/i.test(change.fieldPath) &&
  typeof change.oldValue?.armorThickness === 'number' &&
  change.oldValue.armorThickness > 0,
);
const total = removed.reduce((sum, change) => sum + change.oldValue.armorThickness, 0);
if (removed.length !== 2 || total !== 100) {
  throw new Error(`expected two 50 mm gun masks, got ${removed.map((change) => [change.fieldPath, change.oldValue?.armorThickness])}`);
}

const vehicleUrl = (sha) => `https://github.com/gszabi99/War-Thunder-Datamine/blob/${sha}/aces.vromfs.bin_u/gamedata/units/tankmodels/cn_ztz_99a.blkx`;
const removalSha = '5587eba144b861b6c02499fbbff07ac9c7d09a5b';
const liveSha = '56ea47679cb91ce8e59a49237aa3351ea72d9340';
const oldSha = 'ed68d6b7191ecb1692941f13f5050fc76cbecbcf';

const change = {
  fieldPath: '/derived/gunMaskArmorRemoved',
  fieldLabel: '移除炮盾装甲合计',
  fieldKey: 'gunMaskArmorRemoved',
  unit: 'mm',
  changeType: 'modified',
  oldValue: total,
  newValue: 0,
  oldText: `${total} mm`,
  newText: '0 mm',
  category: 'protection',
  categoryLabel: '装甲与损伤模型',
  subcategory: 'model-update-armor',
  focus: 'armor',
  direction: 'nerf',
  interpretation: '2024-09-10 模型更新边界上，两件各 50 mm 的炮盾损伤体被移除，合计 100 mm 可命中装甲消失。',
  impact: '数值调整',
  deltaText: `-${total} mm（-100%）`,
  aiMeaning: '两件炮盾损伤体（gun_mask_01_dm、gun_mask_03_dm）所带装甲厚度合计；每件 50 mm。',
  aiChange: '开发服 2.38.0.21（2024-09-05）移除两件部件；正式服 2.39.0.8（2024-09-10）外观模型更新时生效。',
  aiEffect: '可命中装甲合计减少 100 mm；实际防护还受覆盖角、复合结构和命中位置影响，不能只看单一数值。',
  aiDirection: '装甲赋值下降，按当前规则属于削弱向。',
  aiConfidence: 'high',
  glossaryId: null,
  classificationStatus: 'derived',
  noiseFlags: [],
  sourceUrl: vehicleUrl(removalSha),
  previousSourceUrl: vehicleUrl(oldSha),
  derivedFrom: ['gun_mask_01_dm', 'gun_mask_03_dm', 'model-update-boundary'],
};

const commit = {
  commitSha: liveSha,
  version: '2.39.0.8',
  previousVersion: '2.38.0.21',
  date: '2024-09-10',
  channel: 'live',
  previousChannel: 'dev',
  comparisonType: 'cross-channel',
  fallbackCrossChannel: false,
  derived: 'model-update-armor',
  derivedNote: '开发服已在 2.38.0.21 移除两件 50 mm 炮盾；正式服 2.39.0.8 外观模型更新时生效。保留原始两条移除记录。',
  sourceUrl: vehicleUrl(removalSha),
  previousSourceUrl: vehicleUrl(oldSha),
  officialSourceUrl: null,
  changeCount: 1,
  categories: { protection: 1 },
  changes: [change],
};

const previousDerived = vehicle.commits.find((row) => row.derived === 'model-update-armor' && row.version === commit.version);
vehicle.commits = vehicle.commits.filter((row) => !(row.derived === 'model-update-armor' && row.version === commit.version));
vehicle.commits.push(commit);
vehicle.commits.sort((a, b) => String(b.date).localeCompare(String(a.date)));
vehicle.totals.commits = vehicle.commits.length;
vehicle.totals.changes = vehicle.totals.changes - (previousDerived?.changeCount ?? 0) + 1;
vehicle.totals.categories.protection = (vehicle.totals.categories.protection ?? 0) - (previousDerived?.categories?.protection ?? 0) + 1;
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
  boundary: { officialVersion: commit.version, officialDate: commit.date, devVersion: removalCommit.version, devDate: removalCommit.date },
  removed: removed.map((item) => ({ fieldPath: item.fieldPath, armorThickness: item.oldValue.armorThickness, sourceUrl: item.sourceUrl })),
  totalArmorThicknessRemoved: total,
  derived: commit,
}, null, 2)}\n`, 'utf8');
console.log({ total, removed: removed.length, version: commit.version, date: commit.date, totals: vehicle.totals });
