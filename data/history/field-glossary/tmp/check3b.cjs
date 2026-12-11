const fs=require('fs');
const out=JSON.parse(fs.readFileSync('data/history/field-glossary/output/chunk-03.json','utf8'));
for(const e of out.entries){
 if(/WEP|半血|ex_decor|CritOverload|Transmission0\|Propeller0/.test(e.id+' '+e.label+' '+e.plain+' '+e.effect)) console.log(JSON.stringify(e));
}
