const fs=require('fs');
const out=JSON.parse(fs.readFileSync('data/history/field-glossary/output/chunk-03.json','utf8'));
for(const e of out.entries){ const hits=[]; for(const f of ['label','plain','effect']) if(/[A-Za-z]/.test(e[f])) hits.push(f); if(hits.length) console.log(e.id+' ['+hits.join(',')+'] '+e.label+' :: '+e.plain); }
