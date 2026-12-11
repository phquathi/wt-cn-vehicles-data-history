const fs=require('fs');
const p='data/history/field-glossary/tmp/gen3.cjs';
let s=fs.readFileSync(p,'utf8');
const fixes=[
["Span: ['翼展'","Span: ['机翼展长'"],
["RPM1: ['转速1'","RPM1: ['转速参数1'"],
["VAngle: ['上反角'","VAngle: ['机翼上反角'"],
["FullFlaps: ['全襟翼'","FullFlaps: ['全襟翼构型'"],
["Booster: ['助推器'","Booster: ['助推器配置'"],
["RPM2: ['转速2'","RPM2: ['转速参数2'"],
["RPM3: ['转速3'","RPM3: ['转速参数3'"],
["cannon6_dm: '机炮6'","cannon6_dm: '机炮6部件'"],
["cover2_dm: '盖板2'","cover2_dm: '盖板2部件'"],
["cover8_dm: '盖板8'","cover8_dm: '盖板8部件'"],
["gunner3_dm: '炮手3'","gunner3_dm: '炮手3部件'"],
["mgun1_dm: '机枪1'","mgun1_dm: '机枪1部件'"],
["mgun2_dm: '机枪2'","mgun2_dm: '机枪2部件'"],
["mgun8_dm: '机枪8'","mgun8_dm: '机枪8部件'"],
["radar_dm: '雷达'","radar_dm: '雷达部件'"],
["radar6_dm: '雷达6'","radar6_dm: '雷达6部件'"],
["tank3_dm: '油箱3'","tank3_dm: '油箱3部件'"],
["water4_dm: '水箱4'","water4_dm: '水箱4部件'"],
["tank9_dm: '油箱9'","tank9_dm: '油箱9部件'"],
["cannon2_dm: '机炮2'","cannon2_dm: '机炮2部件'"],
["oil2_dm: '滑油2'","oil2_dm: '滑油2部件'"],
["oil8_dm: '滑油8'","oil8_dm: '滑油8部件'"],
["wing2_r_dm: '右翼2'","wing2_r_dm: '右翼2部件'"],
["`损伤模型中「${label}」部件的定义条目。`","`损伤模型中标识为「${label}」的部件条目。`"],
];
for(const [a,b] of fixes){ if(!s.includes(a)) { console.error('NOT FOUND: '+a); process.exitCode=1; } s=s.split(a).join(b); }
fs.writeFileSync(p,s,'utf8');
console.log('patched');
