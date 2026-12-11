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
  // 车体/炮塔这类容器词与方位词按中文习惯排序
  const uniq = [...new Set(words)];
  const container = uniq.filter((w) => w === '车体' || w === '炮塔');
  const rest = uniq.filter((w) => w !== '车体' && w !== '炮塔');
  const horiz = dirs.filter((d) => d === '左' || d === '右');
  const positional = dirs.filter((d) => d !== '左' && d !== '右');
  const index = nums.length ? nums[nums.length - 1] : null;
  return { name: horiz.join('') + container.join('') + positional.join('') + rest.join(''), index };
}

let n = 0;
for (const e of doc.entries) {
  const key = e.id.slice(e.id.indexOf('|') + 1);
  const isPart = /_dm$/.test(key) && !key.startsWith('ammo_');
  if (!isPart) continue;
  if (e.plain.startsWith('弹药存放处的')) continue;
  const generated =
    e.plain.startsWith('损伤模型中的') ||
    e.plain.endsWith('在质量分布中的重量条目。') ||
    e.plain.startsWith('标记') ||
    e.plain.startsWith('外部挂接配置中的');
  if (!generated) continue;
  const { name, index } = parse(key);
  if (!name) continue;
  const suffix = index !== null && index !== 0 ? String(index) : '';
  if (e.id.startsWith('SelfSealingTanks|')) {
    e.label = `油箱自封${suffix}`;
    e.plain = `标记 ${suffix} 号油箱是否具备自封能力，可抑制中弹后的漏油。`;
  } else if (e.id.startsWith('Mass|')) {
    e.label = `${name}质量${suffix}`;
    e.plain = `${name}在质量分布中的重量条目。`;
  } else if (e.id.startsWith('attachables|')) {
    e.label = `${name}挂点`;
    e.plain = `外部挂接配置中的${name}条目，用于启用对应的附加部件。`;
  } else {
    e.label = `${name}损伤部件${suffix}`;
    e.plain = `损伤模型中的${name}部件条目，记录该部件的挂接与几何参数。`;
  }
  n++;
}
fs.writeFileSync(p, JSON.stringify(doc, null, 2) + '\n');
console.log('regenerated part labels:', n);
