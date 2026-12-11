import fs from 'node:fs';
const p = 'data/history/field-glossary/output/chunk-02.json';
const doc = JSON.parse(fs.readFileSync(p, 'utf8'));
const map = new Map([
  ['EngineType0|maxTime', { plain: '发动机阶段允许的最大持续时间。' }],
  ['Aerodynamics|Slats', { plain: '缝翼在当前襟翼档位下的偏转量。' }],
  ['cockpit|bank1', { plain: '座舱内第二组滚转与俯仰姿态仪表的定义。' }]
]);
let n = 0;
for (const e of doc.entries) {
  const f = map.get(e.id);
  if (f) { Object.assign(e, f); n++; }
}
fs.writeFileSync(p, JSON.stringify(doc, null, 2) + '\n');
console.log('fixed', n);
