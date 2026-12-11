const fs=require('fs');
const d=JSON.parse(fs.readFileSync('data/history/field-glossary/input/chunk-03.json','utf8'));
const out=[];
d.fields.forEach((f,i)=>{
  out.push(`#${i}\t${f.id}\tcount=${f.count}\t${f.changeTypes.join('/')}\t${f.samplePaths.join(';')}`);
  out.push(`   samples: ${f.samples.map(s=>`${s.type}: ${s.old} -> ${s.new}`).join(' | ')}`);
});
fs.writeFileSync('data/history/field-glossary/tmp/list3.txt',out.join('\n'),'utf8');
console.log('lines',out.length);
