const fs=require('fs');
const d=JSON.parse(fs.readFileSync('data/history/field-glossary/input/chunk-03.json','utf8'));
const byRoot=new Map();
for(const f of d.fields){ if(!byRoot.has(f.root)) byRoot.set(f.root,[]); byRoot.get(f.root).push(f.key); }
for(const [r,keys] of byRoot) console.log(r+' :: '+keys.join(' | '));
