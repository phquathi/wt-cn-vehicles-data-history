// glossary batch 5 - family rules
export const IMPACT = ['armor', 'firepower', 'mobility', 'sensor', 'aerodynamics', 'structure', 'reference', 'visual', 'progression', 'unknown'];
export const CONF = ['high', 'medium', 'low'];

// ---------- shared helpers ----------
function hashOf(s) {
  let h = 0;
  for (const ch of String(s)) h = (h * 31 + ch.codePointAt(0)) % 1000003;
  return h;
}
function pick(seed, arr) {
  return arr[hashOf(seed) % arr.length];
}

function polarField(key, prefix, subject, kind) {
  let m;
  if ((m = /^MachCrit(\d+)$/.exec(key)))
    return [`${prefix}临界马赫数${m[1]}`, `${subject}极曲线的第 ${m[1]} 个临界马赫数分段点。`, `会移动该段的马赫边界，跨声速区的升阻与操稳随之变化，具体取决于整条极曲线。`, kind, 'medium'];
  if ((m = /^MachMax(\d+)$/.exec(key)))
    return [`${prefix}马赫上限${m[1]}`, `${subject}极曲线第 ${m[1]} 段的马赫数上限。`, `会改变该段极曲线的有效马赫范围，实际影响取决于相邻分段取值。`, kind, 'medium'];
  if ((m = /^MultLimit(\d+)$/.exec(key)))
    return [`${prefix}极曲线限值${m[1]}`, `${subject}极曲线第 ${m[1]} 段的限值倍率。`, `会改变该段的升力与力矩限幅，具体表现取决于整体极曲线调校。`, kind, 'medium'];
  if ((m = /^MultLineCoeff(\d+)$/.exec(key)))
    return [`${prefix}线性系数${m[1]}`, `${subject}极曲线第 ${m[1]} 段线性段的斜率系数。`, `会改变该段升力随迎角增长的快慢，实际手感还取决于整机气动。`, kind, 'medium'];
  if ((m = /^MultMachMax(\d+)$/.exec(key)))
    return [`${prefix}马赫修正${m[1]}`, `${subject}第 ${m[1]} 段马赫上限的修正倍率。`, `会微调该段的马赫边界，具体影响取决于相邻分段与当前飞行状态。`, kind, 'medium'];
  if ((m = /^ClToCmByMach(\d+)$/.exec(key)))
    return [`${prefix}升力力矩耦合${m[1]}`, `${subject}第 ${m[1]} 段升力对俯仰力矩的耦合系数。`, `会改变该段升力产生俯仰力矩的比例，具体配平表现取决于整机布局。`, kind, 'medium'];
  if ((m = /^AoaShiftAdd(\d+)$/.exec(key)))
    return [`${prefix}迎角偏移${m[1]}`, `${subject}第 ${m[1]} 组附加迎角偏移量。`, `会整体平移该组气动曲线的迎角基准，具体影响取决于相邻设定。`, kind, 'medium'];
  if (key === 'ClCritLow') return [`${prefix}低段临界升力`, `${subject}低段（小迎角）的临界升力系数。`, `会改变低段升力的转折位置，实际表现取决于整机气动与重量。`, kind, 'high'];
  if (key === 'ClAfterCritHigh') return [`${prefix}超临界升力高段`, `${subject}超过临界迎角后高段的升力系数。`, `会改变超临界后的升力保持能力，具体手感取决于整体极曲线。`, kind, 'medium'];
  if (key === 'ClAfterCritLow') return [`${prefix}超临界升力低段`, `${subject}超过临界迎角后低段的升力系数。`, `会改变超临界后的升力衰减趋势，具体表现取决于相邻分段。`, kind, 'medium'];
  if (key === 'ClAfterCrit') return [`${prefix}超临界升力`, `${subject}超过临界迎角后的升力系数设定。`, `会影响失速后的升力水平，具体表现取决于整条极曲线。`, kind, 'medium'];
  if (key === 'alphaCritHigh') return [`${prefix}高段临界迎角`, `${subject}高段工作区的临界迎角。`, `会改变失速开始的迎角，实际手感取决于气动布局与重量。`, kind, 'high'];
  if (key === 'alphaCritLow') return [`${prefix}低段临界迎角`, `${subject}低段工作区的临界迎角。`, `会改变小迎角段的升力转折，具体表现取决于相邻设定。`, kind, 'high'];
  if (key === 'AfterCritParabAngle') return [`${prefix}超临界抛物线角`, `${subject}超临界段抛物线拟合的角度参数。`, `会改变超临界升力曲线的弯曲程度，具体表现取决于极曲线拟合。`, kind, 'medium'];
  if (key === 'CdMin') return [`${prefix}最小阻力系数`, `${subject}极曲线的最小阻力系数。`, `会影响该状态下的阻力水平，实际速度表现还取决于整机阻力与动力。`, kind, 'medium'];
  if (key === 'lineClCoeff') return [`${prefix}升力线斜率`, `${subject}升力线线性段的斜率系数。`, `会改变升力随迎角的增长速率，具体手感取决于整机气动。`, kind, 'medium'];
  if (key === 'MachFactor') return [`${prefix}马赫修正因子`, `${subject}随马赫数变化的整体修正因子。`, `会整体缩放该部件的马赫效应，具体影响取决于其余分段参数。`, kind, 'medium'];
  return null;
}

// ---------- part name translation (damage / mass parts) ----------
const PHRASES = [
  [['additional', 'special', 'armor'], '附加特种装甲'],
  [['side', 'turret', 'era'], '炮塔侧面反应装甲'],
  [['main', 'hull', 'turret', 'armor'], '主车体炮塔装甲'],
  [['hull', 'composite', 'armor'], '车体复合装甲'],
  [['turret', 'composite', 'armor'], '炮塔复合装甲'],
  [['composite', 'armor', 'hull'], '车体复合装甲'],
  [['composite', 'armor', 'turret'], '炮塔复合装甲'],
  [['composite', 'armor'], '复合装甲'],
  [['ex', 'era', 'hull'], '车体反应装甲'],
  [['ex', 'armor', 'body'], '车体外挂装甲'],
  [['ex', 'skirt'], '裙板'],
  [['ex', 'armor'], '外挂装甲'],
  [['ex', 'decor'], '外挂装饰'],
  [['ex', 'era'], '反应装甲'],
  [['ex', 'lantern'], '外挂灯'],
  [['armor', 'al'], '铝合金装甲'],
  [['steel', 'tank'], '钢制车体'],
  [['electronic', 'equipment'], '电子设备'],
  [['electronic', 'block'], '电子设备组'],
  [['propeller', 'shaft'], '螺旋桨轴'],
  [['engine', 'shaft'], '发动机轴'],
  [['turret', 'hydraulics'], '炮塔液压'],
  [['turret', 'hydraulic'], '炮塔液压'],
  [['superstructure', 'front'], '上层结构前部'],
  [['superstructure', 'back'], '上层结构后部'],
  [['gun', 'barrel'], '炮管'],
  [['gun', 'mask'], '炮盾'],
  [['ammo', 'body'], '车体弹药'],
  [['ammo', 'turret'], '炮塔弹药'],
  [['optic', 'body'], '光学设备体'],
  [['tracks', 'ext'], '履带外部'],
  [['wing', 'control'], '机翼操纵'],
  [['fuel', 'tank'], '油箱'],
];
const SINGLE = {
  gear: '起落架', wing: '机翼', spar: '翼梁', rotor: '旋翼', radar: '雷达', pilot: '飞行员',
  gunner: '炮手', fuse: '引信', tank: '油箱', water: '水箱', oil: '滑油箱', cover: '盖板',
  bomb: '炸弹', cannon: '机炮', mgun: '机枪', gun: '火炮', flap: '襟翼', stab: '尾翼',
  body: '车体', engine: '发动机', timber: '木制件', dural: '硬铝', tracks: '履带',
  turret: '炮塔', hull: '车体', ammo: '弹药', fuel: '燃油', armor: '装甲', steel: '钢',
  decor: '装饰', lantern: '灯', skirt: '裙板', optic: '光学件', optics: '光学件',
  equipment: '设备', electronic: '电子设备', shaft: '轴', hydraulic: '液压',
  superstructure: '上层结构', airbrake: '减速板', al: '铝',
  l: '左', r: '右', c: '中', top: '顶面', bottom: '底面', front: '前部', back: '后部',
  side: '侧面', ext: '外部', additional: '附加', special: '特种', composite: '复合',
  control: '操纵', controls: '操纵', surface: '面', mount: '座', mountings: '座',
  ex: '外挂', era: '反应装甲', wingcontrol: '机翼操纵', airbrake1: '减速板1',
};
const OVERRIDE = {
  rotor1_1: '旋翼1-1',
  ex_era_hull_72: '车体反应装甲72',
};

function words(name) {
  const s = String(name).replace(/_dm$/, '');
  const out = [];
  for (const seg of s.split('_')) {
    if (!seg) continue;
    let m;
    if (/^\d+$/.test(seg)) { out.push(seg); continue; }
    if ((m = /^([a-z]+)(\d+)$/.exec(seg))) { out.push(m[1], m[2]); continue; }
    if ((m = /^(\d+)([a-z]+)$/.exec(seg))) { out.push(m[1], m[2]); continue; }
    out.push(seg);
  }
  return out;
}

export function partCn(name) {
  const raw = String(name).replace(/_dm$/, '');
  if (OVERRIDE[raw]) return OVERRIDE[raw];
  const ws = words(raw);
  const parts = [];
  let i = 0;
  while (i < ws.length) {
    let hit = false;
    for (const [ph, cn] of PHRASES) {
      if (i + ph.length <= ws.length && ph.every((w, k) => ws[i + k] === w)) {
        parts.push(cn); i += ph.length; hit = true; break;
      }
    }
    if (hit) continue;
    const w = ws[i];
    if (/^\d+$/.test(w)) parts.push(w);
    else if (SINGLE[w]) parts.push(SINGLE[w]);
    else parts.push('?' + w);
    i++;
  }
  const label = parts.join('');
  if (label.includes('?')) throw new Error('unknown part token in ' + raw + ' -> ' + label);
  return label;
}

export function partKind(name) {
  const n = name.replace(/_dm$/, '');
  if (/decor|lantern/.test(n)) return 'decor';
  if (/pilot|gunner/.test(n)) return 'crew';
  if (/^(tank|oil|water|ammo|bomb|fuel)/.test(n)) return 'container';
  if (/armor|era|skirt|shield|screen|composite|dural|steel|timber/.test(n)) return 'armor';
  if (/gear|engine|shaft|gun|cannon|radar|optic|fuse|hydraulic|electronic|track|propeller|rotor|control|mount|airbrake/.test(n)) return 'system';
  return 'struct';
}

// ---------- main rule dispatcher ----------
export function ruleField(root, key, id) {
  const isEngine = /^EngineType\d+$/.test(root) || /^Engine\d+$/.test(root);
  const isProp = /^PropellerType\d+$/.test(root) || /^Propeller\d+$/.test(root);
  let m;

  // ===== engine thrust/torque tables =====
  if (isEngine && (m = /^(ThrustMaxCoeff|TorqueMaxCoeff|ThrAftMaxCoeff|TrqAftMaxCoeff)_(\d+)_(\d+)$/.exec(key))) {
    const meta = {
      ThrustMaxCoeff: ['推力系数', '推力', 'mobility'],
      TorqueMaxCoeff: ['扭矩系数', '扭矩', 'mobility'],
      ThrAftMaxCoeff: ['加力推力系数', '加力推力', 'mobility'],
      TrqAftMaxCoeff: ['加力扭矩系数', '加力扭矩', 'mobility'],
    }[m[1]];
    const pl = pick(key + meta[0], [
      `发动机特性表中按速度档与工况档交叉索引的一格${meta[1]}倍率。`,
      `发动机${meta[1]}特性表在对应速度档与工况档上的系数取值。`,
      `发动机${meta[1]}曲线中该速度与工况网格点的系数。`,
    ]);
    const ef = pick(meta[0] + key, [
      `会改变该速度与工况组合下的${meta[1]}输出，实际加速与爬升表现还取决于整机重量、阻力与油门使用。`,
      `会改变该网格点上的${meta[1]}水平，实际加速与爬升还取决于重量、阻力与当前油门。`,
      `会影响该速度与工况下的${meta[1]}分配，真实表现还取决于整机调校与飞行剖面。`,
      `会调整该速度与工况点的${meta[1]}系数，具体加速表现取决于重量、阻力与发动机整体曲线。`,
    ]);
    return [`${meta[0]}${m[2]}-${m[3]}`, pl, ef, meta[2], 'medium'];
  }
  if (isEngine && (m = /^Velocity_(\d+)$/.exec(key)))
    return [`推力速度档${m[1]}`, `推力特性表中第 ${m[1]} 个速度分段点的取值。`, `会移动推力随速度变化的分段边界，实际影响取决于整条推力曲线。`, 'mobility', 'medium'];
  if (isEngine && (m = /^Altitude_(\d+)$/.exec(key)))
    return [`推力高度档${m[1]}`, `推力特性表中第 ${m[1]} 个高度分段点的取值。`, `会移动推力随高度衰减的分段边界，实际高空表现取决于整条高度曲线。`, 'mobility', 'medium'];
  if (isEngine && (m = /^Mode(\d+)$/.exec(key)))
    return [`发动机模式${m[1]}`, `发动机第 ${m[1]} 号工作模式（如军用推力、加力或特殊状态）的定义块。`, `模式块的增删会改变可用工作模式与参数组合，具体表现取决于该模式下的推力与油耗设定。`, 'structure', 'medium'];
  if (isEngine && (m = /^Load(\d+)$/.exec(key)))
    return [`温度负荷段${m[1]}`, `发动机温度模型中第 ${m[1]} 个负荷段的参数块。`, `会改变升温与散热的计算分段，实际温度表现还取决于冷却设置与油门使用。`, 'mobility', 'medium'];
  if (isEngine && (m = /^Stage(\d+)$/.exec(key)))
    return [`增压级${m[1]}`, `多级增压器中第 ${m[1]} 级的参数块。`, `会影响该增压级的工作区间与增压效果，具体取决于整条增压曲线。`, 'mobility', 'medium'];
  if (isEngine && (m = /^RPM(\d+)$/.exec(key)))
    return [`压气机转速${m[1]}`, `压气机或增压器第 ${m[1]} 个转速档位的设定值。`, `会改变该档位下的增压与功率输出，实际表现取决于整台发动机调校。`, 'mobility', 'medium'];

  // ===== polar curves (aero / engine propeller / propeller) =====
  if (root === 'Aerodynamics') {
    const r = polarField(key, '', '该翼面', 'aerodynamics');
    if (r) return r;
  }
  if (isEngine) {
    const r = polarField(key, '桨叶', '螺旋桨', 'mobility');
    if (r) return r;
  }
  if (isProp) {
    const typeLevel = /^PropellerType/.test(root);
    const r = polarField(key, typeLevel ? '桨型' : '桨叶', typeLevel ? '该桨型' : '螺旋桨', 'mobility');
    if (r) return r;
  }

  // ===== engine named fields =====
  if (isEngine) {
    const E = engineNamed(key);
    if (E) return E;
  }
  // ===== propeller named fields =====
  if (isProp) {
    const P = propNamed(key);
    if (P) return P;
  }
  // ===== aerodynamics named fields =====
  if (root === 'Aerodynamics') {
    const A = aeroNamed(key);
    if (A) return A;
  }
  // ===== mass / tanks =====
  if (root === 'Mass') {
    const M = massNamed(key);
    if (M) return M;
  }
  if (root === 'SelfSealingTanks' && (m = /^tank(\d+)_dm$/.exec(key))) {
    return [`自封油箱${m[1]}损伤件`, `自封油箱 ${m[1]} 的损伤模型部件条目。`, `会影响该油箱被击中后的自封与损伤判定，具体防护还取决于箱体布置。`, 'armor', 'medium'];
  }
  // ===== passport =====
  if (root === 'Passport') {
    const P = passportNamed(key);
    if (P) return P;
  }
  // ===== damage parts / attachables / ammo stowages =====
  if ((root === 'DamageParts' || root === 'attachables' || root === 'ammoStowages') && /_dm$/.test(key)) {
    const base = partCn(key);
    const pk = partKind(key);
    const holder = root === 'attachables' ? '可附加外挂件列表' : (root === 'ammoStowages' ? '弹药架' : '损伤模型');
    const suffix = root === 'attachables' ? '' : '损伤件';
    let label = `${base}${suffix}`;
    if (label.length > 12) label = base;
    const plainMap = {
      decor: [
        `${holder}中「${base}」装饰件的定义条目。`,
        `${holder}里「${base}」这一装饰件的条目。`,
      ],
      crew: [
        `${holder}中「${base}」乘员部件的定义条目。`,
        `${holder}里登记的「${base}」乘员位条目。`,
      ],
      container: [
        `${holder}中「${base}」容器部件（油液或弹药）的定义条目。`,
        `${holder}里「${base}」这一油液或弹药容器的条目。`,
      ],
      armor: [
        `${holder}中「${base}」装甲部件的定义条目。`,
        `${holder}里「${base}」装甲部位的条目定义。`,
      ],
      system: [
        `${holder}中「${base}」功能或机械部件的定义条目。`,
        `${holder}里「${base}」这类功能件的条目定义。`,
      ],
      struct: [
        `${holder}中「${base}」结构部件的定义条目。`,
        `${holder}里「${base}」这一结构部位的条目定义。`,
      ],
    };
    const effMap = {
      decor: [
        `属于表现层外挂件增删，通常不作为防护或性能依据。`,
        `会影响该装饰件的显示与损伤表现，通常不作为防护依据。`,
      ],
      crew: [
        `条目增删会改变该乘员是否参与伤亡判定，具体效果取决于乘员舱布置。`,
        `会影响该乘员位的伤亡判定范围，实际效果取决于乘员舱位置与防护。`,
      ],
      container: [
        `条目增删会改变该容器的泄漏或殉爆判定，具体取决于装填与周围防护。`,
        `会影响该容器被命中后的泄漏或殉爆倾向，具体取决于装填与邻近部件。`,
      ],
      armor: [
        `条目增删会改变该部位是否参与装甲与命中判定，具体防护仍取决于厚度、材质与覆盖。`,
        `会影响该部位的防护与命中计算，实际效果仍取决于厚度、倾角与覆盖。`,
        `会改变该部位在装甲判定中的归属，真实防护还取决于材质与覆盖。`,
      ],
      system: [
        `条目增删会改变该部件被命中后的功能损坏判定，具体表现取决于损伤模型。`,
        `会影响该部件受损后的功能失效判定，具体表现取决于其损伤参数。`,
        `会改变该功能件是否参与损坏计算，实际效果取决于损伤模型。`,
      ],
      struct: [
        `条目增删会改变该部位的结构完整性与断裂判定，具体取决于结构参数。`,
        `会影响该部位的断裂与结构损伤判定，具体取决于结构参数。`,
        `会改变该结构部位是否参与断裂计算，实际表现取决于结构设定。`,
      ],
    };
    const kd = pk === 'decor' ? 'visual' : 'armor';
    return [label, pick(base + pk, plainMap[pk]), pick(pk + base, effMap[pk]), kd, 'medium'];
  }

  return null;
}

// ---------- engine named ----------
function engineNamed(key) {
  const map = {
    WaterTemperature: ['发动机水温', '发动机冷却液（水）的温度设定。', '会改变冷却系统的温度基准，实际散热表现还取决于散热器与环境。'],
    OilTemperature: ['滑油温度', '发动机滑油的温度设定。', '会影响滑油温度的起始或目标值，实际表现取决于散热与工况。'],
    OilTemperatureNoFlow: ['无流滑油温度', '无冷却气流状态下的滑油温度设定。', '会影响停车或低流量状态下的油温表现，具体取决于冷却模型。'],
    OilMinLevelThermalConductionCoeff: ['滑油最低导热', '滑油处于最低液位时的导热系数。', '会改变油温传导速度，具体表现取决于整体热模型。'],
    OilThermalConductionCrossCoeffTable: ['滑油交叉导热表', '滑油与相邻介质交叉导热的系数表。', '会影响各介质间的热交换，具体温度表现取决于整表取值。'],
    OilThermostatInertia: ['油温节温惯性', '滑油节温阀的响应惯性参数。', '会改变油温调节的迟滞，具体表现取决于节温设定。'],
    WaterMinThermostatThermalConductionCoeff: ['节温器最小导热', '水温节温器在最小开度时的导热系数。', '会影响暖机与过热的过渡，具体表现取决于冷却循环。'],
    WaterMinRadiatorThermalConductionCoeff: ['散热器最小导热', '散热器在最小流量时的导热系数。', '会影响散热效率下限，实际表现取决于气流与水温。'],
    WaterThermostatSetPoint: ['水温节温设定', '水温节温器开始动作的设定温度。', '会改变冷却系统介入的温度点，具体表现取决于散热能力。'],
    RecoverTime: ['温度恢复时间', '温度回落到正常区间所需的恢复时间。', '会影响过热后的恢复节奏，具体取决于散热与工况。'],
    ConsumptionMult: ['油耗倍率', '发动机燃油消耗的倍率系数。', '会改变同工况下的耗油速度，实际续航还取决于油箱容量与飞行剖面。'],
    FuelConsumptionOnIdle: ['怠速油耗', '怠速状态下的燃油消耗量。', '会影响地面待机与低速段的耗油，具体取决于使用方式。'],
    ConsumptionOmegaMinCoeff: ['最小转速油耗', '最小转速对应的油耗系数。', '会改变低转速段的耗油，具体表现取决于整条油耗曲线。'],
    MinThrMult: ['最小推力倍率', '油门最小位置时可用推力的倍率。', '会影响收油门后的残余推力与减速特性，具体取决于整机阻力。'],
    TorqueMultMaxRpm: ['最大转速扭矩', '最大转速下的扭矩倍率。', '会改变高转速时的扭矩输出，实际加速表现还取决于传动与重量。'],
    TorqueZeroOmegaMult: ['零转速扭矩', '转速为零时残余扭矩的倍率。', '会影响起步与静止状态的受力，具体取决于传动模型。'],
    PowerConstRPM0: ['恒功率转速0', '恒功率段第 0 个转速参考值。', '会改变功率-转速曲线的拐点，具体表现取决于整台发动机调校。'],
    TurboChargerRPMMaxAllowed: ['涡轮转速上限', '涡轮增压器允许的最高转速。', '会影响高负荷下的增压上限，具体表现取决于增压曲线与高度。'],
    AllowAutoTurboCharger: ['自动增压允许', '是否允许自动调节涡轮增压的开关。', '会改变增压控制方式，具体表现取决于驾驶操作。'],
    fromSuperchargerRPM: ['增压级切换转速', '切换到该增压级所需的增压器转速。', '会改变换级时机，实际表现取决于高度与油门使用。'],
    fromRPM: ['增压级切换转速', '切换到该增压级所需的发动机转速。', '会改变换级时机，实际表现取决于高度与油门使用。'],
    Ceiling1: ['增压高度上限1', '压气机第 1 档工作高度上限。', '会影响该档增压的有效高度范围，具体取决于整条高度曲线。'],
    CarbueretorType: ['化油器类型', '化油器（供油方式）的类型枚举。', '会改变供油与负过载表现，具体取决于发动机设定。'],
    Mixer: ['混合气块', '混合气（油气比）调节的配置块。', '属于发动机子配置结构，会改变混合比调节逻辑。'],
    HasOil: ['滑油系统标志', '该发动机是否配备滑油系统的标志。', '会决定是否启用滑油温度与损伤逻辑，具体取决于整机配置。'],
    NoFlowMode: ['无气流模式', '无冷却气流时的温度处理模式。', '会影响停车或受损后的升温表现，具体取决于冷却模型。'],
    RadiatorMode0: ['散热器模式0', '散热器第 0 种工作模式的设定。', '会改变散热控制逻辑，实际表现取决于冷却需求。'],
    EngineAcceleration: ['发动机加速性', '发动机从低功率到高功率的加速响应参数。', '会影响油门响应快慢，具体表现取决于转速与增压建立。'],
    RPMAfterburner: ['加力转速', '加力状态下的目标转速。', '会改变加力时的转速水平，具体推力取决于加力推力曲线。'],
    ATA1: ['增压压力1', '第 1 增压级的绝对增压压力设定。', '会影响该级的进气压力与功率，具体表现取决于高度与转速。'],
    CoaxProps: ['共轴螺旋桨标志', '是否为共轴反转螺旋桨的标志。', '属于螺旋桨结构开关，会改变桨叶配置与效率分配。'],
    Mass: ['发动机质量', '单台发动机的质量。', '会影响整机重量与重心，具体表现取决于安装位置与总重。'],
    VelocityType: ['推力表类型', '推力-速度表的索引类型（如真空速或马赫数）。', '会改变推力查表方式，具体影响取决于表格取值。'],
    Nozzle0: ['喷口配置块0', '第 0 组矢量喷口的参数块。', '属于子结构增删，会改变可用喷口通道与联动配置。'],
    Afterburner: ['加力燃烧室块', '加力燃烧室（后燃器）的参数块。', '属于子结构增删，会改变加力相关参数是否生效。'],
    Temperature: ['温度模型块', '发动机温度（水/油/缸温）模型的参数块。', '属于子结构增删，会决定整套温度逻辑是否启用。'],
    Automatic: ['灭火器自动', '灭火系统是否自动触发的开关。', '会改变灭火触发方式，实际效果取决于灭火剂与火情。'],
    Num: ['灭火器数量', '灭火器/灭火瓶的数量。', '会影响可用的灭火次数，具体表现取决于损伤与火情。'],
    UseTime: ['灭火时长', '单次灭火作用持续时间。', '会影响灭火覆盖时间，具体效果取决于火势与系统设定。'],
    Power: ['灭火器功率', '灭火系统的灭火能力参数。', '会影响灭火成功率倾向，具体取决于火情规模。'],
    ExtinguisherNum: ['灭火器数量', '灭火器/灭火瓶的数量。', '会影响可用的灭火次数，具体表现取决于损伤与火情。'],
    PropPos: ['螺旋桨位置表', '多螺旋桨布局中各桨的位置表。', '属于布局配置增删，会改变桨叶位置与推力轴线。'],
    GovernorSpeed: ['调速器转速', '螺旋桨调速器的目标转速。', '会改变定速桨维持的转速，实际推力取决于桨距与速度。'],
    PhiMax: ['最大桨距角', '桨叶可达的最大桨距角。', '会限制高距位效率，具体表现取决于调速器与飞行状态。'],
    PropPhi2: ['桨距角2', '第 2 号桨叶的桨距角设定。', '会改变该桨叶的迎风角度，具体效率取决于转速与速度。'],
    PropWidth3: ['桨叶宽度3', '第 3 号桨叶的弦长/宽度设定。', '会影响该桨叶的拉力与阻力，具体表现取决于整体桨型。'],
    hasCommonRadiator: ['共用散热器开关', '是否使用共用散热器的开关。', '会改变散热系统的共用方式，实际表现取决于冷却布局。'],
    hasThrustReverseControl: ['反推控制开关', '是否提供推力反向控制的开关。', '会决定能否使用反推，具体效果取决于反推机构。'],
    hasOilRadiatorControl: ['滑油散热开关', '是否提供滑油散热器控制的开关。', '会改变滑油温度管理方式，具体表现取决于散热能力。'],
    reverseToThrottleLim: ['反推油门限制', '反推状态下油门允许范围的限制表。', '会限制反推时的可用油门，具体表现取决于反推机构。'],
    RPMAmplitude0: ['转速振幅表0', '第 0 组转速振幅（波动）表。', '会影响转速波动幅度，具体表现取决于整台发动机调校。'],
    dvVtol: ['垂直起降增量', '垂直起降（矢量）控制的偏转增量。', '会改变垂直推力分配，具体取决于喷口布局与重量。'],
    ThrottleRPMAuto1: ['自动油门转速1', '自动油门模式下第 1 档目标转速。', '会改变自动油门的转速目标，实际推力取决于该档设定。'],
    ThrottleRPMAuto4: ['自动油门转速4', '自动油门模式下第 4 档目标转速。', '会改变自动油门的转速目标，实际推力取决于该档设定。'],
    AileronsToThrustDeflection: ['副翼推力偏转', '副翼输入引起的矢量推力偏转量。', '会改变滚转时的推力矢量参与度，具体表现取决于喷口配置。'],
    ElevatorToThrustDeflection: ['升降舵推力偏转', '升降舵输入引起的矢量推力偏转量。', '会改变俯仰时的推力矢量参与度，具体取决于喷口配置。'],
    ElevatorToThrust: ['升降舵推力偏转', '升降舵输入与矢量推力的关联表。', '会改变俯仰时的推力矢量参与度，具体取决于喷口配置。'],
    RudderToThrust: ['方向舵推力偏转', '方向舵输入引起的矢量推力偏转量。', '会改变偏航时的推力矢量参与度，具体取决于喷口配置。'],
    VtolToThrust: ['垂直推力偏转', '垂直起降控制引起的推力偏转量。', '会改变垂直推力分配，具体取决于喷口与重量。'],
    ReverseToThrust: ['反推推力表', '反推状态下的推力分配表。', '会影响反推减速效果，具体取决于反推机构与地面状态。'],
    ReverseToThrustDeflection: ['反推偏转', '反推状态下的喷流偏转设定。', '会改变反推气流方向，具体效果取决于机构布置。'],
    Horizontal: ['喷口水平范围表', '矢量喷口在水平方向的角度范围表。', '会改变水平偏转的可用范围，具体取决于喷口结构。'],
    Rudder: ['喷口方向舵权重', '喷口偏转受方向舵输入影响的权重。', '会改变偏航时矢量推力的参与度，具体取决于喷口配置。'],
    Vtol: ['喷口垂直权重', '喷口偏转对垂直推力贡献的权重。', '会改变垂直推力分配，具体取决于喷口布局。'],
    AileronsToThrustDeflection: ['副翼推力偏转', '副翼输入引起的矢量推力偏转量。', '会改变滚转时的推力矢量参与度，具体取决于喷口配置。'],
    AirbrakeToThrust: ['减速板推力偏转', '减速板输入与矢量推力偏转的关联表。', '会改变开减速板时的推力矢量参与度，具体取决于喷口配置。'],
  };
  const isArr = key.endsWith('[]');
  const k = key.replace(/\[\]$/, '');
  if (map[k]) {
    const [label, plain, effect] = map[k];
    const outLabel = isArr && !label.endsWith('表') ? label + '表' : label;
    const kk = /块|开关$|标志$/.test(outLabel) ? 'structure' : 'mobility';
    return [outLabel, plain, effect, kk, 'medium'];
  }
  const m = /^RPMAmplitude(\d+)$/.exec(key.replace(/\[\]$/, ''));
  if (m) return [`转速振幅表${m[1]}`, `第 ${m[1]} 组转速振幅（波动）表。`, `会影响转速波动幅度，具体表现取决于整台发动机调校。`, 'mobility', 'medium'];
  return null;
}

// ---------- propeller named ----------
function propNamed(key) {
  const map = {
    Radius: ['螺旋桨半径', '螺旋桨的半径（桨叶长度）。', '会影响桨盘面积与拉力，实际推力还取决于转速与桨距。'],
    NumBlades: ['桨叶数量', '螺旋桨的桨叶数量。', '会改变拉力与效率特性，具体表现取决于桨型与转速。'],
    Coaxial: ['共轴双桨标志', '是否为共轴双桨结构的标志。', '属于结构开关，会改变前后桨的相互影响与效率。'],
    BladeAngleMax: ['桨叶最大角', '桨叶可达的最大安装角。', '会限制高距位效率，具体表现取决于调速器与飞行状态。'],
    ForceToBladeAngle: ['受力转桨距', '气动力对桨距（桨叶角）的反馈影响。', '会改变桨距随受力变化的程度，具体表现取决于调速器。'],
    PitchDamping: ['桨距阻尼', '桨距变化的阻尼系数。', '会影响变距响应速度与稳定性，具体取决于调速器设定。'],
    RollDamping: ['滚转阻尼', '螺旋桨产生的滚转阻尼。', '会改变滚转惯性感，具体表现取决于桨型与转速。'],
    RotationToAirflow: ['旋转气流耦合', '螺旋桨旋转对气流方向的耦合系数。', '会影响桨后气流与机翼干扰，具体表现取决于布局。'],
    DampingMultByFlow: ['阻尼随流倍率', '阻尼随气流速度变化的倍率。', '会改变不同速度下的阻尼表现，具体取决于整条曲线。'],
    VortexRingVFlowToReturnDist: ['涡环回流距离', '涡环状态回流影响的距离参数。', '会影响大迎角/低速时的气流干扰，具体表现取决于飞行状态。'],
    FlapCompensatorEfficiency: ['襟翼补偿效率', '襟翼对桨叶气流补偿的效率系数。', '会改变放襟翼时的拉力损失补偿，具体取决于布局。'],
    FlyBarStabilizationMult: ['稳定杆增稳倍率', '稳定杆（飞杆）对桨距的增稳倍率。', '会影响旋翼/桨叶的稳定性，具体表现取决于操控输入。'],
    ScreenEffectVelMult: ['遮蔽效应速度倍率', '机体对桨盘遮蔽效应随速度的倍率。', '会改变不同速度下的拉力损失，具体取决于布局。'],
    Aoa0: ['基准迎角', '桨叶的基准迎角（零升迎角参考）。', '会改变桨叶受力基准，具体效率取决于转速与速度。'],
    PitchMax: ['最大桨距', '调速器允许的最大桨距角。', '会限制高距位拉力，具体表现取决于飞行状态与调速器。'],
    GovernorSpeed: ['调速器转速', '定速桨调速器维持的目标转速。', '会改变桨叶维持的转速，实际推力取决于桨距与速度。'],
    GovernorMaxParam: ['调速器上限', '调速器允许的最大调节参数。', '会限制变距范围，具体表现取决于桨距设定。'],
    GovernorAfterburnerParam: ['调速器加力参数', '加力状态下调速器的参数修正。', '会改变加力时的桨距/转速控制，具体取决于整机设定。'],
    HasAutoPitchControl: ['自动桨距开关', '是否具备自动桨距控制的开关。', '会决定能否自动变距，具体表现取决于调速器逻辑。'],
    HasFeatheringControl: ['顺桨控制开关', '是否具备顺桨（feathering）控制的开关。', '会影响单发失效后的阻力，具体效果取决于螺旋桨机构。'],
    HasPitchCoaxialDiffControl: ['共轴差动桨距', '是否支持共轴桨差动桨距的开关。', '会改变共轴桨的扭矩配平方式，具体取决于控制逻辑。'],
    Controls: ['螺旋桨控制块', '螺旋桨控制（桨距/顺桨等）配置块。', '属于子结构增删，会决定可用控制项。'],
    Damage: ['螺旋桨损伤块', '螺旋桨损伤与失效参数块。', '属于子结构增删，会影响桨叶受损后的表现。'],
    CriticalIas: ['临界指示空速', '螺旋桨受损/失效判定的临界指示空速。', '会影响该判定发生的速度条件，具体取决于损伤模型。'],
    AirFlowSolver: ['气流求解器', '桨叶气流解算方式的类型枚举。', '属于算法选择项，会改变气流建模方式。'],
    ArcadeTangAirFlowMin: ['街机切流下限', '街机模式下切向气流的下限值。', '会改变街机模式的桨叶气流简化，具体表现取决于模式设定。'],
    BladePitch2: ['桨叶桨距2', '第 2 号桨叶的桨距角设定。', '会改变该桨叶迎风角度，具体效率取决于转速与速度。'],
  };
  if (map[key]) {
    const [label, plain, effect] = map[key];
    const kk = /块|开关$|标志$/.test(label) ? 'structure' : 'mobility';
    return [label, plain, effect, kk, 'medium'];
  }
  let m;
  if ((m = /^BladePitch(\d+)$/.exec(key))) return [`桨叶桨距${m[1]}`, `螺旋桨第 ${m[1]} 号桨叶的桨距角设定。`, `会改变该桨叶的迎风角度与效率，具体推力还取决于转速与飞行速度。`, 'mobility', 'medium'];
  if ((m = /^BladePitch(\d+)\[\]$/.exec(key))) return [`桨叶桨距表${m[1]}`, `第 ${m[1]} 组桨叶桨距角表。`, `会改变各桨叶的迎风角度，具体推力取决于转速与飞行速度。`, 'mobility', 'medium'];
  if ((m = /^BladeWidth(\d+)$/.exec(key))) return [`桨叶宽度${m[1]}`, `第 ${m[1]} 号桨叶的弦长/宽度设定。`, `会影响该桨叶的拉力与阻力，具体表现取决于整体桨型。`, 'mobility', 'medium'];
  if ((m = /^AirFlow(\d+)$/.exec(key))) return [`桨叶气流${m[1]}`, `桨叶气流模型中第 ${m[1]} 组气流参数。`, `会改变该组气流下的拉力/阻力计算，具体表现取决于整条曲线。`, 'mobility', 'medium'];
  if ((m = /^AirFlow(\d+)\[\]$/.exec(key))) return [`桨叶气流表${m[1]}`, `桨叶气流模型中第 ${m[1]} 组气流参数表。`, `会改变该组气流下的拉力/阻力计算，具体表现取决于整条曲线。`, 'mobility', 'medium'];
  if ((m = /^PitchCyclicPitchAngles(\[\])?$/.exec(key))) return ['周期桨距角表', '周期变距中桨距角的对应表。', '会改变周期变距的响应，具体表现取决于旋翼/桨叶配置。', 'mobility', 'medium'];
  if ((m = /^PitchCyclicRollAngles(\[\])?$/.exec(key))) return ['周期滚转桨距表', '周期变距中滚转方向的桨距角表。', '会改变滚转操纵的桨距响应，具体取决于旋翼/桨叶配置。', 'mobility', 'medium'];
  if ((m = /^PitchDamping(\[\])?$/.exec(key))) return ['桨距阻尼表', '桨距变化的阻尼参数表。', '会影响变距响应速度与稳定性，具体取决于调速器设定。', 'mobility', 'medium'];
  if ((m = /^FlapCompensatorEfficiency(\[\])?$/.exec(key))) return ['襟翼补偿效率表', '襟翼对桨叶气流补偿效率的分段表。', '会改变放襟翼时的拉力损失补偿，具体取决于布局。', 'mobility', 'medium'];
  if ((m = /^VortexRingVFlowMult(\[\])?$/.exec(key))) return ['涡环流倍率表', '涡环状态下气流影响的倍率表。', '会影响大迎角/低速时的气流干扰，具体表现取决于飞行状态。', 'mobility', 'medium'];
  if ((m = /^ArcadeAxialAirFlowRange\[\]$/.exec(key))) return ['街机轴流范围表', '街机模式下轴向来流范围的简化表。', '会改变街机模式的气流建模范围，具体表现取决于模式设定。', 'mobility', 'medium'];
  if (key === 'ArcadeTangAirFlowMax') return ['街机切流上限', '街机模式下切向气流的上限值。', '会改变街机模式的桨叶气流简化，具体表现取决于模式设定。', 'mobility', 'medium'];
  return null;
}

// ---------- aerodynamics named ----------
function aeroNamed(key) {
  const map = {
    AnglesYaw: ['偏转偏航角', '操纵面偏转在偏航方向上的等效角度。', '会改变该操纵面的偏航分量，具体表现取决于整机气动。'],
    'AnglesYaw[]': ['偏转偏航角表', '操纵面偏航方向偏转角的分段表。', '会改变该操纵面的偏航响应，具体表现取决于整机气动。'],
    'AnglesMultiplierRoll[]': ['滚转偏转倍率表', '操纵面滚转方向偏转的倍率表。', '会改变滚转操纵效率，具体手感取决于整机气动与惯性。'],
    SensitivityWingAoa: ['机翼迎角敏感度', '机翼迎角对操纵输入的敏感度。', '会影响迎角变化的跟随快慢，具体表现取决于整机气动。'],
    Presents: ['襟翼档位标志', '襟翼轴某一档位（如格斗、着陆）是否存在/可用的标志。', '属于档位结构变化，会改变可用襟翼档位。'],
    Combat: ['格斗襟翼档', '襟翼轴上的格斗（combat）档位配置块。', '属于档位结构增删，会改变可用襟翼档位与其参数。'],
    Retracted: ['收起襟翼档', '襟翼轴上的收起（retracted）档位配置块。', '属于档位结构增删，会改变可用襟翼档位与其参数。'],
    Areas: ['气动面积块', '各翼面气动面积的配置块。', '属于子结构增删，会决定面积参数是否参与计算。'],
    Fin: ['垂直尾翼块', '垂直尾翼（Fin）的气动参数块。', '属于子结构增删，会影响航向稳定性相关参数是否生效。'],
    FuselagePlane: ['机身气动块', '机身作为升力面时的气动参数块。', '属于子结构增删，会改变机身升力/阻力的建模方式。'],
    SpinClLoss: ['尾旋升力损失', '进入尾旋状态时的升力损失系数。', '会影响尾旋中的升力表现，具体取决于整机气动。'],
    VFocusMultiplier: ['焦点倍率', '气动焦点位置的倍率修正。', '会改变纵向静稳定裕度，具体表现取决于整机布局。'],
    DownwashCoeff: ['下洗系数', '机翼对尾翼下洗影响的系数。', '会改变尾翼有效迎角，具体表现取决于布局与飞行状态。'],
    SweptAngle: ['机翼后掠角', '机翼后掠角设定。', '会影响临界马赫与升阻特性，具体表现取决于整机气动。'],
    'chutePos[]': ['减速伞位置表', '减速伞连接点位置的坐标表。', '属于位置配置变化，会影响开伞后的受力与姿态。'],
    'FlapsShift[]': ['襟翼位移表', '放襟翼导致的焦点/升力中心位移表。', '会改变放襟翼时的配平变化，具体取决于襟翼布局。'],
    FlapsPolarBlending: ['襟翼极曲线混合', '襟翼极曲线与主翼极曲线的混合系数。', '会改变放襟翼后的气动过渡，具体表现取决于襟翼档位。'],
    FlapsPolarBlending2: ['襟翼极曲线混合2', '第二组襟翼极曲线混合系数。', '会改变放襟翼后的气动过渡，具体表现取决于襟翼档位。'],
    AirbrakesShift: ['减速板位移', '打开减速板引起的气动中心位移。', '会改变开减速板时的配平变化，具体取决于减速板布局。'],
    SensitivityMultiplier1: ['操纵敏感度1', '第 1 档操纵输入的敏感度倍率。', '会改变该档的操纵响应，具体手感取决于整组敏感度设定。'],
    SensitivityMultiplier4: ['操纵敏感度4', '第 4 档操纵输入的敏感度倍率。', '会改变该档的操纵响应，具体手感取决于整组敏感度设定。'],
    SensitivityMultiplier0: ['操纵敏感度0', '第 0 档操纵输入的敏感度倍率。', '会改变该档的操纵响应，具体手感取决于整组敏感度设定。'],
  };
  if (map[key]) {
    const [label, plain, effect] = map[key];
    const kind = ['Combat', 'Retracted', 'Presents', 'Areas', 'Fin', 'FuselagePlane'].includes(key) ? 'structure' : 'aerodynamics';
    return [label, plain, effect, kind, 'medium'];
  }
  let m;
  if ((m = /^AnglesMultiplierRoll(\[\])$/.exec(key))) return ['滚转偏转倍率表', '操纵面滚转方向偏转的倍率表。', '会改变滚转操纵效率，具体手感取决于整机气动与惯性。', 'aerodynamics', 'medium'];
  if ((m = /^AnglesMultiplierPitch2D(\d+)$/.exec(key))) return [`俯仰偏转2D系数${m[1]}`, `俯仰方向二维偏转映射中的第 ${m[1]} 组系数。`, '会改变俯仰操纵的偏转映射，具体表现取决于整机气动。', 'aerodynamics', 'medium'];
  if ((m = /^AnglesMultiplierPitch2D(\d+)\[\]$/.exec(key))) return [`俯仰偏转2D表${m[1]}`, `俯仰方向二维偏转映射中的第 ${m[1]} 组表。`, '会改变俯仰操纵的偏转映射，具体表现取决于整机气动。', 'aerodynamics', 'medium'];
  if ((m = /^SensitivityMultiplier(\d+)$/.exec(key))) return [`操纵敏感度${m[1]}`, `第 ${m[1]} 档操纵输入的敏感度倍率。`, '会改变该档的操纵响应，具体手感取决于整组敏感度设定。', 'aerodynamics', 'medium'];
  if ((m = /^SensitivityMultiplier(\d+)\[\]$/.exec(key))) return [`操纵敏感度表${m[1]}`, `第 ${m[1]} 组操纵敏感度分段表。`, '会改变该档区间的操纵响应，具体手感取决于整组敏感度设定。', 'aerodynamics', 'medium'];
  return null;
}

// ---------- mass named ----------
function massNamed(key) {
  let m;
  if (key === 'EmptyMass') return ['空载质量', '载具的空载质量（不含燃料与挂载）。', '会改变加速、爬升与操控惯性，具体表现还取决于动力与气动。', 'mobility', 'high'];
  if (key === 'AdvancedMass') return ['高级质量配置', '按部件与载荷细化质量分配的高级配置项。', '属于质量模型结构开关，会影响整机质量分布的算法。', 'structure', 'medium'];
  if (key === 'MinimalLoadFactor0' || key === 'MinimalLoadFactor') return ['最小载荷系数', '允许的最小（负向）载荷系数限制。', '会影响负过载极限与结构判定，具体取决于机体强度设定。', 'mobility', 'medium'];
  if (key === 'WingCritOverload') return ['机翼临界过载', '机翼结构可承受的临界过载值。', '会影响机翼在过载下的损毁阈值，具体取决于结构参数。', 'mobility', 'medium'];
  if (key === 'FlapsDestructionIndSpeedP0') return ['襟翼破坏速度', '襟翼开始被判定破坏的指示空速阈值。', '会影响放襟翼时的速度上限与破坏判定，具体取决于襟翼档位。', 'aerodynamics', 'medium'];
  if ((m = /^tank(\d+)_capacity$/.exec(key))) return [`${m[1]}号油箱容量`, `第 ${m[1]} 号油箱的容量设定。`, '会改变可用燃油量与续航，具体还取决于油耗与飞行剖面。', 'mobility', 'high'];
  if ((m = /^tank(\d+)_external$/.exec(key))) return [`${m[1]}号外挂油箱`, `第 ${m[1]} 号油箱是否为外挂（可抛放）油箱的设定。`, '会影响外挂油箱的挂载与抛弃逻辑，具体取决于挂载配置。', 'structure', 'medium'];
  if ((m = /^tank(\d+)_priority$/.exec(key))) return [`${m[1]}号油箱优先级`, `多油箱供油顺序中第 ${m[1]} 号油箱的优先级。`, '会改变燃油消耗顺序与重心变化过程，具体取决于供油逻辑。', 'mobility', 'medium'];
  if (/_dm$/.test(key)) {
    const base = partCn(key);
    const pl = pick(base + 'm', [
      `质量分配中「${base}」部件的质量条目。`,
      `质量分配表里「${base}」这一部件的质量设定。`,
    ]);
    const ef = pick('m' + base, [
      '会改变该部件质量与整机重心分布，进而影响操控惯性，具体取决于总重与载荷。',
      '会影响整机重心与转动惯量，实际手感还取决于总重与挂载分布。',
    ]);
    return [`${base}质量`, pl, ef, 'mobility', 'medium'];
  }
  return null;
}

// ---------- passport ----------
function passportNamed(key) {
  const map = {
    'maxSpeedWep[][]': ['WEP最大速度表', '性能档案中按高度与模式给出的加力（WEP）最大速度表。', '属于档案/数据卡数值，通常用于展示与校验，不必然直接改变飞行模型。'],
    'maxRollRateLeft[][]': ['左滚转率表', '性能档案中按条件给出的最大左滚转率表。', '属于档案/数据卡数值，通常用于展示与校验，不必然直接改变飞行模型。'],
    'maxRollRateRight[]': ['右滚转率表', '性能档案中按条件给出的最大右滚转率表。', '属于档案/数据卡数值，通常用于展示与校验，不必然直接改变飞行模型。'],
    climbSpeedNum: ['爬升性能数值', '性能档案中的爬升性能数值（爬升率或爬升速度）。', '属于档案/数据卡数值，通常用于展示与校验，不必然直接改变飞行模型。'],
    speedWEP0: ['WEP速度档0', '性能档案中第 0 档的加力（WEP）速度值。', '属于档案/数据卡数值，通常用于展示与校验，不必然直接改变飞行模型。'],
    minTurnTimeWep: ['WEP最小盘旋时间', '性能档案中加力状态下的最小盘旋（转弯）时间。', '属于档案/数据卡数值，通常用于展示与校验，不必然直接改变飞行模型。'],
    speedType1: ['速度类型1', '性能档案速度值的类型/模式标记。', '属于档案字段标记变化，通常不影响实际飞行性能。'],
    turnTimeFlaps: ['襟翼盘旋时间', '性能档案中放下襟翼时的盘旋时间。', '属于档案/数据卡数值，通常用于展示与校验，不必然直接改变飞行模型。'],
  };
  if (map[key]) return [...map[key], 'reference', 'medium'];
  const m = /^alt(\d+)$/.exec(key);
  if (m) return [`档案高度档${m[1]}`, `性能档案中第 ${m[1]} 个高度分层值。`, '属于档案/数据卡数值，通常用于展示与校验，不必然直接改变飞行模型。', 'reference', 'medium'];
  return null;
}
