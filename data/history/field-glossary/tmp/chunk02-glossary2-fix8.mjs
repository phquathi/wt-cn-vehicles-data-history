import fs from 'node:fs';
const p = 'data/history/field-glossary/output/chunk-02.json';
const doc = JSON.parse(fs.readFileSync(p, 'utf8'));

const TOKENS = new Map(Object.entries({
  wing: '机翼', wing1: '内侧机翼', wing2: '外侧机翼', wingcontrol: '机翼操纵面',
  aileron: '副翼', aileron1: '内侧副翼', flap: '襟翼', flap3: '第三襟翼', flaperon: '襟副翼',
  elevator: '升降舵', elevator1: '内侧升降舵', elevon: '升降副翼', rudder: '方向舵',
  fin: '垂尾', stab: '水平安定面', spar: '翼梁', cover: '蒙皮', tail: '尾翼',
  engine: '发动机', engine_shaft: '发动机轴', propeller_shaft: '螺旋桨轴', shaft: '轴',
  oil: '滑油系统', water: '冷却系统', tank: '油箱', fuel: '燃油系统',
  gun: '机炮', gun_barrel: '炮管', gun_mask: '炮盾', mgun: '机枪', cannon: '机炮',
  ammo_body: '车体弹药架', ammo_turret: '炮塔弹药架', airbrake: '减速板',
  radar: '雷达', optic: '光学瞄具', optic_turret: '炮塔瞄具', electronic: '电子设备', electronic_block: '电子设备',
  turret: '炮塔', hull: '车体', body: '车体', gunner: '射手', pilot: '飞行员', armor: '装甲板',
  protected_controls: '防护操纵件', body_side_screens: '车体侧屏', grille: '格栅',
  turret_commander: '车长塔', fuse: '引信', weapon: '武器', composite_armor: '复合装甲',
  ex_armor: '附加装甲', ex_decor: '外部装饰', ex_era: '反应装甲', ex_skirt: '侧裙'
}));
const DIRS = new Map([['l', '左'], ['r', '右'], ['front', '前部'], ['back', '后部'], ['top', '顶部'], ['side', '侧面'], ['bottom', '底部'], ['in', '内侧'], ['out', '外侧']]);

function parse(key) {
  const base = key.replace(/\[\]$/, '').replace(/_dm$/, '');
  const tokens = base.split('_').filter(Boolean);
  const merged = [];
  for (let i = 0; i < tokens.length; i++) {
    const a = tokens[i], b = i + 1 < tokens.length ? tokens[i + 1] : null;
    if (b) {
      const two = a + '_' + b, twoBase = a + '_' + b.replace(/\d+$/, '');
      if (TOKENS.has(two)) { merged.push(two); i++; continue; }
      if (TOKENS.has(twoBase)) { merged.push(twoBase); i++; continue; }
    }
    merged.push(a);
  }
  const words = [], dirs = [], nums = [];
  for (const t of merged) {
    if (/^\d+$/.test(t)) { nums.push(Number(t)); continue; }
    if (TOKENS.has(t)) { words.push(TOKENS.get(t)); continue; }
    const m = t.match(/^([a-z]+)(\d+)$/);
    if (m) {
      if (TOKENS.has(m[1])) { words.push(TOKENS.get(m[1])); nums.push(Number(m[2])); continue; }
      if (DIRS.has(m[1])) { dirs.push(DIRS.get(m[1])); nums.push(Number(m[2])); continue; }
      continue;
    }
    if (DIRS.has(t)) { dirs.push(DIRS.get(t)); continue; }
  }
  const uniq = [...new Set(words)];
  const container = uniq.filter((w) => w === '车体' || w === '炮塔');
  const rest = uniq.filter((w) => w !== '车体' && w !== '炮塔');
  const horiz = dirs.filter((d) => d === '左' || d === '右');
  const positional = dirs.filter((d) => d !== '左' && d !== '右');
  const index = nums.length ? nums[nums.length - 1] : null;
  return { name: horiz.join('') + container.join('') + positional.join('') + rest.join(''), index };
}

function categoryOf(name) {
  if (/机翼|襟翼|副翼|升降舵|方向舵|垂尾|安定面|升降副翼|襟副翼|减速板|尾翼|操纵面/.test(name)) return 'control';
  if (/发动机|滑油|冷却|油箱|雷达|瞄具|光学|电子|炮管|机枪|机炮|射手|飞行员|引信|螺旋桨轴|弹药|发动机轴/.test(name)) return 'functional';
  return 'armor';
}
const EFFECTS = {
  control: [
    (n) => `${n}属于气动面部件，改动会影响该舵面受损后的操控表现；具体还取决于损伤传递与飞行状态。`,
    (n) => `${n}的部件划分变化会改变受损判定与操控损失，实际表现取决于命中位置。`,
    (n) => `属${n}的损伤模型调整，命中后的操控影响还取决于结构与损伤扩散。`
  ],
  functional: [
    (n) => `${n}的部件条目变化会影响该系统受损后的功能损失方式；具体表现取决于命中位置与相邻部件。`,
    (n) => `${n}的挂接或参数变化会改变损伤传递，不直接等于性能数值变化。`,
    (n) => `属${n}的损伤模型调整，实际影响取决于命中位置与部件布局。`
  ],
  armor: [
    (n) => `改动会影响${n}在损伤模型中的划分与命中判定；实际防护仍取决于厚度、倾角与弹种。`,
    (n) => `${n}的部件归属变化会改变被命中时的判定路径，具体效果还取决于碰撞体与入射角。`,
    (n) => `${n}的条目变化通常只调整部件划分或挂接，不等于装甲数值提升。`
  ]
};
function pick(list, id) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return list[h % list.length];
}

let n = 0;
for (const e of doc.entries) {
  if (!e.id.startsWith('DamageParts|')) continue;
  const key = e.id.slice(e.id.indexOf('|') + 1);
  if (!/_dm$/.test(key)) continue;
  if (!e.plain.startsWith('损伤模型中的')) continue;
  const { name, index } = parse(key);
  if (!name) continue;
  const suffix = index !== null && index !== 0 ? String(index) : '';
  e.label = `${name}损伤部件${suffix}`;
  e.plain = `损伤模型中的${name}部件条目，记录该部件的挂接与几何参数。`;
  e.effect = pick(EFFECTS[categoryOf(name)], e.id)(name);
  n++;
}

// spacing / wording leftovers
let fixed = 0;
for (const e of doc.entries) {
  for (const f of ['plain', 'effect']) {
    const before = e[f];
    e[f] = e[f]
      .replace(/改装件 效果配置下/g, '改装件效果配置下')
      .replace(/与 自动行为/g, '与自动行为')
      .replace(/（编号）的定义/g, '的定义');
    if (e[f] !== before) fixed++;
  }
}
fs.writeFileSync(p, JSON.stringify(doc, null, 2) + '\n');
console.log('part entries rewritten', n, 'text fixed', fixed);
