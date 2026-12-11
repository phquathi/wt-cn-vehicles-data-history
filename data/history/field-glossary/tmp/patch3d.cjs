const fs=require('fs');
const p='data/history/field-glossary/tmp/gen3.cjs';
let s=fs.readFileSync(p,'utf8');
const fixes=[
["VelPID: ['速度PID回路', '自动驾驶速度回路的 PID 参数节点。'","VelPID: ['速度控制回路', '自动驾驶速度回路的比例积分参数节点。'"],
["DriftPID: ['漂移PID回路', '自动驾驶漂移回路的 PID 参数节点。'","DriftPID: ['漂移控制回路', '自动驾驶漂移回路的比例积分参数节点。'"],
["AutoRatePidMult: ['自动速率PID倍率', '自动速率回路的 PID 倍率参数。'","AutoRatePidMult: ['自动速率修正倍率', '自动速率回路的比例积分倍率参数。'"],
["ThrottleOmegaPidInputLim: ['油门PID输入限', '自动油门角速度 PID 的输入限幅。'","ThrottleOmegaPidInputLim: ['油门输入限幅', '自动油门角速度控制器的输入限幅。'"],
["dTau: ['自动驾驶时间步长', '自动驾驶各 PID 回路的时间步长或滤波时间常数。'","dTau: ['自动驾驶时间步长', '自动驾驶各控制回路的时间步长或滤波时间常数。'"],
["Kd: ['自动驾驶微分增益', '自动驾驶 PID 控制器的微分增益。'","Kd: ['自动驾驶微分增益', '自动驾驶控制器的微分增益。'"],
["'ikPilot|[]': ['飞行员骨骼节点', '飞行员 IK 骨骼节点配置条目。'","'ikPilot|[]': ['飞行员骨骼节点', '飞行员骨骼节点配置条目。'"],
["ilsJ10c: ['J10C仪表着陆', 'J-10C 仪表着陆系统配置开关。'","ilsJ10c: ['歼10C仪表着陆', '歼10C 仪表着陆系统配置开关。'"],
["WeaponSlots|ai': ['传感器AI开关', '武器预设中传感器是否由 AI 控制的开关。'","WeaponSlots|ai': ['传感器自动控制', '武器预设中传感器是否由自动控制接管的开关。'"],
["hidableInXrayViewer: ['X光隐藏开关', '该部件是否在 X 光查看器中隐藏的开关。'","hidableInXrayViewer: ['透视隐藏开关', '该部件是否在透视查看器中隐藏的开关。'"],
["xray_viewer_data|xray_viewer_data': ['X光查看器数据', 'X 光查看器使用的部件与装甲数据。'","xray_viewer_data|xray_viewer_data': ['透视查看器数据', '载具透视查看器使用的部件与装甲数据。'"],
["us_2000lb_mk84: ['两千磅Mk84炸弹', '2000 磅 Mk84 炸弹挂载条目。'","us_2000lb_mk84: ['两千磅航空炸弹', '2000 磅 Mk84 炸弹挂载条目。'"],
["us_gbu_16: ['GBU-16制导炸弹', 'GBU-16 激光制导炸弹挂载条目。'","us_gbu_16: ['激光制导炸弹', 'GBU-16 激光制导炸弹挂载条目。'"],
];
for(const [a,b] of fixes){ if(!s.includes(a)) { console.error('NOT FOUND: '+a); process.exitCode=1; } s=s.split(a).join(b); }
fs.writeFileSync(p,s,'utf8');
console.log('patched');
