const fs=require('fs');
const p='data/history/field-glossary/tmp/gen3.cjs';
let s=fs.readFileSync(p,'utf8');
const fixes=[
["CritOverload: ['临界过载', '机翼结构允许的临界过载表。', '影响结构强度边界，具体表现取决于机体与载荷。', 'armor', 'medium']",
 "CritOverload: ['临界过载', '机翼结构允许的临界过载表。', '影响结构强度边界，具体表现取决于机体与载荷。', 'structure', 'medium']"],
["Transmission0|Propeller0': ['螺旋桨传动索引', '传动系统关联的螺旋桨编号。', '属于传动与螺旋桨绑定关系。', 'structure', 'medium']",
 "Transmission0|Propeller0': ['螺旋桨传动索引', '传动系统关联的螺旋桨编号。', '属于传动与螺旋桨绑定关系，具体表现取决于传动配置。', 'structure', 'medium']"],
["['WEP最短爬升时间', '作战紧急功率下按高度与速度索引的最短爬升时间表。'",
 "['作战功率最短爬升', '作战紧急功率下按高度与速度索引的最短爬升时间表。'"],
["['WEP最大速度2', '2 号高度层作战紧急功率下的最大速度档案值。'",
 "['作战功率最大速度2', '2 号高度层作战紧急功率下的最大速度档案值。'"],
["HalfHealthWaterTemperatureToleranceDecrease: ['半血水温容差下降', '发动机半血状态下水温容差的下降值。'",
 "HalfHealthWaterTemperatureToleranceDecrease: ['半损水温容差下降', '发动机半损状态下水温容差的下降值。'"],
];
for(const [a,b] of fixes){ if(!s.includes(a)) { console.error('NOT FOUND: '+a); process.exitCode=1; } s=s.split(a).join(b); }
// special-case decor visual before generic DM label return
const anchor="  const label = DM_LABEL[k];\n  if (label) {\n    return E(label, `损伤模型中标识为「${label}」的部件条目。`,\n      '增删会改变该部位的可损伤性与装甲或结构配置，实际效果取决于厚度、倾角与覆盖。', 'armor', 'medium');\n  }";
const repl="  const label = DM_LABEL[k];\n  if (label) {\n    if (k.startsWith('ex_decor_')) {\n      return E(label, `损伤模型中标识为「${label}」的外观部件条目。`,\n        '增删会改变该部位的外观部件配置，通常不作为防护性能依据。', 'visual', 'medium');\n    }\n    return E(label, `损伤模型中标识为「${label}」的部件条目。`,\n      '增删会改变该部位的可损伤性与装甲或结构配置，实际效果取决于厚度、倾角与覆盖。', 'armor', 'medium');\n  }";
if(!s.includes(anchor)){ console.error('ANCHOR NOT FOUND'); process.exitCode=1; } else { s=s.split(anchor).join(repl); }
fs.writeFileSync(p,s,'utf8');
console.log('patched');
