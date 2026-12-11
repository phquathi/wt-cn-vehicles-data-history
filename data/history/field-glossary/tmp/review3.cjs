const fs=require('fs');
const out=JSON.parse(fs.readFileSync('data/history/field-glossary/output/chunk-03.json','utf8'));
const lines=out.entries.map((e,i)=>`${String(i).padStart(3,'0')} ${e.id} | ${e.label} | ${e.impactKind}/${e.confidence}`);
fs.writeFileSync('data/history/field-glossary/tmp/review3.txt',lines.join('\n'),'utf8');
console.log(lines.length);
