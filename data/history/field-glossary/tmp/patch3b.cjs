const fs=require('fs');
const p='data/history/field-glossary/tmp/gen3.cjs';
let s=fs.readFileSync(p,'utf8');
const fixes=[
["VelPID: ['速度PID'","VelPID: ['速度PID回路'"],
["DriftPID: ['漂移PID'","DriftPID: ['漂移PID回路'"],
["Load4: ['热负载4'","Load4: ['热负载组4'"],
["us_2000lb_mk84: ['2000磅Mk84炸弹'","us_2000lb_mk84: ['两千磅Mk84炸弹'"],
["armor20: '装甲组20'","armor20: '装甲组20号'"],
["cover11_dm: '盖板11'","cover11_dm: '盖板11号位'"],
["engine4_dm: '发动机4'","engine4_dm: '发动机4号位'"],
["flap3_r_dm: '右襟翼3'","flap3_r_dm: '右襟翼3号位'"],
["spar2_r_dm: '右翼梁2'","spar2_r_dm: '右翼梁2号位'"],
["gun_barrel_01_dm: '炮管01'","gun_barrel_01_dm: '炮管01号位'"],
["hidableInXrayViewer: ['X光隐藏'","hidableInXrayViewer: ['X光隐藏开关'"],
["aileron1_r_dm: '右副翼1'","aileron1_r_dm: '右副翼1号位'"],
["armor12: '装甲组12'","armor12: '装甲组12号'"],
["rudder1_dm: '方向舵1'","rudder1_dm: '方向舵1号位'"],
["tank13_dm: '油箱13'","tank13_dm: '油箱13号位'"],
];
for(const [a,b] of fixes){ if(!s.includes(a)) { console.error('NOT FOUND: '+a); process.exitCode=1; } s=s.split(a).join(b); }
fs.writeFileSync(p,s,'utf8');
console.log('patched');
