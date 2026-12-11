const fs=require('fs');
const p='data/history/field-glossary/tmp/gen3.cjs';
let s=fs.readFileSync(p,'utf8');
const fixes=[
["cn_q5_hf6: ['强5火箭巢改装'","cn_q5_hf6: ['强5挂载改装'"],
["su_arm: ['苏系反辐射改装'","su_arm: ['苏系武器改装'"],
];
for(const [a,b] of fixes){ if(!s.includes(a)) { console.error('NOT FOUND: '+a); process.exitCode=1; } s=s.split(a).join(b); }
fs.writeFileSync(p,s,'utf8');
console.log('patched');
