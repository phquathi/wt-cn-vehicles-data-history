#!/usr/bin/env node
/** Label/unit/priority pass for the current shared-weapon facts. */
import fs from 'node:fs';
import path from 'node:path';

const LABELS = {
  shotFreq: '射击频率', reloadTime: '装填时间', bullets: '弹药数', bulletsCluster: '集束数量',
  bulletsCartridge: '弹链/弹仓', caliber: '口径', speed: '弹速', maxDistance: '最大距离',
  mass: '质量', explosiveMass: '装药质量', explosiveType: '装药类型', armorPower: '穿甲威力',
  penetration: '穿深', damage: '伤害', overload: '过载限制', maxG: '最大过载', gLimit: '过载限制',
  guidance: '制导方式', seeker: '导引头', warhead: '战斗部', thrust: '推力', burnTime: '燃烧时间',
  maxSpeed: '最大速度', mach: '马赫', range: '射程', launchRange: '发射距离', lockAngle: '锁定角',
  foV: '视场', drag: '阻力', stabilityCaliberToArmorThreshold: '口径/装甲稳定阈值',
  stabilityReductionAfterPenetration: '穿透后稳定衰减', demarrePenetrationK: '德马尔穿深系数',
  demarreSpeedPow: '德马尔速度指数', demarreCaliberPow: '德马尔口径指数',
  shutterDamage: '破片伤害', shutterArmorPower: '破片穿深', shutterDamageRadius: '破片半径',
  damageType: '伤害类型', cueing: '引导', boost: '助推', booster: '助推器', motor: '发动机',
  maxAcceleration: '最大加速度', maxTurnRate: '最大转向率', maxAngle: '最大角度',
  loadFactorMax: '最大过载', reqAccelMax: '最大需用过载', finsLatAccel: '舵面侧向加速度',
  maxDeltaAngle: '最大离轴角', machMax: '最大马赫', endSpeed: '末速', force: '推力',
  timeFire: '燃烧时间', timeLife: '制导寿命', rangeMax: '最大射程', minDistance: '最小距离',
  warheadMass: '战斗部质量', guidanceType: '制导类型', lockDistance: '锁定距离',
  CxK: '阻力系数', wingAreaMult: '翼面积系数',
};
const UNITS = {
  shotFreq: '发/s', reloadTime: 's', bullets: '发', bulletsCluster: '发', bulletsCartridge: '发',
  caliber: 'mm', speed: 'm/s', maxDistance: 'm', range: 'm', launchRange: 'm',
  mass: 'kg', explosiveMass: 'kg', armorPower: 'mm', penetration: 'mm', damage: '',
  overload: 'G', maxG: 'G', gLimit: 'G', maxSpeed: 'm/s', mach: 'Mach',
  thrust: '', burnTime: 's', lockAngle: '°', foV: '°', drag: '',
  loadFactorMax: 'G', reqAccelMax: 'G', finsLatAccel: 'G', maxDeltaAngle: 'rad',
  machMax: 'Mach', endSpeed: 'm/s', force: '', timeFire: 's', timeLife: 's',
  rangeMax: 'm', minDistance: 'm', warheadMass: 'kg', lockDistance: 'm',
};
const PRIORITY = [
  'reloadTime', 'shotFreq', 'bullets', 'caliber', 'speed', 'maxDistance', 'range',
  'overload', 'loadFactorMax', 'maxG', 'gLimit', 'reqAccelMax', 'finsLatAccel',
  'guidance', 'guidanceType', 'seeker', 'warhead', 'warheadMass', 'explosiveMass',
  'armorPower', 'penetration', 'mass', 'maxSpeed', 'machMax', 'endSpeed', 'thrust', 'force',
  'burnTime', 'timeFire', 'timeLife', 'launchRange', 'lockDistance', 'lockAngle', 'foV',
  'damage', 'burst', 'salvo', 'dispersion',
];
const rank = (name) => {
  const index = PRIORITY.indexOf(name);
  return index === -1 ? 999 : index;
};
const unitFor = (name, value) => {
  if (name === 'caliber' && typeof value === 'number' && value > 0 && value < 1) return 'mm';
  return UNITS[name] ?? '';
};
const displayValue = (name, value) => {
  if (name === 'bullets' && typeof value === 'number' && value < 0) return '默认/不限';
  if (typeof value !== 'number') return String(value);
  if (name === 'caliber' && value > 0 && value < 1) return `${(value * 1000).toFixed(1)} mm`;
  const unit = unitFor(name, value);
  return `${Number.isInteger(value) ? value : Number(value.toFixed(4))}${unit ? ` ${unit}` : ''}`;
};

const dir = 'public/data/history';
let files = 0;
for (const name of fs.readdirSync(dir).filter((x) => x.endsWith('.json') && !['index.json', 'field-glossary.json'].includes(x))) {
  const target = path.join(dir, name);
  const config = JSON.parse(fs.readFileSync(target, 'utf8'));
  if (!Array.isArray(config.sharedWeapons)) continue;
  for (const file of config.sharedWeapons) {
    const seen = new Set();
    const fields = [];
    for (const field of file.fields) {
      if (seen.has(field.path)) continue;
      seen.add(field.path);
      const rawLabel = field.key ?? field.label;
      const label = LABELS[rawLabel] ?? rawLabel;
      fields.push({ ...field, key: rawLabel, label, displayValue: displayValue(rawLabel, field.value), unit: unitFor(rawLabel, field.value) });
    }
    const shot = fields.find((field) => field.label === '射击频率' && typeof field.value === 'number' && field.value > 0);
    const missileLike = /rocket|missile|atgm/i.test(`${file.name} ${file.path}`);
    if (shot && !missileLike && !fields.some((field) => field.path === 'reloadTime')) {
      fields.push({
        path: 'reloadTime',
        key: 'reloadTime',
        label: '装填时间',
        value: Number((1 / shot.value).toFixed(3)),
        type: 'number',
        displayValue: `${(1 / shot.value).toFixed(2)} s`,
        unit: 's',
        derived: true,
      });
    }
    fields.sort((a, b) => rank(a.key) - rank(b.key) || a.label.localeCompare(b.label));
    file.fields = fields.slice(0, missileLike ? 40 : 18);
  }
  const fileScore = (file) => {
    const name = file.name.toLowerCase();
    if (/cannon/.test(name)) return 100;
    if (/missile|rocket|atgm/.test(name)) return 90;
    if (/launcher|gun/.test(name)) return 60;
    if (/machinegun/.test(name)) return 10;
    return 20;
  };
  config.sharedWeapons = config.sharedWeapons
    .filter((file) => file.fields.length > 0)
    .sort((a, b) => fileScore(b) - fileScore(a) || b.fields.length - a.fields.length);
  fs.writeFileSync(target, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  files += 1;
}
console.log({ files });
