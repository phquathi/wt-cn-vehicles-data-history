import fs from 'node:fs';
const p = 'data/history/field-glossary/output/chunk-02.json';
const doc = JSON.parse(fs.readFileSync(p, 'utf8'));
const fixes = new Map([
  ['MaxSpeedNearGround|MaxSpeedNearGround', { effect: '多用于统计与自动逻辑参考，改动不直接改变飞行模型；实际极速仍由推力与阻力决定。' }],
  ['commonWeapons|trigger', { plain: '该武器由哪个射手位置控制，取值为射手编号。' }],
  ['commonWeapons|head', { plain: '炮塔基座所引用的模型骨骼名。' }]
]);
let n = 0;
for (const e of doc.entries) {
  const f = fixes.get(e.id);
  if (f) { Object.assign(e, f); n++; }
}
fs.writeFileSync(p, JSON.stringify(doc, null, 2) + '\n');
console.log('patched', n);
