import fs from 'node:fs';

const BASE = 'data/history/field-glossary';
const input = JSON.parse(fs.readFileSync(`${BASE}/input/chunk-01.json`, 'utf8'));
const fields = input.fields;

// ---------- load authored data ----------
const authored = new Map();
for (const f of fs.readdirSync(`${BASE}/tmp`).filter(n => /^g1-data-\d+\.txt$/.test(n))) {
  const text = fs.readFileSync(`${BASE}/tmp/${f}`, 'utf8');
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const parts = line.split('§').map(s => s.trim());
    if (parts.length !== 6) throw new Error(`bad line (${parts.length}): ${line}`);
    const [id, label, plain, effect, kind, conf] = parts;
    if (authored.has(id)) throw new Error(`duplicate authored id: ${id}`);
    if (!id || !label || !plain || !effect) throw new Error(`empty field: ${line}`);
    authored.set(id, { id, label, plain, effect, impactKind: kind, confidence: conf });
  }
}

const KINDS = new Set(['armor', 'firepower', 'mobility', 'sensor', 'aerodynamics', 'structure', 'reference', 'visual', 'progression', 'unknown']);
const CONFS = new Set(['high', 'medium', 'low']);

// ---------- part name translation ----------
const DIR = { l: '左', r: '右', left: '左', right: '右' };
const WORDS = {
  cockpit: '座舱', control: '操纵', electronic: '电子', equipment: '设备', autoloader: '自动装弹机',
  propeller: '螺旋桨', shaft: '轴', engine: '发动机', gun: '火炮', barrel: '炮管', mask: '防盾',
  optic: '观瞄', turret: '炮塔', body: '车体', armor: '装甲', era: '反应装甲', skirt: '裙板',
  composite: '复合', decor: '装饰件', wing: '机翼', wing1: '翼段', spar: '翼梁', flap: '襟翼',
  aileron: '副翼', airbrake: '减速板', elevator: '升降舵', rudder: '方向舵', fin: '垂尾',
  fuse: '机身', slat: '缝翼', flaperon: '襟副翼', oil: '滑油', water: '冷却水', tank: '油箱',
  cannon: '机炮', mgun: '机枪', radar: '雷达', pilot: '飞行员', gunner: '乘员', bomb: '炸弹',
  cover: '盖板', stab: '稳定器', transmission: '传动', gear: '起落架',
};
const NUM = { 0: '0', 1: '1', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9' };

function cnPart(base) {
  // turret_08_side etc.
  let m = base.match(/^turret_(\d+)_(side|bottom|top|front|back)$/);
  if (m) {
    const face = { side: '侧面', bottom: '底面', top: '顶面', front: '前部', back: '后部' }[m[2]];
    return `炮塔${m[1]}${face}`;
  }
  m = base.match(/^ex_skirt_composite_armor_(\d+)$/);
  if (m) return `裙板复合装甲${m[1]}`;
  m = base.match(/^ex_era_hull_(\d+)$/);
  if (m) return `车体反应装甲${m[1]}`;
  m = base.match(/^ex_armor_body_([lr])_(\d+)$/);
  if (m) return `车体${DIR[m[1]]}装甲${m[2]}`;
  m = base.match(/^ex_armor_body_(\d+)$/);
  if (m) return `车体外挂装甲${m[1]}`;
  m = base.match(/^ex_armor_turret_(\d+)$/);
  if (m) return `炮塔外挂装甲${m[1]}`;
  m = base.match(/^ex_armor_([lr])_(\d+)$/);
  if (m) return `${DIR[m[1]]}外挂装甲${m[2]}`;
  m = base.match(/^ex_armor_(\d+)$/);
  if (m) return `外挂装甲${m[1]}`;
  m = base.match(/^airbrake1_([lr])(\d+)$/);
  if (m) return `${DIR[m[1]]}减速板${m[2]}`;
  m = base.match(/^airbrake_([lr])(\d+)$/);
  if (m) return `${DIR[m[1]]}减速板${m[2]}`;
  m = base.match(/^gear_([clr])$/);
  if (m) return { c: '中央起落架', l: '左起落架', r: '右起落架' }[m[1]];

  let rawTokens = base.split('_').filter(Boolean);
  let dir = '';
  if (rawTokens.length > 1 && DIR[rawTokens[rawTokens.length - 1]]) dir = DIR[rawTokens.pop()];
  const tokens = [];
  for (const t of rawTokens) {
    if (WORDS[t] || /^\d+$/.test(t)) { tokens.push(t); continue; }
    const m2 = t.match(/^([a-z]+)(\d+)$/);
    if (m2) tokens.push(m2[1], m2[2]);
    else tokens.push(t);
  }
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === 'optic' && tokens[i + 1] === 'turret') { out.push('炮塔观瞄'); i++; continue; }
    if (t === 'optic' && tokens[i + 1] === 'block') { out.push('观瞄镜'); i++; continue; }
    if (t === 'shaft' && out.length && out[out.length - 1] === '炮') { out[out.length - 1] = '炮管'; continue; }
    if (t === 'barrel' && out.length && out[out.length - 1] === '火炮') { out[out.length - 1] = '炮管'; continue; }
    if (t === 'control' && out[out.length - 1] === '座舱') { out[out.length - 1] = '座舱操纵'; continue; }
    if (t === 'block' && out[out.length - 1] === '观瞄') { out[out.length - 1] = '观瞄镜'; continue; }
    if (t === 'mask' && out[out.length - 1] === '火炮') { out[out.length - 1] = '火炮防盾'; continue; }
    if (WORDS[t]) out.push(WORDS[t]);
    else if (/^\d+$/.test(t)) out.push(t);
    else out.push(t);
  }
  let joined = out.join('');
  if (dir) {
    if (joined === '机翼') joined = `${dir}翼`;
    else if (joined.endsWith('炮塔') || joined.endsWith('起落架')) joined = `${dir}${joined}`;
    else joined = `${dir}${joined}`;
  }
  return joined;
}

function damageEntry(leaf) {
  const part = cnPart(leaf.replace(/_dm$/, ''));
  const label = `${part}损伤模块`;
  if (label.length > 12) throw new Error(`damage label too long: ${label} (${label.length})`);
  let family = 'structure';
  let eff;
  if (/装甲|era|skirt|shield/.test(part)) {
    family = 'armor';
    eff = '属于外挂或附加装甲结构，变化会影响该部位被命中后的防护与破坏判定。';
  } else if (/炮塔|火炮|炮管|机枪|机炮|防盾|观瞄|雷达|座舱|电子|装弹/.test(part)) {
    family = 'structure';
    eff = '属于武器或设备结构模块，变化会影响该部件被命中后的功能与毁伤判定。';
  } else if (/发动机|滑油|冷却水|传动|油箱/.test(part)) {
    family = 'structure';
    eff = '属于动力或管路部件模块，变化会影响该部件被命中后的功能受损表现。';
  } else if (/飞行员|乘员/.test(part)) {
    family = 'structure';
    eff = '属于乘员模块，变化会影响该乘员位置的受击判定。';
  } else {
    family = 'structure';
    eff = '属于机体结构模块，变化会影响该部件的毁伤判定，实际效果还取决于命中部位与弹药。';
  }
  return { label, part, effect: eff, impactKind: family, confidence: 'medium' };
}

function massPartEntry(leaf) {
  const part = cnPart(leaf.replace(/_dm$/, ''));
  const label = `${part}质量`;
  if (label.length > 12) throw new Error(`mass label too long: ${label}`);
  const effect = /翼|襟翼|副翼|升降舵|方向舵|尾翼|翼梁|缝翼/.test(part)
    ? '变化会轻微影响整机重量与重心，实际手感还取决于整体配重。'
    : /发动机|起落架|传动/.test(part)
      ? '变化会影响机头或起落架附近的重量分布，实际表现还取决于整体配重。'
      : '变化会影响整机重量与重心分布，实际表现还取决于挂载与燃油。';
  return { label, part, effect, impactKind: 'mobility', confidence: 'medium' };
}

// ---------- coefficient cells ----------
const COEF_PREFIX = {
  ThrustMaxCoeff: { cn: '最大推力', label: '最大推力系数' },
  TorqueMaxCoeff: { cn: '最大扭矩', label: '最大扭矩系数' },
  ThrAftMaxCoeff: { cn: '加力推力', label: '加力推力系数' },
  TrqAftMaxCoeff: { cn: '加力扭矩', label: '加力扭矩系数' },
};
const plainVariants = [
  (cn, i, j) => `发动机${cn}表中高度档 ${i}、速度档 ${j} 处的系数。`,
  (cn, i, j) => `按高度档 ${i} 与速度档 ${j} 索引的${cn}系数。`,
  (cn, i, j) => `${cn}表中第 ${i} 个高度档与第 ${j} 个速度档交叉处的系数。`,
];
const effectVariants = [
  (cn) => `变化会改变该高度与速度区间的${cn}输出，具体表现还取决于整机动力与飞行状态。`,
  (cn) => `该格数值影响对应飞行条件下的${cn}，实际手感还取决于载重与气动。`,
  (cn) => `调整后只影响该区间的${cn}曲线，整体性能还受整机配置影响。`,
];

function coefEntry(leaf) {
  const m = leaf.match(/^(ThrAftMaxCoeff|ThrustMaxCoeff|TorqueMaxCoeff|TrqAftMaxCoeff)_(\d+)_(\d+)$/);
  const [_, pre, i, j] = m;
  const info = COEF_PREFIX[pre];
  const idx = (Number(i) + Number(j)) % plainVariants.length;
  return {
    label: `${info.label}${i}-${j}`,
    plain: plainVariants[idx](info.cn, i, j),
    effect: effectVariants[(Number(i) * 2 + Number(j)) % effectVariants.length](info.cn),
    impactKind: 'mobility',
    confidence: 'high',
  };
}

// ---------- assemble ----------
const entries = [];
const missing = [];
const warnings = [];
for (const f of fields) {
  let e = null;
  if (authored.has(f.id)) {
    e = authored.get(f.id);
  } else if (/^(ThrAftMaxCoeff|ThrustMaxCoeff|TorqueMaxCoeff|TrqAftMaxCoeff)_\d+_\d+$/.test(f.key)) {
    e = { id: f.id, ...coefEntry(f.key) };
  } else if (f.root === 'DamageParts' && /_dm$/.test(f.key)) {
    const g = damageEntry(f.key);
    e = {
      id: f.id,
      label: g.label,
      plain: `损伤模型中「${g.part}」部件的模块定义。`,
      effect: g.effect,
      impactKind: g.impactKind,
      confidence: g.confidence,
    };
  } else if (f.root === 'Mass' && /_dm$/.test(f.key)) {
    const g = massPartEntry(f.key);
    e = {
      id: f.id,
      label: g.label,
      plain: `质量模型中「${g.part}」部件的质量取值。`,
      effect: g.effect,
      impactKind: g.impactKind,
      confidence: g.confidence,
    };
  } else if (f.root === 'Mass' && /^tank(\d+)_capacity$/.test(f.key)) {
    const n = f.key.match(/^tank(\d+)_capacity$/)[1];
    e = {
      id: f.id,
      label: `油箱${n}容量`,
      plain: `${n} 号油箱的可用燃料容量。`,
      effect: '容量变化会影响载油量与续航，实际航程还取决于油耗与飞行状态。',
      impactKind: 'mobility',
      confidence: 'high',
    };
  } else if (f.root === 'Mass' && /^tank(\d+)_external$/.test(f.key)) {
    const n = f.key.match(/^tank(\d+)_external$/)[1];
    e = {
      id: f.id,
      label: `${n}号油箱外挂`,
      plain: `${n} 号油箱是否为外挂油箱的标记。`,
      effect: '属于油箱结构配置，变化会影响该油箱的挂载方式。',
      impactKind: 'structure',
      confidence: 'medium',
    };
  } else if (f.root === 'Mass' && /^tank(\d+)_system$/.test(f.key)) {
    const n = f.key.match(/^tank(\d+)_system$/)[1];
    e = {
      id: f.id,
      label: `油箱${n}系统`,
      plain: `${n} 号油箱的系统标记。`,
      effect: '属于油箱结构配置，变化会影响该油箱的系统归类。',
      impactKind: 'structure',
      confidence: 'medium',
    };
  } else {
    missing.push(f.id);
    continue;
  }
  if (!KINDS.has(e.impactKind)) throw new Error(`bad kind ${e.id}: ${e.impactKind}`);
  if (!CONFS.has(e.confidence)) throw new Error(`bad conf ${e.id}: ${e.confidence}`);
  for (const k of ['label', 'plain', 'effect']) {
    if (!e[k] || !e[k].trim()) throw new Error(`empty ${k}: ${e.id}`);
  }
  if (e.label.length < 4 || e.label.length > 12) warnings.push(`label length ${e.label.length}: ${e.id} ${e.label}`);
  entries.push({
    id: e.id,
    label: e.label,
    plain: e.plain,
    effect: e.effect,
    impactKind: e.impactKind,
    confidence: e.confidence,
  });
}

if (missing.length) {
  console.error('MISSING', missing.length, '\n' + missing.join('\n'));
  process.exit(1);
}
if (entries.length !== fields.length) throw new Error(`count ${entries.length} != ${fields.length}`);

fs.writeFileSync(`${BASE}/output/chunk-01.json`, JSON.stringify({ chunk: 1, entries }, null, 2) + '\n', 'utf8');
console.log('written entries', entries.length);
console.log('authored used', authored.size);
console.log('label warnings', warnings.length);
for (const w of warnings) console.log(w);
