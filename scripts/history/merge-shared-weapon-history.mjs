#!/usr/bin/env node
/** Merge important same-channel shared-weapon changes into each vehicle timeline. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = path.join(ROOT, 'data', 'history', 'shared', 'weapons', 'changes');
const HISTORY = path.join(ROOT, 'public', 'data', 'history');
const CATEGORY_LABELS = {
  'fire-rate': '射速/装填',
  'burst-salvo': '连发/齐射',
  dispersion: '散布',
  missile: '导弹参数',
  'ballistics-ammo': '弹药/弹道',
  sensor: '传感器',
  'other-numeric': '其他数值',
};
const FIELD_LABELS = {
  shotFreq: '射击频率', reload: '装填时间', reloadTime: '装填时间', bullets: '弹药数',
  caliber: '口径', speed: '弹速', maxDistance: '最大距离', range: '射程', rangeMax: '最大射程',
  overload: '过载限制', loadFactorMax: '最大过载', maxG: '最大过载', gLimit: '过载限制',
  reqAccelMax: '最大需用过载', finsLatAccel: '舵面侧向加速度', guidance: '制导方式',
  guidanceType: '制导类型', seeker: '导引头', lockDistance: '锁定距离', lockAngle: '锁定角',
  warhead: '战斗部', warheadMass: '战斗部质量', explosiveMass: '装药质量', armorPower: '穿甲威力',
  penetration: '穿深', mass: '质量', thrust: '推力', force: '推力', burnTime: '燃烧时间',
  timeFire: '燃烧时间', timeLife: '制导寿命', machMax: '最大马赫', endSpeed: '末速',
  maxDeltaAngle: '最大离轴角', dispersion: '散布', damage: '伤害',
  guidanceAutopilot: '制导自动驾驶仪', shatterDamage: '破片伤害', explosiveType: '装药类型',
  rendinstDamageRadius: '环境毁伤半径', useStartSpeed: '使用初速', timeFire1: '二级燃烧时间',
  force1: '二级推力', afterLaunchSpeedUp: '发射后增速', lockAfterLaunch: '发射后锁定',
  uncageBeforeLaunch: '发射前解锁', baseIndSpeed: '基准指示速度', breakLockMaxTime: '断锁保持时间',
  wingAreaMult: '翼面积系数', stabilityCaliberToArmorThreshold: '口径/装甲稳定阈值',
  stabilityReductionAfterPenetration: '穿透后稳定衰减',
};

function valueText(value) {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? '开启' : '关闭';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return `数组（${value.length} 项）`;
  if (typeof value === 'object') return `对象（${Object.keys(value).length} 个键）`;
  return String(value);
}
function labelFor(field) {
  const leaf = String(field).split(/[./]/).filter(Boolean).at(-1) ?? field;
  return FIELD_LABELS[leaf] ?? leaf;
}
function focusFor(category) {
  if (category === 'sensor') return 'sensor';
  return 'weapon';
}
function deltaFor(change) {
  if (change.changeType === 'added') return '新增配置';
  if (change.changeType === 'removed') return '移除配置';
  if (typeof change.oldValue === 'number' && typeof change.newValue === 'number') {
    const delta = change.newValue - change.oldValue;
    return `${delta > 0 ? '+' : ''}${Number(delta.toFixed(4))}`;
  }
  return `${valueText(change.oldValue)} → ${valueText(change.newValue)}`;
}

const byVehicle = new Map();
const summary = { files: 0, groups: 0, changes: 0, vehicles: 0 };
for (const file of fs.readdirSync(SRC).filter((name) => name.endsWith('.json'))) {
  const data = JSON.parse(fs.readFileSync(path.join(SRC, file), 'utf8'));
  summary.files += 1;
  const important = data.changes.filter((change) =>
    ['high', 'medium'].includes(change.importance) &&
    !change.crossChannel &&
    !change.cosmetic,
  );
  if (!important.length) continue;
  const byCommit = new Map();
  for (const change of important) {
    if (!byCommit.has(change.commitSha)) byCommit.set(change.commitSha, []);
    byCommit.get(change.commitSha).push(change);
  }
  summary.groups += byCommit.size;
  summary.changes += important.length;
  for (const [sha, changes] of byCommit) {
    const first = changes[0];
    const commit = {
      commitSha: sha,
      version: first.version,
      previousVersion: first.fromVersion,
      date: first.date,
      channel: first.channel,
      previousChannel: first.fromChannel,
      comparisonType: 'same-channel',
      sourceUrl: first.sourceUrl,
      previousSourceUrl: first.rawFromUrl,
      officialSourceUrl: null,
      changeCount: changes.length,
      categories: { weapons: changes.length },
      dependencyType: 'shared-weapon',
      dependencyPath: data.path,
      mappingNote: data.vehicleMapping?.note ?? null,
      changes: changes.slice(0, 20).map((change) => {
        const label = labelFor(change.field);
        const oldText = valueText(change.oldValue);
        const newText = valueText(change.newValue);
        return {
          fieldPath: change.field || '/',
          fieldLabel: label,
          fieldKey: String(change.field).split(/[./]/).filter(Boolean).at(-1) ?? 'file',
          unit: '',
          changeType: change.changeType,
          oldText,
          newText,
          category: 'weapons',
          categoryLabel: '武器与弹药',
          subcategory: 'shared-weapon',
          focus: focusFor(change.importanceCategory),
          direction: 'neutral',
          impact: change.changeType === 'modified' ? '数值调整' : '结构变化',
          deltaText: deltaFor(change),
          aiMeaning: `${CATEGORY_LABELS[change.importanceCategory] ?? '武器参数'}（${label}）。`,
          aiChange: `本次由 ${oldText} 变为 ${newText}。`,
          aiEffect: `来自共享武器文件 ${data.basename}；实际效果取决于武器、弹药与挂载，非官方结论。`,
          aiDirection: '',
          aiConfidence: 'medium',
          interpretation: `共享武器文件中的${CATEGORY_LABELS[change.importanceCategory] ?? '参数'}变化：${label}由 ${oldText} 变为 ${newText}。实际效果取决于武器与挂载。`,
          classificationStatus: 'derived',
          noiseFlags: [],
          sourceUrl: change.sourceUrl,
          derivedFrom: ['shared-weapon'],
        };
      }),
    };
    if (changes.length > 20) commit.truncatedCount = changes.length;
    for (const vehicleId of data.vehicles) {
      if (!byVehicle.has(vehicleId)) byVehicle.set(vehicleId, []);
      byVehicle.get(vehicleId).push(commit);
    }
  }
}

for (const [vehicleId, commits] of byVehicle) {
  const file = path.join(HISTORY, `${vehicleId}.json`);
  if (!fs.existsSync(file)) continue;
  const config = JSON.parse(fs.readFileSync(file, 'utf8'));
  config.sharedWeaponsHistory = commits.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  config.sharedWeaponsTotals = {
    files: new Set(commits.map((commit) => commit.dependencyPath)).size,
    commits: commits.length,
    changes: commits.reduce((sum, commit) => sum + commit.changeCount, 0),
  };
  fs.writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  summary.vehicles += 1;
}
fs.writeFileSync(path.join(ROOT, 'data', 'history', 'shared', 'weapons', 'merged-summary.json'), `${JSON.stringify({ ...summary, generatedAt: new Date().toISOString() }, null, 2)}\n`, 'utf8');
console.log(summary);
