const fs=require('fs');
const out=JSON.parse(fs.readFileSync('data/history/field-glossary/output/chunk-03.json','utf8'));
const byPlain=[...out.entries].sort((a,b)=>a.plain.length-b.plain.length).slice(0,15);
console.log('SHORTEST PLAIN'); for(const e of byPlain) console.log(e.plain.length, e.id, e.plain);
const byEff=[...out.entries].sort((a,b)=>a.effect.length-b.effect.length).slice(0,15);
console.log('\nSHORTEST EFFECT'); for(const e of byEff) console.log(e.effect.length, e.id, e.effect);
const dup={}; for(const e of out.entries){ (dup[e.label]=dup[e.label]||[]).push(e.id); }
const d=Object.entries(dup).filter(([k,v])=>v.length>1).sort((a,b)=>b[1].length-a[1].length);
console.log('\nDUPLICATE LABELS', d.length);
console.log(d.slice(0,15).map(([k,v])=>k+' x'+v.length).join('\n'));
