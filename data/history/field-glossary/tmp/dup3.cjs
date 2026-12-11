const fs=require('fs');
const out=JSON.parse(fs.readFileSync('data/history/field-glossary/output/chunk-03.json','utf8'));
const dup={}; for(const e of out.entries){ (dup[e.label]=dup[e.label]||[]).push(e.id); }
for(const [k,v] of Object.entries(dup).filter(([k,v])=>v.length>1)) console.log(k+' :: '+v.join(' | '));
