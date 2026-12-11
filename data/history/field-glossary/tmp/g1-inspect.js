const fs=require('fs');
const d=JSON.parse(fs.readFileSync('data/history/field-glossary/input/chunk-01.json','utf8'));
console.log('top keys', Object.keys(d));
const list = Array.isArray(d)? d : (d.fields||d.identities||d.entries||d.items);
console.log('len', list.length);
console.log('first', JSON.stringify(list[0],null,1));
const roots={};
for(const it of list){ roots[it.root]=(roots[it.root]||0)+1; }
console.log('roots', Object.keys(roots).length, JSON.stringify(roots,null,1));
