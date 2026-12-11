import fs from 'node:fs';
const p = 'data/history/field-glossary/output/chunk-02.json';
const doc = JSON.parse(fs.readFileSync(p, 'utf8'));

const engineBase = {
  ThrAftMaxCoeff: '加力推力系数',
  ThrustMaxCoeff: '最大推力系数',
  TorqueMaxCoeff: '最大扭矩系数',
  TrqAftMaxCoeff: '加力扭矩系数'
};
const indexBase = {
  MachCrit: '临界马赫数',
  MachMax: '马赫上限',
  MultMachMax: '马赫上限倍率',
  MultLineCoeff: '升力线倍率',
  MultLimit: '极曲线限制倍率',
  AirFlow: '气流速度档',
  BladeWidth: '桨叶宽度',
  BladePitch: '桨叶安装角',
  PropWidth: '桨叶宽度',
  SensitivityMultiplier: '敏感度倍率',
  AoaShiftAdd: '迎角偏移',
  ClToCmByMach: '俯仰力矩表'
};

let n = 0;
for (const e of doc.entries) {
  const key = e.id.slice(e.id.indexOf('|') + 1);
  let m = key.match(/^(ThrAftMaxCoeff|ThrustMaxCoeff|TorqueMaxCoeff|TrqAftMaxCoeff)_(\d+)_(\d+)$/);
  if (m) {
    e.label = `${engineBase[m[1]]}${Number(m[2]) + 1}-${Number(m[3]) + 1}`;
    n++;
    continue;
  }
  m = key.match(/^(Velocity|Altitude)_(\d+)$/);
  if (m) {
    e.label = `${m[1] === 'Velocity' ? '推力速度档' : '推力高度档'}${Number(m[2]) + 1}`;
    n++;
    continue;
  }
  m = key.match(/^(MachCrit|MachMax|MultMachMax|MultLineCoeff|MultLimit|AirFlow|BladeWidth|BladePitch|PropWidth|SensitivityMultiplier|AoaShiftAdd|ClToCmByMach)(\d+)(\[\])?$/);
  if (m) {
    e.label = `${indexBase[m[1]]}${Number(m[2]) + 1}`;
    n++;
    continue;
  }
  m = key.match(/^AnglesMultiplier(Pitch|Yaw|Roll)(\d+D\d+|\d+)?(\[\])?$/);
  if (m) {
    const axis = { Pitch: '俯仰', Yaw: '偏航', Roll: '滚转' }[m[1]];
    const coord = (m[2] || '1').replace('D', '-');
    e.label = `${axis}角度倍率${coord}${m[3] ? '' : '表'}`;
    e.plain = e.plain.replace(/2D(\d+)/g, '2-$1');
    n++;
  }
}
fs.writeFileSync(p, JSON.stringify(doc, null, 2) + '\n');
console.log('recomputed labels', n);
