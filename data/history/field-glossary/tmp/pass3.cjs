const fs=require('fs');
const out=JSON.parse(fs.readFileSync('data/history/field-glossary/output/chunk-03.json','utf8'));
for(const e of out.entries) if(/Passport\|/.test(e.id)) console.log(e.id,'|',e.label,'|',e.plain);
