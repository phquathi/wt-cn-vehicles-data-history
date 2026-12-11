const fs = require('fs');
const path = require('path');
const base = 'D:/DeepSeek-harness/wt-cn-vehicles-page/data/history/field-glossary';
const input = JSON.parse(fs.readFileSync(path.join(base, 'input/chunk-04.json'), 'utf8'));

// merge manual parts, rejecting duplicate ids across parts
const manual = {};
for (const f of ['p1-04.cjs','p2-04.cjs','p3-04.cjs','p4-04.cjs','p5-04.cjs','p6-04.cjs','p7-04.cjs']) {
  const part = require(path.join(__dirname, f));
  for (const [id, val] of Object.entries(part)) {
    if (manual[id]) throw new Error('duplicate manual id: ' + id);
    manual[id] = val;
  }
}
// root-level fields were authored with a bare key in some parts
for (const field of input.fields) {
  if (!manual[field.id] && field.root === field.key && manual[field.key]) manual[field.id] = manual[field.key];
}

const cjk = s => (s.match(/[\u4e00-\u9fff]/g) || []).length;
const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };

function engineCoeff(field) {
  const m = field.key.match(/^(ThrAftMaxCoeff|ThrustMaxCoeff|TorqueMaxCoeff|TrqAftMaxCoeff)_(\d+)_(\d+)$/);
  if (!m) return null;
  const term = {ThrAftMaxCoeff:'加力推力', TrqAftMaxCoeff:'加力扭矩', ThrustMaxCoeff:'最大推力', TorqueMaxCoeff:'最大扭矩'}[m[1]];
  const a = m[2], b = m[3];
  const plainVariants = [
    `发动机二维特性表中第 ${a}-${b} 档的${term}系数。`,
    `发动机特性表第 ${a}-${b} 个速度与高度组合对应的${term}系数。`,
    `发动机推力表第 ${a}-${b} 个采样格点的${term}系数。`
  ];
  const effectVariants = [
    `第 ${a}-${b} 档的取值会改变该工况的推力与扭矩估算，进而影响加速和爬升，实际效果受整机状态影响。`,
    `该档位（${a}-${b}）参与动力特性表的插值，调整后对应工况的输出会变化，具体表现需结合整机判断。`,
    `改动会影响 ${a}-${b} 档对应的动力建模，实际操控与性能还取决于载具配置。`,
    `作为二维特性表的 ${a}-${b} 格点，其变化会牵动相邻工况的插值结果，具体表现取决于整机。`,
    `调整 ${a}-${b} 档系数会改变该速度与高度组合下的动力输出估算，实际手感需结合载具判断。`,
    `该系数对应推力表的 ${a}-${b} 档，变化会影响该档位的动力建模，具体效果受整机配置影响。`
  ];
  const h = hash(field.id);
  return [term + '系数' + a + '-' + b, plainVariants[h % 3], effectVariants[(h >>> 1) % 6], 'mobility', 'medium'];
}

function thrustAxis(field) {
  const m = field.key.match(/^(Altitude|Velocity)_(\d+)$/);
  if (!m || !['EngineType0','Engine0'].includes(field.root)) return null;
  const isAlt = m[1] === 'Altitude';
  const n = m[2];
  return [
    isAlt ? `推力高度点${n}` : `推力速度点${n}`,
    isAlt ? `发动机推力特性表中的第 ${n} 个高度采样点。` : `发动机推力特性表中的第 ${n} 个速度采样点。`,
    isAlt ? `改动会移动该高度采样点的适用区间，具体动力表现取决于整机配置。` : `改动会移动该速度采样点的适用区间，具体动力表现取决于整机配置。`,
    'mobility', 'medium'
  ];
}

function throttleAuto(field) {
  const m = field.key.match(/^ThrottleRPMAuto(\d+)(\[\])?$/);
  if (!m || !['EngineType0','Engine0','Engine1'].includes(field.root)) return null;
  const n = m[1];
  return [
    `自动油门转速${n}`,
    `自动油门第 ${n} 组油门与转速对应表。`,
    `改动会改变自动油门的目标转速映射，具体表现取决于动力与飞控配置。`,
    'mobility', 'medium'
  ];
}

function aeroNumbered(field) {
  if (field.root !== 'Aerodynamics') return null;
  let m;
  if ((m = field.key.match(/^MachCrit(\d+)$/))) {
    return [`临界马赫${m[1]}`, `气动极曲线第 ${m[1]} 个临界马赫数分段点。`,
      `改动会移动该马赫段的升阻或俯仰转折位置，实际表现取决于整机气动。`, 'aerodynamics', 'medium'];
  }
  if ((m = field.key.match(/^MultLimit(\d+)$/))) {
    return [`极曲线限幅${m[1]}`, `气动极曲线第 ${m[1]} 段的限幅值。`,
      `改动会改变该段极曲线的范围，实际气动响应仍取决于整机。`, 'aerodynamics', 'medium'];
  }
  if ((m = field.key.match(/^MultLineCoeff(\d+)$/))) {
    return [`极曲线线性系数${m[1]}`, `气动极曲线第 ${m[1]} 段线性系数。`,
      `改动会改变该段升阻曲线的走势，具体影响取决于气动布局。`, 'aerodynamics', 'medium'];
  }
  if ((m = field.key.match(/^MultMachMax(\d+)$/))) {
    return [`马赫倍率上限${m[1]}`, `气动极曲线第 ${m[1]} 个马赫倍率上限。`,
      `改动会影响该马赫段的极曲线幅值，具体表现取决于整机气动。`, 'aerodynamics', 'medium'];
  }
  if ((m = field.key.match(/^SensitivityMultiplier(\d)(\[\])?$/))) {
    return [`灵敏度倍率${m[1]}`, `第 ${m[1]} 组操纵面灵敏度倍率表。`,
      `调整会缩放该组操纵面的响应，实际手感取决于飞控与气动。`, 'aerodynamics', 'medium'];
  }
  if ((m = field.key.match(/^AnglesMultiplierPitch2D(\d+)(\[\])?$/))) {
    return [`俯仰二维倍率${m[1]}`, `俯仰操纵面第 ${m[1]} 组二维偏转倍率表。`,
      `改动会改变该组状态下的俯仰偏转量，具体手感取决于飞控。`, 'aerodynamics', 'medium'];
  }
  if ((m = field.key.match(/^ClToCmByMach(\d*)(\[\])?$/))) {
    const n = m[1];
    return [n ? `俯仰力矩马赫表${n}` : '俯仰力矩马赫表',
      n ? `第 ${n} 组俯仰力矩系数随马赫数变化的分段表。` : `俯仰力矩系数随马赫数变化的分段表。`,
      `改动会改变跨声速俯仰力矩响应，实际手感取决于整机气动。`, 'aerodynamics', 'medium'];
  }
  return null;
}

const damagePhrases = [
  ['optic_turret','炮塔光学设备'], ['optic_body','车体光学设备'],
  ['ex_armor_body_l','车体左侧附加装甲'], ['ex_armor_body_r','车体右侧附加装甲'],
  ['ex_skirt_composite_armor','侧裙复合装甲'], ['composite_armor_hull','车体复合装甲'],
  ['ex_armor_turret_r','炮塔右侧附加装甲'], ['ex_armor_turret','炮塔附加装甲'],
  ['ex_armor_body','车体附加装甲'], ['ex_armor_l','左侧附加装甲'], ['ex_armor_r','右侧附加装甲'],
  ['ex_era_hull','车体反应装甲'], ['ex_decor_r','右侧装饰件'], ['turret_hydraulics','炮塔液压'],
  ['cockpit_control','座舱操纵'], ['power_system','动力系统'], ['body_shield','车体护盾'],
  ['gun_barrel','炮管'], ['gun_mask','炮盾'], ['engine_shaft','发动机轴'],
  ['propeller_shaft','螺旋桨轴'], ['superstructure','上层结构'], ['turret_back','炮塔后部'],
  ['turret_side','炮塔侧面'], ['airbrake','减速板'], ['wingcontrol','机翼操纵面'],
  ['additional_armor','附加装甲'], ['armor','装甲'], ['steel','钢制'], ['dural','硬铝']
];
const damageTokens = {
  turret:'炮塔', hull:'车体', body:'车体', wing:'机翼', gear:'起落架', flap:'襟翼', spar:'翼梁',
  cover:'盖板', cannon:'机炮', mgun:'机枪', gunner:'炮手', radar:'雷达', optic:'光学设备',
  oil:'油路', fuse:'引信', gun:'火炮', barrel:'炮管', mask:'炮盾', power:'动力', system:'系统',
  engine:'发动机', rudder:'方向舵', tank:'油箱', pilot:'飞行员', radiator:'散热器', track:'履带',
  wheel:'车轮', ammo:'弹药', charges:'药包', shells:'炮弹', skirt:'侧裙', cockpit:'座舱',
  side:'侧面', front:'前部', back:'后部', top:'顶部', bottom:'底部', left:'左侧', right:'右侧',
  l:'左', r:'右', c:'中央', armor:'装甲材质', steel:'钢制', water:'水箱', fuel:'燃油'
};

function translateDamage(key) {
  let s = key.replace(/_dm$/, '').replace(/([a-z])(\d)/g, '$1_$2');
  const air = s.match(/^airbrake_([lr])_(\d+)$/);
  if (air) return (air[1] === 'l' ? '左' : '右') + '减速板' + air[2];
  const lr = s.match(/^(.*?)_(\d+)([lr])$/);
  if (lr) {
    const base = translateDamage(lr[1] + '_dm');
    return (lr[3] === 'l' ? '左' : '右') + base + lr[2];
  }
  const side = s.match(/^(.*)_([lr])$/);
  if (side) {
    const base = translateDamage(side[1] + '_dm');
    return (side[2] === 'l' ? '左' : '右') + base;
  }
  let marked = s;
  for (const [pat, zh] of damagePhrases) {
    if (marked === pat) return zh;
    if (marked.startsWith(pat + '_')) marked = marked.replace(pat, '§' + zh + '§');
  }
  let out = '';
  for (const p of marked.split('_')) {
    if (!p) continue;
    if (p.startsWith('§') && p.endsWith('§')) { out += p.slice(1, -1); continue; }
    if (/^\d+$/.test(p)) { out += p; continue; }
    out += damageTokens[p] || p;
  }
  return out.replace(/§/g, '');
}

function damagePart(field) {
  if (field.root !== 'DamageParts' || !/_dm$/.test(field.key)) return null;
  const display = translateDamage(field.key);
  const h = hash(field.id);
  const effectVariants = [
    `用于定义该部件的受击归属与损伤传递，通常不直接代表装甲厚度或强度。`,
    `增删该条目会改变损伤模型对该部件的跟踪方式，实际防护仍取决于装甲配置。`,
    `属于损伤结构条目变化，可能影响命中判定与损伤归属，具体效果需结合装甲数据。`
  ];
  return [display + '损伤件', `损伤模型中${display}的部件条目。`, effectVariants[h % 3], 'armor', 'medium'];
}

function autoEntry(field) {
  return engineCoeff(field) || thrustAxis(field) || throttleAuto(field) || aeroNumbered(field) || damagePart(field);
}

const entries = [];
const missing = [], bad = [], autoIds = [];
for (const field of input.fields) {
  let e = manual[field.id];
  if (!e) {
    e = autoEntry(field);
    if (e) autoIds.push(field.id);
  }
  if (!e) { missing.push(field.id); continue; }
  const [label, plain, effect, impactKind, confidence] = e;
  const entry = {id: field.id, label, plain, effect, impactKind, confidence};
  for (const k of ['label','plain','effect','impactKind','confidence']) {
    if (typeof entry[k] !== 'string' || !entry[k].trim()) bad.push(field.id + ' empty ' + k);
  }
  const n = cjk(label);
  if (n < 4 || n > 12) bad.push(field.id + ' label-cjk=' + n + ' ' + label);
  if (!['armor','firepower','mobility','sensor','aerodynamics','structure','reference','visual','progression','unknown'].includes(impactKind)) bad.push(field.id + ' bad kind ' + impactKind);
  if (!['high','medium','low'].includes(confidence)) bad.push(field.id + ' bad conf ' + confidence);
  entries.push(entry);
}
console.log(JSON.stringify({input: input.fields.length, manual: Object.keys(manual).length, auto: autoIds.length, entries: entries.length, missing, bad}, null, 2));
if (missing.length || bad.length) process.exit(1);
const out = {chunk: input.chunk, entries};
fs.writeFileSync(path.join(base, 'output/chunk-04.json'), JSON.stringify(out, null, 2) + '\n');
console.log('written', entries.length);
