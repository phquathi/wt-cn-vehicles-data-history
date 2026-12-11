#!/usr/bin/env node
/** Targeted PL-12 / PL-12A shared-weapon history, with explicit paths and sources. */
import fs from 'node:fs';
import path from 'node:path';
import { diffValues } from './lib/diff.mjs';
import { classifyCommit } from './lib/channels.mjs';

const paths = [
  'aces.vromfs.bin_u/gamedata/weapons/rocketguns/cn_pl12.blkx',
  'aces.vromfs.bin_u/gamedata/weapons/rocketguns/cn_pl12a.blkx',
];
const facts = JSON.parse(fs.readFileSync('data/history/shared/weapons-current/facts.json', 'utf8'));
const important = /loadfactor|reqaccel|finslataccel|maxdistance|rangemax|maxspeed|endspeed|machmax|^mass$|warhead|explosive|guidance|seeker|lock|thrust|^force$|timefire|timelife|caliber|damage|armorpower|penetration|drag|cxk/i;
const labels = {
  loadFactorMax: '最大过载', reqAccelMax: '最大需用过载', finsLatAccel: '舵面侧向加速度',
  maxDistance: '最大距离', rangeMax: '最大射程', maxSpeed: '最大速度', endSpeed: '末速',
  machMax: '最大马赫', mass: '质量', warheadMass: '战斗部质量', explosiveMass: '装药质量',
  guidanceType: '制导类型', guidance: '制导', lockDistance: '锁定距离', lockAngleMax: '锁定角',
  thrust: '推力', force: '推力', timeFire: '燃烧时间', timeLife: '制导寿命', caliber: '口径',
  damage: '伤害', armorPower: '穿甲威力', penetration: '穿深', dragCx: '阻力系数', CxK: '阻力系数',
  guidanceAutopilot: '制导自动驾驶仪', shatterDamage: '破片伤害', explosiveType: '装药类型',
  rendinstDamageRadius: '环境毁伤半径', useStartSpeed: '使用初速', timeFire1: '二级燃烧时间',
  force1: '二级推力', afterLaunchSpeedUp: '发射后增速', lockAfterLaunch: '发射后锁定',
  uncageBeforeLaunch: '发射前解锁', baseIndSpeed: '基准指示速度', breakLockMaxTime: '断锁保持时间',
  wingAreaMult: '翼面积系数', maxDeltaAngle: '最大离轴角', startSpeed: '初速',
  stabilityCaliberToArmorThreshold: '口径/装甲稳定阈值', stabilityReductionAfterPenetration: '穿透后稳定衰减',
};
const valueText = (value) => {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'object') return Array.isArray(value) ? `数组（${value.length} 项）` : `对象（${Object.keys(value).length} 个键）`;
  return String(value);
};

const vehiclesFor = (filePath) => {
  const rows = facts.files.filter((row) => row.path === filePath && row.status === 200);
  return [...new Set(rows.flatMap((row) => row.vehicles))];
};

for (const filePath of paths) {
  const commitFile = `research/pw/${path.basename(filePath)}-commits.json`;
  if (!fs.existsSync(commitFile)) continue;
  const commits = JSON.parse(fs.readFileSync(commitFile, 'utf8')).slice().reverse();
  const dir = `data/history/shared/weapons/pl12/${path.basename(filePath, '.blkx')}`;
  fs.mkdirSync(`${dir}/cache`, { recursive: true });
  const snapshots = [];
  for (const commit of commits) {
    const version = commit.commit.message.match(/\d+\.\d+\.\d+\.\d+/)?.[0] ?? null;
    const date = commit.commit.committer.date;
    const cache = `${dir}/cache/${commit.sha}.json`;
    if (!fs.existsSync(cache)) {
      const url = `https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/${commit.sha}/${filePath}`;
      const response = await fetch(url, { headers: { 'User-Agent': 'wt-cn-pl12' } });
      if (!response.ok) continue;
      fs.writeFileSync(cache, await response.text());
    }
    snapshots.push({ sha: commit.sha, version, date, data: JSON.parse(fs.readFileSync(cache, 'utf8')) });
  }
  const changes = [];
  for (let index = 1; index < snapshots.length; index += 1) {
    const from = snapshots[index - 1];
    const to = snapshots[index];
    const channel = classifyCommit(to.version, to.date);
    if (!channel.version) continue;
    const previous = classifyCommit(from.version, from.date);
    const cross = channel.channel !== previous.channel;
    if (cross) continue;
    for (const change of diffValues(from.data, to.data)) {
      const leaf = String(change.path).split(/[./]/).filter(Boolean).at(-1) ?? '';
      if (!important.test(leaf)) continue;
      changes.push({
        fieldPath: change.path,
        fieldKey: leaf,
        label: labels[leaf] ?? leaf,
        changeType: change.change_type,
        oldValue: change.old_value,
        newValue: change.new_value,
        oldText: valueText(change.old_value),
        newText: valueText(change.new_value),
        version: to.version,
        previousVersion: from.version,
        date: to.date,
        channel: channel.channel,
        previousChannel: previous.channel,
        commitSha: to.sha,
        sourceUrl: `https://github.com/gszabi99/War-Thunder-Datamine/commit/${to.sha}`,
        rawUrl: `https://raw.githubusercontent.com/gszabi99/War-Thunder-Datamine/${to.sha}/${filePath}`,
      });
    }
  }
  const byCommit = new Map();
  for (const change of changes) {
    if (!byCommit.has(change.commitSha)) byCommit.set(change.commitSha, []);
    byCommit.get(change.commitSha).push(change);
  }
  const commitsOut = [...byCommit.entries()].map(([sha, rows]) => {
    const first = rows[0];
    return {
      commitSha: sha,
      version: first.version,
      previousVersion: first.previousVersion,
      date: first.date,
      channel: first.channel,
      previousChannel: first.previousChannel,
      comparisonType: 'same-channel',
      sourceUrl: first.sourceUrl,
      previousSourceUrl: null,
      officialSourceUrl: null,
      changeCount: rows.length,
      categories: { weapons: rows.length },
      dependencyType: 'shared-weapon',
      dependencyPath: filePath,
      mappingNote: '按当前载具引用映射；PL-12/PL-12A 文件为共享武器历史。',
      changes: rows.slice(0, 20).map((row) => ({
        fieldPath: row.fieldPath,
        fieldLabel: row.label,
        fieldKey: row.fieldKey,
        unit: '',
        changeType: row.changeType,
        oldText: row.oldText,
        newText: row.newText,
        category: 'weapons',
        categoryLabel: '武器与弹药',
        subcategory: 'shared-weapon',
        focus: 'weapon',
        direction: 'neutral',
        impact: row.changeType === 'modified' ? '数值调整' : '结构变化',
        deltaText: row.changeType === 'modified' ? `${row.oldText} → ${row.newText}` : row.changeType === 'added' ? '新增配置' : '移除配置',
        aiMeaning: `PL-12/PL-12A 导弹参数（${row.label}）。`,
        aiChange: `本次由 ${row.oldText} 变为 ${row.newText}。`,
        aiEffect: '来自共享 PL-12/PL-12A 武器文件；实际表现取决于挂载、目标与发射条件。',
        aiDirection: '',
        aiConfidence: 'medium',
        interpretation: `PL-12/PL-12A 共享武器文件中的${row.label}由 ${row.oldText} 变为 ${row.newText}；具体表现取决于挂载与发射条件。`,
        classificationStatus: 'derived',
        noiseFlags: [],
        sourceUrl: row.rawUrl,
        derivedFrom: ['shared-weapon', 'pl12'],
      })),
    };
  });
  for (const vehicleId of vehiclesFor(filePath)) {
    const file = `public/data/history/${vehicleId}.json`;
    if (!fs.existsSync(file)) continue;
    const config = JSON.parse(fs.readFileSync(file, 'utf8'));
    config.sharedWeaponsHistory = (config.sharedWeaponsHistory ?? []).filter((row) => row.dependencyPath !== filePath);
    const existing = new Set((config.sharedWeaponsHistory ?? []).map((row) => `${row.dependencyPath}|${row.commitSha}`));
    const unique = commitsOut.filter((row) => !existing.has(`${row.dependencyPath}|${row.commitSha}`));
    config.sharedWeaponsHistory = [...(config.sharedWeaponsHistory ?? []), ...unique].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    config.sharedWeaponsTotals = {
      files: new Set(config.sharedWeaponsHistory.map((row) => row.dependencyPath)).size,
      commits: config.sharedWeaponsHistory.length,
      changes: config.sharedWeaponsHistory.reduce((sum, row) => sum + row.changeCount, 0),
    };
    fs.writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  }
  fs.mkdirSync('data/history/shared/weapons/pl12', { recursive: true });
  fs.writeFileSync(`data/history/shared/weapons/pl12/${path.basename(filePath, '.blkx')}.json`, JSON.stringify({
    path: filePath,
    commits: commitsOut,
    rawChanges: changes.length,
    vehicles: vehiclesFor(filePath),
  }, null, 2));
  console.log(filePath, { snapshots: snapshots.length, changes: changes.length, commits: commitsOut.length, vehicles: vehiclesFor(filePath) });
}
