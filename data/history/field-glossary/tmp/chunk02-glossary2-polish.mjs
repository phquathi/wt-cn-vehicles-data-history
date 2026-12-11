import fs from 'node:fs';
const p = 'data/history/field-glossary/output/chunk-02.json';
const doc = JSON.parse(fs.readFileSync(p, 'utf8'));

const engineVariants = {
  TorqueMaxCoeff: [
    (a, b) => `改动会调整 ${a}-${b} 档的扭矩系数，影响该速度与高度区间的加速与爬升；实际还取决于转速匹配。`,
    (a, b) => `${a}-${b} 档系数变化会重算该区间的扭矩输出，进而影响螺旋桨推力；具体表现取决于整机与油门。`,
    (a, b) => `${a}-${b} 档扭矩系数被修改时，该速度与高度附近的加速会随之变化；实际效果仍受桨距与转速限制。`
  ],
  ThrustMaxCoeff: [
    (a, b) => `改动会调整 ${a}-${b} 档的推力系数，影响该速度与高度区间的加速与爬升；实际还取决于机体与飞行状态。`,
    (a, b) => `${a}-${b} 档系数变化会重算该区间的可用推力，影响持续加速与爬升率；具体表现取决于重量与高度。`,
    (a, b) => `${a}-${b} 档推力系数变化会移动该工况的推力基准，实际效果仍受进气条件与整机阻力影响。`
  ],
  ThrAftMaxCoeff: [
    (a, b) => `改动会调整 ${a}-${b} 档的加力推力系数，影响该速度与高度区间的加速；实际还取决于油门与整机。`,
    (a, b) => `${a}-${b} 档加力系数变化会重算该区间的加力推力，影响加速与爬升；具体表现取决于高度与油门。`,
    (a, b) => `${a}-${b} 档加力推力系数被修改时，该工况的可用推力会变化；实际还受进气温度与整机阻力限制。`
  ],
  TrqAftMaxCoeff: [
    (a, b) => `改动会调整 ${a}-${b} 档的加力扭矩系数，影响加力状态下的加速与爬升；实际还取决于整机与油门。`,
    (a, b) => `${a}-${b} 档加力扭矩系数变化会改变该区间的扭矩输出，影响螺旋桨推力；具体表现取决于转速匹配。`,
    (a, b) => `${a}-${b} 档系数被修改后，加力时的扭矩与推力会随之变化；实际效果仍受桨距与进气条件限制。`
  ]
};

const indexedEffects = {
  MachCrit: (n) => `第 ${n} 段的临界马赫数被调整后，该段的跨声速阻力与升力特性会随之变化；实际还取决于整机气动。`,
  MachMax: (n) => `第 ${n} 段的马赫上限变化会改变该段可用范围，影响高速升阻特性。`,
  MultMachMax: (n) => `第 ${n} 段的马赫上限倍率变化会改变该段马赫包线的宽窄，属极曲线调校。`,
  MultLineCoeff: (n) => `第 ${n} 段的升力线倍率变化会改变该段升力随迎角的增长，影响盘旋与拉升。`,
  MultLimit: (n) => `第 ${n} 段的极曲线限制倍率变化会改变该段可用范围，属气动调校。`,
  AirFlow: (n) => `第 ${n} 个气流速度档变化会移动螺旋桨效率曲线的节点，影响不同速度下的拉力。`,
  BladeWidth: (n) => `第 ${n} 段桨叶宽度变化会影响桨叶效率与阻力，实际取决于整副螺旋桨。`,
  BladePitch: (n) => `第 ${n} 段桨叶安装角变化会改变桨叶工作迎角，影响拉力与效率。`,
  PropWidth: (n) => `第 ${n} 段桨叶宽度变化会影响桨叶效率与阻力，实际取决于整副螺旋桨。`,
  SensitivityMultiplier: (n) => `第 ${n} 段操纵敏感度倍率变化会改变该速度段的舵面响应，影响操控手感。`,
  AoaShiftAdd: (n) => `第 ${n} 段迎角偏移变化会平移该段升力曲线，影响配平与失速边界。`,
  ClToCmByMach: (n) => `第 ${n} 段俯仰力矩表变化会改变升力带来的俯仰趋势，影响配平与稳定性。`
};

let patchedEngine = 0, patchedIndexed = 0;
for (const e of doc.entries) {
  const key = e.id.slice(e.id.indexOf('|') + 1);
  let m = key.match(/^(ThrAftMaxCoeff|ThrustMaxCoeff|TorqueMaxCoeff|TrqAftMaxCoeff)_(\d+)_(\d+)$/);
  if (m && engineVariants[m[1]]) {
    const a = Number(m[2]) + 1, b = Number(m[3]) + 1;
    const list = engineVariants[m[1]];
    e.effect = list[(a + b) % list.length](a, b);
    patchedEngine++;
    continue;
  }
  m = key.match(/^(MachCrit|MachMax|MultMachMax|MultLineCoeff|MultLimit|AirFlow|BladeWidth|BladePitch|PropWidth|SensitivityMultiplier|AoaShiftAdd|ClToCmByMach)(\d+)(\[\])?$/);
  if (m && indexedEffects[m[1]]) {
    e.effect = indexedEffects[m[1]](Number(m[2]) + 1);
    patchedIndexed++;
  }
}

const textFixes = [
  ['bank 编号', '编号'],
  ['（Stage）', '阶段'],
  ['（Slats）', '缝翼'],
  ['周期变距（cyclic pitch）控制', '周期变距控制'],
  ['effects 下的条目数组', '效果配置下的条目数组'],
  ['AI 行为', '自动行为'],
  ['红外成像（IR）视图', '红外成像视图']
];
let fixed = 0;
for (const e of doc.entries) {
  for (const [from, to] of textFixes) {
    if (e.plain.includes(from)) { e.plain = e.plain.split(from).join(to); fixed++; }
    if (e.effect.includes(from)) { e.effect = e.effect.split(from).join(to); fixed++; }
  }
}

fs.writeFileSync(p, JSON.stringify(doc, null, 2) + '\n');
console.log('patched engine', patchedEngine, 'indexed', patchedIndexed, 'text fixes', fixed);
