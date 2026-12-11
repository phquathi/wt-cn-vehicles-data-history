import fs from 'node:fs';
const d = JSON.parse(fs.readFileSync('data/history/field-glossary/input/chunk-01.json', 'utf8'));
const list = d.fields;
const leafCount = new Map();
for (const f of list) leafCount.set(f.key, (leafCount.get(f.key) || 0) + 1);
console.log('distinct leaves', leafCount.size);
const coef = /^(ThrAftMaxCoeff|ThrustMaxCoeff|TorqueMaxCoeff|TrqAftMaxCoeff)_\d+_\d+$/;
let c = 0, dmg = 0;
for (const f of list) {
  if (coef.test(f.key)) c++;
  if (/_dm$/.test(f.key)) dmg++;
}
console.log('coef cells', c, 'dm parts', dmg);
const multi = [...leafCount].filter(([k, v]) => v > 1).sort((a, b) => b[1] - a[1]);
console.log('repeated leaves', multi.length);
console.log(multi.slice(0, 40).map(([k, v]) => `${v} ${k}`).join('\n'));
// fields not matched by coef or _dm
console.log('other', list.length - c - dmg);
const others = list.filter(f => !coef.test(f.key) && !/_dm$/.test(f.key)).map(f => `${f.root}|${f.key}`);
fs.writeFileSync('data/history/field-glossary/tmp/g1-others.txt', others.join('\n'), 'utf8');
console.log('others written', others.length);
