import fs from 'node:fs';
const p = 'data/history/field-glossary/output/chunk-02.json';
const doc = JSON.parse(fs.readFileSync(p, 'utf8'));
const map = new Map([
  ['俯仰角度倍率2D04', '俯仰角度倍率04'],
  ['俯仰角度倍率2D042', '俯仰角度倍率表04'],
  ['俯仰角度倍率2D14', '俯仰角度倍率14'],
  ['V 翼焦点倍率', '翼面焦点倍率'],
  ['HUD 部件映射表', '界面部件映射表']
]);
let n = 0;
for (const e of doc.entries) {
  if (map.has(e.label)) { e.label = map.get(e.label); n++; }
}
fs.writeFileSync(p, JSON.stringify(doc, null, 2) + '\n');
console.log('relabelled', n);
