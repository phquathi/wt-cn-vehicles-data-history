import fs from 'node:fs';
const BASE = 'data/history/field-glossary';
const out = JSON.parse(fs.readFileSync(`${BASE}/output/chunk-01.json`, 'utf8'));
const issues = [];
const labelMap = new Map();
for (const e of out.entries) {
  if (!e.plain.endsWith('。') || !e.effect.endsWith('。')) issues.push(`punct ${e.id}`);
  if (e.label.includes('§') || e.plain.includes('§')) issues.push(`sep ${e.id}`);
  if (/=>|—|对象（|数组（/.test(e.plain + e.effect)) issues.push(`sample-value ${e.id}`);
  if (e.label.length < 4 || e.label.length > 12) issues.push(`len ${e.id} ${e.label}`);
  if (e.plain.length < 8) issues.push(`short plain ${e.id} ${e.plain}`);
  if (e.effect.length < 12) issues.push(`short effect ${e.id} ${e.effect}`);
  labelMap.set(e.label, (labelMap.get(e.label) || 0) + 1);
}
const dupLabels = [...labelMap].filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]);
console.log('issues', issues.length);
console.log(issues.join('\n'));
console.log('duplicate labels', dupLabels.length, 'entries', dupLabels.reduce((s, [, c]) => s + c, 0));
console.log(dupLabels.slice(0, 15).map(([l, c]) => `${c}x ${l}`).join('\n'));
console.log('bytes', fs.statSync(`${BASE}/output/chunk-01.json`).size);
