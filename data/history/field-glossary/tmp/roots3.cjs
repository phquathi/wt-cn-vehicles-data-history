const fs=require('fs');
const d=JSON.parse(fs.readFileSync('data/history/field-glossary/input/chunk-03.json','utf8'));
const byRoot=new Map();
for(const f of d.fields){ (byRoot.get(f.root)||byRoot.set(f.root,[]).get(f.root)).push(f); }
console.log('roots:',byRoot.size);
for(const [r,arr] of [...byRoot.entries()].sort((a,b)=>b[1].length-a[1].length)){
  console.log(`${r}\t${arr.length}\tcategory=${arr[0].category}\tkeys=${arr.slice(0,8).map(x=>x.key).join(',')}${arr.length>8?',...':''}`);
}
