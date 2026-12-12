#!/usr/bin/env node
/**
 * Build the standardized direct-config layer from raw JSONL.
 *
 * Rules:
 * - same-channel changes are the normal continuous history;
 * - cross-channel changes are retained in the raw layer and summarized as
 *   channel transitions, not presented as continuous live-server edits;
 * - format migrations, pure array reorders, float-only deltas and empty
 *   containers are retained in raw but excluded here with explicit counts;
 * - unknown fields are kept and marked unclassified.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { interpretChange, valueSummary } from './lib/interpret.mjs';
import { classifyFocus } from './lib/focus.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const RAW = path.join(ROOT, 'data', 'history', 'raw');
const RAW_SUMMARY = path.join(ROOT, 'data', 'history', 'raw-summary');
const OUT = path.join(ROOT, 'public', 'data', 'history');
const DOSSIERS = path.join(ROOT, 'public', 'data', 'vehicles');
fs.mkdirSync(OUT, { recursive: true });

const CATEGORY_LABELS = {
  protection: '装甲与损伤模型',
  weapons: '武器与弹药',
  'sensors-firecontrol': '传感器与火控',
  mobility: '机动与物理',
  progression: '改装件与进度',
  effects: '视觉特效',
  cosmetic: '外观',
  audio: '音效',
  unclassified: '未分类',
  format: '格式迁移',
};
const DISPLAY_CATEGORIES = new Set(['protection', 'weapons', 'sensors-firecontrol', 'mobility', 'progression', 'unclassified']);
const NOISE_FLAGS = new Set(['format-migration', 'array-reorder', 'float-precision', 'empty-container']);

const ROOT_LABELS = {
  DamageParts: '损伤与装甲',
  DamageEffects: '损伤特效',
  commonWeapons: '武器配置',
  weapon_presets: '武器预设',
  WeaponSlots: '挂架与挂载',
  sensors: '传感器',
  radar: '雷达',
  rwr: '雷达告警',
  irst: '红外搜索跟踪',
  nightVision: '夜视设备',
  commanderView: '车长观瞄',
  cockpit: '座舱',
  gunConvergence: '火炮校准',
  modifications: '改装件',
  VehiclePhys: '车辆物理',
  PhysSys: '物理系统',
  engine: '发动机',
  transmission: '变速箱',
  suspension: '悬挂',
  tracks: '履带',
  ammo: '弹药',
  ammoStowages: '弹药架',
  unitFx: '单位特效',
  attachables: '附加部件',
  MetaParts: '损伤子部件',
  skin: '涂装',
  user_skin: '用户涂装',
  sound: '音效',
  mass: '质量',
  maxFwdSpeed: '最大前进速度',
  maxRevSpeed: '最大倒车速度',
  maxAccel: '最大加速度',
  maxDecel: '最大减速度',
  maxAngSpeed: '最大转向角速度',
  attribute: '属性',
  stabilizerDmPart: '稳定器损伤部件',
  stabilizer: '稳定器',
  Weapon: '武器',
  preset: '预设',
  gunStabilizer: '火炮稳定器',
  bullet: '弹药',
  shell: '炮弹',
  shellCasing: '药筒',
  damage: '伤害',
  damageType: '伤害类型',
  onHit: '命中效果',
  onKill: '击毁效果',
  errExplTime: '引信爆炸时间',
  armorThrough: '穿透后厚度',
  machineGun: '机枪',
  cannon: '机炮',
  rocket: '火箭弹',
  missile: '导弹',
  bomb: '炸弹',
  torpedo: '鱼雷',
  flare: '照明弹/干扰弹',
  countermeasure: '对抗措施',
  smoke: '烟幕',
  charge: '装药',
  guidance: '制导',
  seeker: '导引头',
  fuse: '引信',
  penetration: '穿深',
  velocity: '初速',
  mass: '质量',
  caliber: '口径',
  quantity: '数量',
  tier: '等级',
  value: '价值',
  reqExp: '研发点',
  geCost: '金鹰价格',
  repairCoeff: '维修系数',
  modClass: '改装件类别',
  weaponType: '武器类型',
  weaponPreset: '武器预设',
  maxLoad: '最大载荷',
  maxloadMass: '最大挂载质量',
  pylon: '挂架',
  index: '索引',
  trigger: '触发组',
  shotFreq: '射击频率',
  autoLoader: '自动装弹机',
  salvo: '齐射',
  salvoDelay: '齐射延迟',
  accuracy: '精度',
  spread: '散布',
  ammo: '弹药',
  ammoType: '弹药类型',
  explosiveType: '炸药类型',
  explosiveMass: '装药质量',
  armorPower: '穿甲威力',
  hitPower: '毁伤威力',
  range: '射程',
  maxDistance: '最大距离',
  AttackMaxDistance: '最大攻击距离',
  AttackMaxRadius: '最大攻击半径',
  machLimit: '马赫限制',
  pylonEjectionVel: '挂架投放速度',
  reqModification: '前置改装件',
  iconType: '图标类型',
  order: '顺序',
  image: '图像',
  name: '名称',
  node: '节点',
  emitter: '发射点',
  blk: '配置文件',
  fx: '特效',
  lifetime: '生命周期',
  variableThickness: '可变厚度',
  hidableInXrayViewer: 'X 光视图隐藏',
  armorThickness: '装甲厚度',
  armorClass: '装甲材质',
  armorThrough: '穿透后厚度',
  armorEffectiveThicknessMax: '最大等效厚度',
  cumulativeArmorQuality: '等效装甲系数',
  genericArmorQuality: '通用装甲系数',
  hp: '结构耐久',
  bullets: '弹药数量',
  speedYaw: '水平转速',
  speedPitch: '俯仰速度',
  reload: '装填时间',
  maxFwdSpeed: '最大前进速度',
  maxRevSpeed: '最大倒车速度',
  maxAccel: '最大加速度',
  maxDecel: '最大减速度',
  maxAngSpeed: '最大转向角速度',
};

const HIGHER_IS_BETTER = new Set([
  'armorThickness', 'armorEffectiveThicknessMax', 'cumulativeArmorQuality', 'genericArmorQuality',
  'hp', 'maxFwdSpeed', 'maxRevSpeed', 'maxAccel', 'maxDecel', 'maxAngSpeed', 'bullets',
  'speedYaw', 'speedPitch', 'maxDistance', 'range', 'AttackMaxDistance', 'AttackMaxRadius',
  'machLimit', 'horsePower', 'horse_power_ab', 'horse_power_rb_sb',
]);
const LOWER_IS_BETTER = new Set(['reload', 'reloadTime', 'repairCost', 'spawnCost', 'researchCost']);
const UNIT_BY_FIELD = {
  armorThickness: 'mm', armorThrough: 'mm', armorEffectiveThicknessMax: 'mm',
  maxFwdSpeed: 'km/h', maxRevSpeed: 'km/h', maxAccel: 'm/s²', maxDecel: 'm/s²', maxAngSpeed: '°/s',
  mass: 'kg', bullets: '发', reload: 's', speedYaw: '°/s', speedPitch: '°/s', maxDistance: 'm',
  range: 'm', AttackMaxDistance: 'm', AttackMaxRadius: 'm',
};

function segments(pointer) {
  return pointer.split('/').slice(1).map((part) => part.replaceAll('~1', '/').replaceAll('~0', '~'));
}

function fieldInfo(pointer) {
  const parts = segments(pointer);
  const last = parts.at(-1) ?? '';
  const parent = parts.at(-2) ?? '';
  const labelKey = /^\d+$/.test(last) ? parent : last;
  const label = ROOT_LABELS[labelKey] ?? ROOT_LABELS[last] ?? null;
  const root = parts[0] ?? '';
  const rootLabel = ROOT_LABELS[root] ?? root;
  const index = /^\d+$/.test(last) ? ` #${Number(last) + 1}` : '';
  const segmentLabel = label ?? labelKey ?? last ?? '字段';
  const massContext = /^\/VehiclePhys\/Mass(?:\/|$)|^\/Mass(?:\/|$)/i.test(pointer)
    || (labelKey === 'mass' && /\/damageparts\//i.test(pointer));
  const direction = massContext ? -1 : (HIGHER_IS_BETTER.has(labelKey) ? 1 : LOWER_IS_BETTER.has(labelKey) ? -1 : 0);
  return {
    parts,
    last,
    labelKey,
    label: parts.length <= 1 ? segmentLabel : `${rootLabel} / ${segmentLabel}${index}`,
    unit: UNIT_BY_FIELD[labelKey] ?? '',
    direction,
  };
}

function valueText(value) {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'true（是）' : 'false（否）';
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.length === 0 ? '[]' : JSON.stringify(value);
  if (typeof value === 'object') return Object.keys(value).length === 0 ? '{}' : JSON.stringify(value);
  return String(value);
}

function compactValue(value) {
  if (value === null || typeof value !== 'object') return value;
  const text = JSON.stringify(value);
  if (text.length <= 1200) return value;
  return { kind: Array.isArray(value) ? 'array' : 'object', digest: text.slice(0, 120), truncated: true, preview: text.slice(0, 800) };
}

function verdict(field, oldValue, newValue) {
  if (field.direction === 0) {
    return { direction: 'neutral', interpretation: '原始配置变化，未自动判定强弱。' };
  }
  if (typeof oldValue !== 'number' || typeof newValue !== 'number' || !Number.isFinite(oldValue) || !Number.isFinite(newValue)) {
    return { direction: 'unknown', interpretation: '非数值原始配置变化，未自动判定强弱。' };
  }
  if (Math.abs(oldValue - newValue) < 1e-9) {
    return { direction: 'neutral', interpretation: '数值变化小于判定阈值，标为中性。' };
  }
  const buff = (newValue - oldValue) * field.direction > 0;
  return {
    direction: buff ? 'buff' : 'nerf',
    interpretation: buff ? '数值向有利方向变化，自动标为增强向；非官方结论。' : '数值向不利方向变化，自动标为削弱向；非官方结论。',
  };
}

function officialByMajor(dossier) {
  const map = new Map();
  for (const change of dossier?.changes ?? []) {
    if (!map.has(change.version)) map.set(change.version, change.sourceUrl);
  }
  return map;
}

const summaries = [];
const outputIndex = [];
for (const file of fs.readdirSync(RAW).filter((name) => name.endsWith('.jsonl')).sort()) {
  const vehicleId = file.replace(/\.jsonl$/, '');
  const rawSummary = JSON.parse(fs.readFileSync(path.join(RAW_SUMMARY, `${vehicleId}.json`), 'utf8'));
  const dossierPath = path.join(DOSSIERS, `${vehicleId}.json`);
  const dossier = fs.existsSync(dossierPath) ? JSON.parse(fs.readFileSync(dossierPath, 'utf8')) : null;
  const officialMap = officialByMajor(dossier);
  const lines = fs.readFileSync(path.join(RAW, file), 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line));
  const suppress = { majorBefore217: 0, formatMigration: 0, arrayReorder: 0, floatPrecision: 0, emptyContainer: 0, category: 0 };
  const sameByCommit = new Map();
  const crossByCommit = new Map();

  for (const record of lines) {
    const major = Number(String(record.game_version).split('.')[0]);
    if (major < 2) continue;
    const majorVersion = Number(String(record.game_version).split('.')[1]);
    if (Number.isNaN(majorVersion) || majorVersion < 17) {
      suppress.majorBefore217 += 1;
      continue;
    }
    if (record.noise_flags?.includes('format-migration')) { suppress.formatMigration += 1; continue; }
    if (record.noise_flags?.includes('array-reorder')) { suppress.arrayReorder += 1; continue; }
    if (record.noise_flags?.includes('float-precision')) { suppress.floatPrecision += 1; continue; }
    if (record.noise_flags?.includes('empty-container')) { suppress.emptyContainer += 1; continue; }
    if (!DISPLAY_CATEGORIES.has(record.category)) { suppress.category += 1; continue; }
    const key = record.commit_sha;
    if (record.comparison_type === 'same-channel') {
      if (!sameByCommit.has(key)) sameByCommit.set(key, []);
      sameByCommit.get(key).push(record);
    } else {
      if (!crossByCommit.has(key)) crossByCommit.set(key, []);
      crossByCommit.get(key).push(record);
    }
  }

  const toChange = (record) => {
    const field = fieldInfo(record.field_path);
    const speedValue = (value) => field.labelKey === 'maxRevSpeed' && typeof value === 'number' ? Math.abs(value) : value;
    const oldForComparison = speedValue(record.old_value);
    const newForComparison = speedValue(record.new_value);
    const result = verdict(field, oldForComparison, newForComparison);
    const nestedArmor = record.old_value && typeof record.old_value === 'object'
      ? record.old_value.armorThickness
      : record.new_value && typeof record.new_value === 'object'
        ? record.new_value.armorThickness
        : null;
    if (record.category === 'protection' && typeof nestedArmor === 'number' && nestedArmor > 0) {
      if (record.change_type === 'removed') result.direction = 'nerf';
      else if (record.change_type === 'added') result.direction = 'buff';
    }
    const oldValue = compactValue(record.old_value);
    const newValue = compactValue(record.new_value);
    const asDisplayText = (value) => {
      if (typeof value === 'number' && Number.isFinite(value)) {
        return `${Number.isInteger(value) ? value.toLocaleString('zh-CN') : value}${field.unit ? ` ${field.unit}` : ''}`;
      }
      if (value && typeof value === 'object') return valueSummary(value);
      return valueText(value);
    };
    const oldText = asDisplayText(speedValue(oldValue));
    const newText = asDisplayText(speedValue(newValue));
    const semantic = interpretChange({
      fieldPath: record.field_path,
      fieldKey: field.labelKey,
      fieldLabel: field.label,
      unit: field.unit,
      changeType: record.change_type,
      oldValue: oldForComparison,
      newValue: newForComparison,
      oldText,
      newText,
      direction: result.direction,
      category: record.category,
    });
    return {
      fieldPath: record.field_path,
      fieldLabel: field.label,
      fieldKey: field.labelKey,
      unit: field.unit,
      changeType: record.change_type,
      oldValue,
      newValue,
      oldText,
      newText,
      category: record.category,
      categoryLabel: CATEGORY_LABELS[record.category] ?? record.category,
      subcategory: record.subcategory,
      direction: result.direction,
      focus: classifyFocus({ fieldPath: record.field_path, fieldKey: field.labelKey, fieldLabel: field.label, category: record.category }),
      interpretation: semantic.interpretation,
      impact: semantic.impact,
      deltaText: semantic.delta,
      classificationStatus: record.classification_status,
      noiseFlags: record.noise_flags ?? [],
      sourceUrl: record.source_url,
    };
  };

  const countCategories = (records) => {
    const counts = {};
    for (const record of records) counts[record.category] = (counts[record.category] ?? 0) + 1;
    return counts;
  };

  const commits = [...(sameByCommit.size ? sameByCommit : crossByCommit).entries()].map(([sha, records]) => {
    const first = records[0];
    return {
      commitSha: sha,
      version: first.game_version,
      previousVersion: first.previous_game_version,
      date: first.commit_date,
      channel: first.release_channel,
      previousChannel: first.previous_release_channel,
      comparisonType: first.comparison_type,
      fallbackCrossChannel: sameByCommit.size === 0,
      sourceUrl: first.source_url,
      previousSourceUrl: first.previous_source_url,
      officialSourceUrl: officialMap.get(first.game_version.split('.').slice(0, 2).join('.')) ?? null,
      changeCount: records.length,
      categories: countCategories(records),
      changes: records.map(toChange),
    };
  }).sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const transitions = [...crossByCommit.entries()].map(([sha, records]) => {
    const first = records[0];
    return {
      commitSha: sha,
      version: first.game_version,
      previousVersion: first.previous_game_version,
      date: first.commit_date,
      channel: first.release_channel,
      previousChannel: first.previous_release_channel,
      comparisonType: 'cross-channel',
      sourceUrl: first.source_url,
      changeCount: records.length,
      categories: countCategories(records),
    };
  }).sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const totalDisplay = commits.reduce((sum, commit) => sum + commit.changeCount, 0);
  const displayedRecords = commits.flatMap((commit) => commit.changes);
  const displayedCategories = {};
  for (const change of displayedRecords) {
    displayedCategories[change.category] = (displayedCategories[change.category] ?? 0) + 1;
  }
  const config = {
    vehicleId,
    generatedAt: new Date().toISOString(),
    source: 'War-Thunder-Datamine',
    sourcePath: rawSummary.path,
    coverage: {
      commitsTotal: rawSummary.commitsTotal,
      commitsProcessed: rawSummary.commitsProcessed,
      baselineCommits: rawSummary.baselineCommits,
      missingBlob: rawSummary.commitsMissingBlob,
      notCached: rawSummary.commitsNotCached,
      parseFailed: rawSummary.commitsParseFailed,
      rawChanges: rawSummary.changesTotal,
      sameChannelChanges: rawSummary.sameChannelChanges,
      crossChannelChanges: rawSummary.crossChannelChanges,
      displayChanges: totalDisplay,
      suppressed: suppress,
      categories: rawSummary.changesByCategory,
      displayedCategories,
      channels: rawSummary.channels,
      formatMigrations: rawSummary.formatMigrations,
      firstVersion: rawSummary.firstVersion,
      lastVersion: rawSummary.lastVersion,
      firstDisplayVersion: commits.length ? commits.at(-1).version : null,
      lastDisplayVersion: commits.length ? commits[0].version : null,
      firstCommit: rawSummary.firstCommit,
      lastCommit: rawSummary.lastCommit,
    },
    commits,
    transitions,
    totals: {
      commits: commits.length,
      changes: totalDisplay,
      categories: displayedCategories,
    },
  };
  fs.writeFileSync(path.join(OUT, `${vehicleId}.json`), `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  summaries.push({
    vehicleId,
    commits: commits.length,
    changes: totalDisplay,
    transitions: transitions.length,
    rawChanges: rawSummary.changesTotal,
    suppressed: suppress,
    categories: config.totals.categories,
  });
  outputIndex.push({
    vehicleId,
    commits: commits.length,
    changes: totalDisplay,
    transitions: transitions.length,
    categories: config.totals.categories,
  });
  console.log(vehicleId, { commits: commits.length, changes: totalDisplay, transitions: transitions.length });
}

fs.writeFileSync(
  path.join(OUT, 'index.json'),
  `${JSON.stringify({ generatedAt: new Date().toISOString(), vehicles: outputIndex }, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(
  path.join(ROOT, 'data', 'history', 'standard-summary.json'),
  `${JSON.stringify({
    generatedAt: new Date().toISOString(),
    vehicles: summaries.length,
    commits: summaries.reduce((sum, item) => sum + item.commits, 0),
    changes: summaries.reduce((sum, item) => sum + item.changes, 0),
    rawChanges: summaries.reduce((sum, item) => sum + item.rawChanges, 0),
    summaries,
  }, null, 2)}\n`,
  'utf8',
);
console.log('DONE', {
  vehicles: summaries.length,
  changes: summaries.reduce((sum, item) => sum + item.changes, 0),
  raw: summaries.reduce((sum, item) => sum + item.rawChanges, 0),
});
