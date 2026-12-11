const fs=require('fs');
const out=JSON.parse(fs.readFileSync('data/history/field-glossary/output/chunk-03.json','utf8'));
const arr=[...out.entries].filter(e=>e.effect.length<22);
console.log(arr.length);
for(const e of arr) console.log(e.effect.length,'|',e.id,'|',e.effect);
