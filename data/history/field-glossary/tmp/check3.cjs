const fs=require('fs');
const out=JSON.parse(fs.readFileSync('data/history/field-glossary/output/chunk-03.json','utf8'));
const cjk=s=>(s.match(/[\u4e00-\u9fff]/g)||[]).length;
const short=out.entries.filter(e=>cjk(e.label)<4);
console.log('labels with <4 CJK chars:',short.length);
for(const e of short) console.log(e.id,'|',e.label,'| cjk',cjk(e.label),'len',[...e.label].length);
const kinds={}; const confs={};
for(const e of out.entries){kinds[e.impactKind]=(kinds[e.impactKind]||0)+1;confs[e.confidence]=(confs[e.confidence]||0)+1;}
console.log('kinds',kinds);
console.log('confs',confs);
