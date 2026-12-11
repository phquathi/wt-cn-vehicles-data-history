const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const input = JSON.parse(fs.readFileSync(path.join(ROOT, 'input/chunk-03.json'), 'utf8'));
const E = (label, plain, effect, impactKind, confidence) => ({ label, plain, effect, impactKind, confidence });

// ---------- Engine families ----------
function engineCoeff(pref, i, j, engineTag) {
  const map = {
    ThrAftMaxCoeff: ['加力推力', '加力状态下', '推力'],
    TrqAftMaxCoeff: ['加力扭矩', '加力状态下', '扭矩'],
    ThrustMaxCoeff: ['最大推力', '非加力最大状态下', '推力'],
    TorqueMaxCoeff: ['最大扭矩', '非加力最大状态下', '扭矩'],
  };
  const [short, state, metric] = map[pref];
  const tag = engineTag ? `${engineTag}` : '';
  return E(
    `${tag}${short}系数${i}-${j}`,
    `${state}${metric}系数二维表中索引 ${i}-${j} 的取值。`,
    `调整该格会改变对应工况下的${metric}插值结果，具体影响取决于整张系数表与发动机调校。`,
    'mobility', 'high'
  );
}

function engineType0(f) {
  const k = f.key;
  let m;
  if ((m = k.match(/^(ThrAftMaxCoeff|ThrustMaxCoeff|TorqueMaxCoeff|TrqAftMaxCoeff)_(\d+)_(\d+)$/))) {
    return engineCoeff(m[1], m[2], m[3], '');
  }
  if ((m = k.match(/^Altitude_(\d+)$/))) {
    return E(`推力高度点${m[1]}`, `最大推力表中第 ${m[1]} 个高度采样点。`,
      '变化会改变对应高度附近的推力插值，具体表现取决于整张高度表。', 'mobility', 'high');
  }
  if ((m = k.match(/^Velocity_(\d+)$/))) {
    return E(`推力速度点${m[1]}`, `最大推力表中第 ${m[1]} 个速度采样点。`,
      '变化会改变对应速度附近的推力插值，具体表现取决于整张速度表。', 'mobility', 'high');
  }
  const T = {
    TurbineTimeConstantMult: ['涡轮时间常数倍率', '涡轮发动机转速响应的时间常数倍率。', '影响油门响应与涡轮加速快慢，具体手感取决于发动机整体调校。', 'mobility', 'high'],
    TorqueMultMaxRpm: ['最大转速扭矩倍率', '最大转速工况下的扭矩倍率。', '影响该工况的输出扭矩，具体动力表现还取决于传动与螺旋桨。', 'mobility', 'high'],
    minTime: ['阶段最短时间', '发动机工况或档位切换阶段的最短持续时间。', '影响切换过渡的快慢，属于控制时序参数。', 'mobility', 'medium'],
    'iasToVtolLim[]': ['空速转垂直限制', '由指示空速映射到垂直起降模式限制的表格。', '影响垂直起降模式与速度限制的衔接，具体表现取决于动力配置。', 'mobility', 'medium'],
    'vtolToThrottleLim[]': ['垂直起降油门限制', '垂直起降模式下油门限制的映射表。', '影响垂直起降时的可用推力范围，具体表现取决于发动机配置。', 'mobility', 'medium'],
    RPMMax: ['最大转速', '发动机允许的最大转速。', '影响高转速工况的功率与响应，具体表现取决于发动机整体调校。', 'mobility', 'high'],
    AfterburnerBoost: ['加力增推比', '加力燃烧室相对额定状态的增推比例。', '影响加力推力水平与耗油，具体表现取决于发动机调校。', 'mobility', 'high'],
    AfterburnerManifoldPressure: ['加力歧管压力', '加力燃烧室工作的歧管压力参数。', '影响加力点火与推力输出条件，具体表现取决于发动机调校。', 'mobility', 'high'],
    RPM1: ['转速参数1', '压气机或发动机第 1 组转速参数。', '影响对应工况的转速设定，具体表现取决于发动机整体调校。', 'mobility', 'high'],
    RPM3: ['转速参数3', '压气机或发动机第 3 组转速参数。', '影响对应工况的转速设定，具体表现取决于发动机整体调校。', 'mobility', 'high'],
    CompressorPressureAtRPM0: ['压气机压力0', '0 号转速采样点对应的压气机压力。', '影响压气机供气与推力计算，具体表现取决于整台发动机。', 'mobility', 'high'],
    FuelConsumptionOnFullThr: ['全油门油耗', '全油门状态下的燃油消耗率。', '影响耗油速度与航程，具体表现还取决于油箱与飞行状态。', 'mobility', 'high'],
    Mode1: ['工况模式1', '发动机第 1 工况模式的参数集合。', '影响该模式下的动力输出逻辑，具体表现取决于整套发动机参数。', 'mobility', 'medium'],
    Mode8: ['工况模式8', '发动机第 8 工况模式的参数集合。', '影响该模式下的动力输出逻辑，具体表现取决于整套发动机参数。', 'mobility', 'medium'],
    PowerConstRPMCurvature0: ['恒转速功率曲率0', '恒转速功率曲线的曲率修正参数。', '影响功率随转速变化的曲线形状，具体表现取决于发动机调校。', 'mobility', 'medium'],
    PowerConstRPM1: ['恒转速功率1', '第 1 组恒转速功率参数。', '影响恒转速工况的出力，具体表现取决于发动机整体调校。', 'mobility', 'medium'],
    CompressorOmegaFactorSq: ['压气机角速度系数', '压气机角速度平方修正系数。', '影响压气机换算转速与供气，具体表现取决于发动机调校。', 'mobility', 'medium'],
    DegradationTime_10_5: ['性能衰减时间表', '发动机性能随使用时间衰减的参数表。', '影响长时间运行后的出力下降，具体表现取决于维护与工况。', 'mobility', 'medium'],
    HalfHealthWaterTemperatureToleranceDecrease: ['半损水温容差下降', '发动机半损状态下水温容差的下降值。', '影响受损后冷却系统的容忍范围，具体表现取决于损伤与散热。', 'mobility', 'medium'],
    hasRadiatorControl: ['散热器控制', '是否具备散热器控制的开关。', '决定散热器可否调节，属于功能配置。', 'mobility', 'high'],
    IsWaterCooled: ['水冷发动机', '是否为水冷发动机的开关。', '影响冷却方式与热模型，属于结构配置。', 'mobility', 'high'],
    Main: ['发动机主配置', '涡桨或涡轴发动机的主参数节点。', '整体增删会替换发动机主配置，具体性能取决于子参数。', 'structure', 'medium'],
    NoIgnitionWaterHeatProducingFactor: ['未点火水温产热', '未点火状态下冷却液摩擦产热的系数。', '影响冷启动与滑行时的温升，具体表现取决于发动机状态。', 'mobility', 'medium'],
    OilRadiatorEffectPower: ['滑油散热器效率', '滑油散热器散热能力的指数。', '影响滑油温度控制，具体表现取决于散热与工况。', 'mobility', 'medium'],
    RPMAmplitude1: ['转速振幅1', '发动机转速振幅包线第 1 组参数。', '影响转速波动表现，具体手感取决于发动机调校。', 'mobility', 'medium'],
    Stage5: ['增压阶段5', '发动机第 5 增压或工况阶段的配置。', '影响该阶段的增压与动力衔接，具体表现取决于整台发动机。', 'mobility', 'medium'],
    ThrottleOmegaPidInputLim: ['油门输入限幅', '自动油门角速度控制器的输入限幅。', '影响自动油门调节范围，具体表现取决于控制参数。', 'mobility', 'medium'],
    TorqueZeroOmegaMult: ['零转速扭矩倍率', '零角速度附近的扭矩倍率。', '影响起步与低转速扭矩，具体表现取决于动力与传动。', 'mobility', 'medium'],
    WaterBoilingTemperature: ['冷却液沸点', '冷却液的沸腾温度阈值。', '影响高负荷下的冷却余量，具体表现取决于散热与工况。', 'mobility', 'high'],
    WaterThermalConductionCrossCoeffTable: ['水冷导热系数表', '冷却液热传导的交叉系数表。', '影响热交换计算，具体表现取决于冷却系统整体。', 'mobility', 'medium'],
    AutoThrottle: ['自动油门配置', '发动机自动油门控制器的参数节点。', '整体增删会替换自动油门逻辑，具体表现取决于子参数。', 'structure', 'medium'],
    ATA3: ['未知压气机参数', '字段名 ATA3 的具体含义不明确，按原始压气机参数保留。', '无法从名称确定作用，建议结合上下文与实测判断。', 'unknown', 'low'],
    AfterburnerBoostMul0: ['加力增推倍率0', '加力增推的第 0 组附加倍率。', '影响加力推力计算，具体表现取决于发动机调校。', 'mobility', 'medium'],
    AfterburnerBoostMul1: ['加力增推倍率1', '加力增推的第 1 组附加倍率。', '影响加力推力计算，具体表现取决于发动机调校。', 'mobility', 'medium'],
  }[k];
  if (T) return E(...T);
  return null;
}

function engine0(f) {
  const k = f.key;
  let m;
  if ((m = k.match(/^(ThrAftMaxCoeff|ThrustMaxCoeff|TorqueMaxCoeff|TrqAftMaxCoeff)_(\d+)_(\d+)$/))) {
    return engineCoeff(m[1], m[2], m[3], '旧版');
  }
  if ((m = k.match(/^Altitude_(\d+)$/))) {
    return E(`推力高度点${m[1]}`, `旧版发动机最大推力表中第 ${m[1]} 个高度采样点。`,
      '变化会改变对应高度附近的推力插值，具体表现取决于整张高度表。', 'mobility', 'high');
  }
  if ((m = k.match(/^Velocity_(\d+)$/))) {
    return E(`推力速度点${m[1]}`, `旧版发动机最大推力表中第 ${m[1]} 个速度采样点。`,
      '变化会改变对应速度附近的推力插值，具体表现取决于整张速度表。', 'mobility', 'high');
  }
  const T = {
    ConsumptionMult: ['燃油消耗倍率', '发动机燃油消耗的倍率系数。', '影响耗油速度与航程，具体表现还取决于油箱容量与飞行状态。', 'mobility', 'high'],
    toRPM: ['阶段切换转速', '增压器或工况阶段切换对应的转速阈值。', '影响发动机阶段切换时机，具体动力衔接取决于整机调校。', 'mobility', 'high'],
    TurbineTimeConstantMult: ['涡轮时间常数倍率', '涡轮转速响应的时间常数倍率。', '影响油门响应与涡轮加速快慢，具体手感取决于发动机整体调校。', 'mobility', 'high'],
    'RudderToThrustDeflection[]': ['方向舵推力偏转', '方向舵输入映射到推力矢量偏转的表格。', '影响方向舵与推力矢量的耦合，具体操控还取决于喷口配置。', 'mobility', 'medium'],
    'Horizontal[]': ['喷口水平范围', '推力矢量喷口在水平方向的可用角度表。', '影响水平推力矢量偏转范围，具体表现取决于喷口与飞控配置。', 'mobility', 'high'],
    'RPMAmplitude0[]': ['转速振幅0', '发动机转速振幅包线第 0 组参数表。', '影响转速波动表现，具体手感取决于发动机调校。', 'mobility', 'medium'],
    Vertical: ['喷口垂直配置', '喷口垂直方向的角度范围或轴权重。', '影响垂直推力矢量偏转，具体表现取决于喷口配置。', 'mobility', 'medium'],
    Mass: ['发动机质量', '发动机部件的质量。', '属于质量分布参数，会影响重心与加速，具体表现取决于整机。', 'mobility', 'high'],
    toSuperchargerRPM: ['增压器切换转速', '切换增压器档位对应的转速。', '影响增压器档位切换时机，具体表现取决于发动机调校。', 'mobility', 'high'],
    CarbureutorCapacity: ['化油器容量', '化油器的供油能力参数。', '影响低转速供油与响应，具体表现取决于发动机调校。', 'mobility', 'medium'],
    'WaterThermalConductionCrossCoeffTable[]': ['水冷导热系数表', '冷却液热传导的交叉系数表。', '影响热交换计算，具体表现取决于冷却系统整体。', 'mobility', 'medium'],
    AfterCritDeclineCoeff: ['临界后衰减系数', '螺旋桨超过临界状态后升力衰减的系数。', '影响高迎角侧的拉力表现，具体手感取决于螺旋桨与气动。', 'aerodynamics', 'medium'],
    AltitudeConstRPM0: ['恒转速高度0', '恒转速工作包线的高度采样点。', '影响恒转速工况的高度范围，具体表现取决于发动机调校。', 'mobility', 'medium'],
    CompressorOmegaFactorSq: ['压气机角速度系数', '压气机角速度平方修正系数。', '影响压气机换算转速与供气，具体表现取决于发动机调校。', 'mobility', 'medium'],
    Direction2: ['喷口方向2', '推力矢量喷口的第二方向配置。', '影响喷口偏转方向，具体表现取决于喷口与飞控。', 'mobility', 'medium'],
    FuelConsumptionOnFullThr: ['全油门油耗', '全油门状态下的燃油消耗率。', '影响耗油速度与航程，具体表现还取决于油箱与飞行状态。', 'mobility', 'high'],
    hasCommonRadiator: ['共用散热器', '是否与其他系统共用散热器的开关。', '影响冷却系统布置，属于结构配置。', 'mobility', 'medium'],
    IsAutonomous: ['自主控制', '发动机是否自主控制的开关。', '影响控制方式，具体表现取决于发动机逻辑。', 'mobility', 'medium'],
    Load4: ['热负载组4', '发动机第 4 组热负载参数。', '影响热模型计算，具体表现取决于冷却与工况。', 'mobility', 'medium'],
    NoIgnitionOilHeatProducingFactor: ['未点火滑油产热', '未点火状态下滑油摩擦产热的系数。', '影响冷启动与滑行时的温升，具体表现取决于发动机状态。', 'mobility', 'medium'],
    OilAirDensityPower: ['滑油密度指数', '滑油散热随空气密度变化的指数。', '影响不同高度下的滑油温度，具体表现取决于散热系统。', 'mobility', 'medium'],
    OilRadiatorEffectPower: ['滑油散热器效率', '滑油散热器散热能力的指数。', '影响滑油温度控制，具体表现取决于散热与工况。', 'mobility', 'medium'],
    Power0: ['基准功率0', '发动机第 0 组基准功率。', '影响对应工况的出力，具体表现取决于发动机整体调校。', 'mobility', 'high'],
    ReverseToThrustDeflection: ['反推推力偏转', '反推状态到推力矢量偏转的映射。', '影响反推时的矢量偏转，具体表现取决于喷口配置。', 'mobility', 'medium'],
    RPMMaxAllowed: ['允许最大转速', '发动机允许达到的最大转速。', '影响高转速工况的功率与保护逻辑，具体表现取决于发动机调校。', 'mobility', 'high'],
    Stage2: ['增压阶段2', '发动机第 2 增压或工况阶段的配置。', '影响该阶段的增压与动力衔接，具体表现取决于整台发动机。', 'mobility', 'medium'],
    ThrottleBoost: ['油门增推', '油门全开时的增推比例。', '影响最大油门下的出力，具体表现取决于发动机调校。', 'mobility', 'high'],
    TipPosition: ['喷口尖端位置', '推力矢量喷口尖端的位置参数。', '属于喷口几何配置，具体表现取决于模型与矢量逻辑。', 'structure', 'medium'],
    TurboChargerRPMMin: ['涡轮增压最低转速', '涡轮增压器开始工作的最低转速。', '影响增压介入时机，具体表现取决于发动机调校。', 'mobility', 'high'],
    AfterCritParabAngle: ['临界后抛物角', '临界状态后抛物线段的过渡角度。', '影响高迎角侧的气动过渡，具体表现取决于螺旋桨与气动。', 'aerodynamics', 'medium'],
    ClCritHigh: ['高临界升力', '螺旋桨在高迎角侧的临界升力系数。', '影响失速附近的拉力上限，具体表现取决于桨与气动。', 'aerodynamics', 'high'],
    ContorllerKp: ['油门比例增益', '自动油门控制器的比例增益。', '影响油门调节的响应与超调，具体表现取决于整套控制参数。', 'mobility', 'medium'],
    GovernorMaxParam: ['调速器最大参数', '螺旋桨调速器允许的最大参数值。', '影响高转速侧的调速范围，具体表现取决于螺旋桨配置。', 'mobility', 'medium'],
    lineClCoeff: ['升力线系数', '螺旋桨升力线斜率系数。', '影响拉力随迎角变化的斜率，具体表现取决于桨模型。', 'aerodynamics', 'medium'],
    MachCrit6: ['临界马赫6', '螺旋桨极曲线第 6 段的临界马赫数。', '影响该段压缩性阻力上升的起点，具体表现取决于极曲线。', 'aerodynamics', 'medium'],
    MachMax5: ['马赫上限5', '螺旋桨极曲线第 5 段的马赫数上限。', '影响该段极曲线的有效范围，属于表格边界参数。', 'aerodynamics', 'medium'],
    MultLimit4: ['极曲线限值4', '螺旋桨极曲线第 4 段的系数限值。', '影响该段气动系数的取值上限，具体表现取决于极曲线插值。', 'aerodynamics', 'medium'],
    MultLineCoeff4: ['线性系数4', '螺旋桨极曲线第 4 段的线性系数。', '影响该段系数随马赫变化的斜率，具体表现取决于极曲线。', 'aerodynamics', 'medium'],
    MultMachMax4: ['马赫限值4', '螺旋桨极曲线第 4 段的马赫限值。', '影响该段极曲线的有效范围，属于表格边界参数。', 'aerodynamics', 'medium'],
    OilPropFlowSpeedCoeff: ['滑油流速系数', '滑油散热随流速变化的系数。', '影响滑油温度控制，具体表现取决于散热与工况。', 'mobility', 'medium'],
    PropPhi0: ['桨距基准角', '螺旋桨基准桨距角。', '影响桨叶基准安装角，具体表现取决于螺旋桨配置。', 'aerodynamics', 'medium'],
    PropWidth1: ['桨叶宽度1', '第 1 组桨叶的宽度参数。', '影响桨叶气动弦长与拉力，具体表现取决于桨模型。', 'aerodynamics', 'medium'],
    'ThrottleRPMAuto3[]': ['自动油门转速3', '自动油门第 3 组转速映射表。', '影响自动油门目标转速，具体表现取决于控制参数。', 'mobility', 'medium'],
    TorqueOmegaMinCoeff: ['最小角速度扭矩', '最小角速度附近的扭矩系数。', '影响低转速扭矩输出，具体表现取决于动力与传动。', 'mobility', 'medium'],
    Booster: ['助推器配置', '发动机助推器配置开关。', '决定助推功能是否可用，属于功能配置。', 'mobility', 'medium'],
    External: ['外部发动机', '是否为外部或附加发动机的开关。', '影响动力布置与引用，属于结构配置。', 'structure', 'medium'],
    Mode9: ['工况模式9', '发动机第 9 工况模式的参数集合。', '影响该模式下的动力输出逻辑，具体表现取决于整套参数。', 'mobility', 'medium'],
    RPM2: ['转速参数2', '压气机或发动机第 2 组转速参数。', '影响对应工况的转速设定，具体表现取决于发动机调校。', 'mobility', 'high'],
    ThrottleOmegaPidInputLim: ['油门输入限幅', '自动油门角速度控制器的输入限幅。', '影响自动油门调节范围，具体表现取决于控制参数。', 'mobility', 'medium'],
    WaterMinLevelThermalConductionCoeff: ['最低水位导热系数', '冷却液处于最低水位时的导热系数。', '影响低液位下的散热能力，具体表现取决于冷却系统。', 'mobility', 'medium'],
    WaterThermostatInertia: ['节温器惯性', '冷却液节温器的热惯性参数。', '影响温度调节的滞后，具体表现取决于冷却系统。', 'mobility', 'medium'],
  }[k];
  if (T) return E(...T);
  return null;
}

// ---------- Propellers ----------
function propeller(f) {
  const k = f.key;
  let m;
  if ((m = k.match(/^AirFlow(\d+)(\[\])?$/))) {
    return E(`螺旋桨气流表${m[1]}`, `螺旋桨几何气流模型第 ${m[1]} 组气流参数表。`,
      '影响螺旋桨在对应流场下的气动计算，具体推力与阻力表现取决于整套桨模型。', 'aerodynamics', 'medium');
  }
  if ((m = k.match(/^(MultLimit|MachCrit|MachMax|MultLineCoeff|MultMachMax)(\d+)$/))) {
    const base = {
      MultLimit: ['极曲线限值', '螺旋桨极曲线该段的系数限值。'],
      MachCrit: ['临界马赫', '螺旋桨极曲线该段的临界马赫数。'],
      MachMax: ['马赫上限', '螺旋桨极曲线该段的马赫数上限。'],
      MultLineCoeff: ['线性系数', '螺旋桨极曲线该段的线性插值系数。'],
      MultMachMax: ['马赫限值', '螺旋桨极曲线该段的马赫限值。'],
    }[m[1]];
    return E(`螺旋桨${base[0]}${m[2]}`, `${base[1]}索引 ${m[2]}。`,
      '调整会改变该段极曲线的边界或斜率，具体气动表现取决于整条极曲线。', 'aerodynamics', 'medium');
  }
  if ((m = k.match(/^BladePitch(\d+)$/))) {
    return E(`桨叶安装角${m[1]}`, `第 ${m[1]} 组桨叶的安装角。`,
      '影响桨叶迎风角度与拉力，具体表现取决于螺旋桨配置与飞行状态。', 'aerodynamics', 'high');
  }
  if ((m = k.match(/^BladeWidth(\d+)$/))) {
    return E(`桨叶宽度${m[1]}`, `第 ${m[1]} 组桨叶的宽度参数。`,
      '影响桨叶气动弦长与拉力，具体表现取决于桨模型。', 'aerodynamics', 'medium');
  }
  const T = {
    'NonAxialFlowShakeRange[]': ['非轴向抖振范围', '螺旋桨非轴向气流抖振的范围表。', '影响非轴向流下的抖振表现，具体观感与手感取决于桨模型。', 'aerodynamics', 'medium'],
    'PitchCyclicRollAngles[]': ['周期变距滚转角', '周期变距操纵在滚转方向的桨距角表。', '影响周期变距的滚转操纵，具体表现取决于旋翼与飞控。', 'aerodynamics', 'medium'],
    'PitchCyclicPitchAngles': ['周期变距俯仰角', '周期变距操纵在俯仰方向的桨距角。', '影响周期变距的俯仰操纵，具体表现取决于旋翼与飞控。', 'aerodynamics', 'medium'],
    'PitchCyclicPitchAngles[]': ['周期变距俯仰角', '周期变距操纵在俯仰方向的桨距角表。', '影响周期变距的俯仰操纵，具体表现取决于旋翼与飞控。', 'aerodynamics', 'medium'],
    'PitchCyclicRollAngles': ['周期变距滚转角', '周期变距操纵在滚转方向的桨距角。', '影响周期变距的滚转操纵，具体表现取决于旋翼与飞控。', 'aerodynamics', 'medium'],
    'ArcadeAxialAirFlowRange[]': ['街机轴向气流范围', '街机模式下轴向气流参数的有效范围表。', '影响街机模式的螺旋桨气流计算，具体表现取决于模式参数。', 'aerodynamics', 'medium'],
    ArcadeAxialAirFlowRange: ['街机轴向气流范围', '街机模式下轴向气流参数的有效范围。', '影响街机模式的螺旋桨气流计算，具体表现取决于模式参数。', 'aerodynamics', 'medium'],
    'PitchDamping[]': ['桨距阻尼表', '桨距变化阻尼的系数表。', '影响桨距调节的阻尼与稳定性，具体表现取决于调速器配置。', 'mobility', 'medium'],
    'VortexRingVFlowMult[]': ['涡环流倍率', '涡环状态下的气流速度倍率表。', '影响涡环状态的气动表现，具体表现取决于旋翼与飞行状态。', 'aerodynamics', 'medium'],
    'DampingMultByFlow[]': ['流量阻尼倍率', '阻尼随气流变化的倍率表。', '影响不同流场下的桨距阻尼，具体表现取决于桨模型。', 'aerodynamics', 'medium'],
    DampingMultByFlow: ['流量阻尼倍率', '阻尼随气流变化的倍率参数。', '影响不同流场下的桨距阻尼，具体表现取决于桨模型。', 'aerodynamics', 'medium'],
    'PitchCoaxialDiffAngles[]': ['共轴桨距差角', '共轴螺旋桨上下桨的桨距差角表。', '影响共轴桨的拉力分配，具体表现取决于桨与飞控。', 'aerodynamics', 'medium'],
    PitchCoaxialDiffAngles: ['共轴桨距差角', '共轴螺旋桨上下桨的桨距差角。', '影响共轴桨的拉力分配，具体表现取决于桨与飞控。', 'aerodynamics', 'medium'],
    ClAfterCrit: ['临界后升力', '螺旋桨超过临界状态后的升力系数。', '影响高迎角侧的拉力与失速表现，具体取决于桨与气动。', 'aerodynamics', 'high'],
    ClAfterCritLow: ['低临界后升力', '低迎角侧临界后的升力系数。', '影响低迎角侧的气动过渡，具体表现取决于桨模型。', 'aerodynamics', 'medium'],
    ClCritHigh: ['高临界升力', '螺旋桨高迎角侧的临界升力系数。', '影响失速附近的拉力上限，具体表现取决于桨与气动。', 'aerodynamics', 'high'],
    CxAfterCoeff: ['临界后阻力', '螺旋桨超过临界状态后的附加阻力系数。', '影响高迎角或高马赫区的阻力增长，具体表现取决于极曲线。', 'aerodynamics', 'high'],
    CdMin: ['最小阻力系数', '螺旋桨在特定状态下的最小阻力系数。', '影响桨叶阻力水平，具体表现取决于整条极曲线。', 'aerodynamics', 'high'],
    Cl0: ['零升力系数', '螺旋桨零升力状态的升力系数。', '影响桨叶基准升力，具体表现取决于桨模型。', 'aerodynamics', 'high'],
    lineClCoeff: ['升力线系数', '螺旋桨升力线斜率系数。', '影响拉力随迎角变化的斜率，具体表现取决于桨模型。', 'aerodynamics', 'medium'],
    OswaldsEfficiencyNumber: ['奥斯瓦尔德效率', '描述螺旋桨诱导阻力随拉力变化的效率系数。', '变化会影响诱导阻力与效率，具体表现取决于整套桨模型。', 'aerodynamics', 'high'],
    CombinedCl: ['组合升力', '是否使用组合升力计算的开关。', '影响升力计算方式，具体表现取决于桨模型。', 'aerodynamics', 'medium'],
    AfterCritParabAngle: ['临界后抛物角', '临界状态后抛物线段的过渡角度。', '影响高迎角侧的气动过渡，具体表现取决于桨模型。', 'aerodynamics', 'medium'],
    Aoa0: ['基准迎角', '螺旋桨的基准迎角参数。', '影响桨叶迎角零点，具体表现取决于安装与流场。', 'aerodynamics', 'medium'],
    GovernorMinParam: ['调速器最小参数', '螺旋桨调速器允许的最小参数值。', '影响低转速侧的调速范围，具体表现取决于螺旋桨配置。', 'mobility', 'medium'],
    GovernorMaxParam: ['调速器最大参数', '螺旋桨调速器允许的最大参数值。', '影响高转速侧的调速范围，具体表现取决于螺旋桨配置。', 'mobility', 'medium'],
    GovernorAfterburnerParam: ['调速器加力参数', '螺旋桨调速器在加力状态下的参数。', '影响加力时的桨距调节，具体表现取决于调速器配置。', 'mobility', 'medium'],
    GovernorSpeed: ['调速器速度', '螺旋桨调速器的转速参数。', '影响恒速桨的目标转速，具体表现取决于调速器配置。', 'mobility', 'medium'],
    Coaxial: ['共轴螺旋桨', '是否为共轴螺旋桨的开关。', '决定螺旋桨结构形式，属于结构配置。', 'structure', 'high'],
    Radius: ['螺旋桨半径', '螺旋桨的半径参数。', '影响桨叶线速度与拉力，具体表现取决于桨与动力。', 'aerodynamics', 'high'],
    Type: ['螺旋桨类型', '螺旋桨类型编号。', '属于结构分类配置，具体表现取决于对应型号。', 'structure', 'medium'],
    Geometry: ['螺旋桨几何配置', '螺旋桨几何参数节点。', '整体增删会替换几何配置，具体表现取决于子参数。', 'structure', 'high'],
    Polar: ['螺旋桨极曲线', '螺旋桨极曲线参数节点。', '整体增删会替换极曲线定义，具体气动表现取决于子参数。', 'aerodynamics', 'high'],
    Damage: ['螺旋桨损伤配置', '螺旋桨损伤模型参数节点。', '属于损伤模型结构，实际表现取决于子参数。', 'armor', 'medium'],
    DamagedFrictionAccel: ['受损摩擦加速度', '螺旋桨受损后产生的摩擦加速度。', '影响受损后的转速衰减，具体表现取决于损伤程度。', 'armor', 'medium'],
    HasFeatheringControl: ['顺桨控制', '是否具备顺桨控制的开关。', '决定能否顺桨，属于功能配置。', 'mobility', 'high'],
    HasAutoPitchControl: ['自动桨距', '是否具备自动桨距控制的开关。', '决定桨距是否自动调节，属于功能配置。', 'mobility', 'high'],
    HasPitchCoaxialDiffControl: ['共轴桨距差控制', '是否具备共轴桨距差控制的开关。', '决定共轴桨距差能否调节，属于功能配置。', 'mobility', 'high'],
    AlwaysEnableForce: ['常开作用力', '是否始终启用螺旋桨作用力的开关。', '影响螺旋桨作用力的启用条件，具体表现取决于配置。', 'mobility', 'medium'],
    AlwaysEnableTorqueAndGyro: ['常开扭矩陀螺', '是否始终启用螺旋桨扭矩与陀螺效应的开关。', '影响扭矩与陀螺效应的启用条件，具体表现取决于配置。', 'mobility', 'medium'],
    'FlyBarToCylicAxes': ['飞杆周期变距轴', '飞杆到周期变距轴的映射系数。', '影响周期变距操纵的轴分配，具体表现取决于旋翼配置。', 'aerodynamics', 'medium'],
    AirFlowSolver: ['气流求解开关', '是否启用气流求解器的开关。', '影响气流模型的计算方式，具体表现取决于桨模型。', 'aerodynamics', 'medium'],
    'ScreenEffectVelMult': ['遮挡速度倍率', '螺旋桨遮挡效应随速度变化的倍率。', '影响遮挡对气动的影响，具体表现取决于飞行状态。', 'aerodynamics', 'medium'],
    'ScreenEffectThrustMult10Dist': ['遮挡推力倍率', '距离 10 处的螺旋桨遮挡推力倍率。', '影响遮挡对推力的影响，具体表现取决于飞行状态。', 'aerodynamics', 'medium'],
    'FlapCompensatorEfficiency': ['襟翼补偿效率', '襟翼补偿装置的效率表。', '影响放襟翼时的配平补偿，具体表现取决于气动布局。', 'aerodynamics', 'medium'],
    'BladeAngleMax': ['桨叶最大角', '桨叶允许的最大安装角。', '影响桨距调节上限，具体表现取决于螺旋桨配置。', 'aerodynamics', 'high'],
    Propeller0: ['螺旋桨配置', '螺旋桨整体配置节点。', '整体增删会替换螺旋桨定义，具体表现取决于子参数。', 'structure', 'medium'],
    Propeller1: ['螺旋桨配置', '螺旋桨整体配置节点。', '整体增删会替换螺旋桨定义，具体表现取决于子参数。', 'structure', 'medium'],
    FuelSystemNum: ['燃油系统编号', '发动机所属的燃油系统编号。', '影响供油分组，具体表现取决于燃油系统配置。', 'mobility', 'medium'],
  }[k];
  if (T) return E(...T);
  return null;
}

// ---------- Aerodynamics ----------
function aero(f) {
  const T = {
    CdMin: ['最小阻力系数', '部件或翼面在特定状态下能达到的最小阻力系数。', '变化会影响该部件的阻力水平，整机表现还取决于其他气动部件。', 'aerodynamics', 'high'],
    ClCritHigh: ['高临界升力系数', '翼面在高迎角侧的临界升力系数。', '会影响失速附近的升力上限，具体失速特性还取决于整机气动。', 'aerodynamics', 'high'],
    MachMax6: ['马赫上限6', '气动极曲线第 6 组马赫数上限。', '调整会改变该段极曲线的有效范围，属于气动表格边界参数。', 'aerodynamics', 'medium'],
    Flaps: ['襟翼偏度', '襟翼构型对应的偏转角度或档位参数。', '变化会影响增升与阻力，具体手感还取决于飞行状态。', 'aerodynamics', 'high'],
    MachCrit2: ['临界马赫数2', '气动极曲线第 2 段临界马赫数。', '影响该段阻力上升的起始速度，整机表现取决于极曲线整体。', 'aerodynamics', 'medium'],
    MultLimit6: ['极曲线限值6', '气动极曲线第 6 段的系数限值。', '调整会改变该段气动系数的取值上限，具体影响取决于极曲线插值。', 'aerodynamics', 'medium'],
    MachMax5: ['马赫上限5', '气动极曲线第 5 组马赫数上限。', '调整会改变该段极曲线的有效范围，属于气动表格边界参数。', 'aerodynamics', 'medium'],
    MultLimit2: ['极曲线限值2', '气动极曲线第 2 段的系数限值。', '调整会改变该段气动系数的取值上限，具体影响取决于极曲线插值。', 'aerodynamics', 'medium'],
    'ClToCmByMach3[]': ['升力俯仰力矩表3', '第 3 组按马赫数索引的升力系数到俯仰力矩系数换算表。', '调整会改变该段俯仰力矩配平，具体操稳表现取决于整机气动。', 'aerodynamics', 'medium'],
    'ClToCmByMach0[]': ['升力俯仰力矩表0', '第 0 组按马赫数索引的升力系数到俯仰力矩系数换算表。', '调整会改变该段俯仰力矩配平，具体操稳表现取决于整机气动。', 'aerodynamics', 'medium'],
    Span: ['机翼展长', '机翼或翼面的展长。', '变化会影响升力分布与诱导阻力，具体表现取决于整机气动布局。', 'aerodynamics', 'high'],
    'SensitivityCd[]': ['操纵面阻力敏感度', '操纵面偏转引起阻力变化的敏感度表。', '影响偏转操纵面时的附加阻力，具体手感取决于气动与操纵配置。', 'aerodynamics', 'medium'],
    CxAfterCoeff: ['临界后阻力系数', '超过临界状态后附加阻力系数的修正项。', '影响高迎角或高马赫区的阻力增长，具体表现取决于极曲线。', 'aerodynamics', 'high'],
    Sensitivity: ['操纵灵敏度', '操纵面输入到偏转响应的灵敏度。', '变化会改变操纵输入的手感，具体响应还受增稳与限制器影响。', 'mobility', 'high'],
    CockpitDoorCd: ['座舱门阻力系数', '座舱门打开或突出部分的附加阻力系数。', '影响开舱门时的阻力，具体影响还取决于飞行速度。', 'aerodynamics', 'high'],
    AnglesMultiplierRoll: ['滚转角度倍率', '副翼滚转操纵的角度倍率。', '影响滚转输入到舵面偏转的比例，具体响应还受飞控限制。', 'mobility', 'high'],
    SpinClloss: ['尾旋升力损失', '进入尾旋状态时的升力损失系数。', '影响尾旋中的升力衰减，具体改出特性还取决于整机气动。', 'aerodynamics', 'high'],
    AnglesPitch: ['俯仰角度配置', '操纵面俯仰通道的角度范围配置。', '影响俯仰操纵的可用偏转范围，具体响应还受飞控限制。', 'mobility', 'high'],
    SensitivityCl: ['升力敏感度', '操纵面偏转对升力影响的敏感度表。', '影响操纵输入带来的升力变化，具体手感取决于气动与配平。', 'aerodynamics', 'medium'],
    'AnglesMultiplierPitch2D05[]': ['俯仰倍率表2D05', '俯仰操纵二维角度倍率表，名称中的 2D05 表示其表格分组。', '影响俯仰输入到舵面偏转的比例，具体响应取决于飞控与气动。', 'mobility', 'medium'],
    'AoaShiftAdd5[]': ['迎角偏移附加5', '第 5 组迎角偏移附加量表格。', '影响气动计算中的迎角修正，具体表现取决于极曲线。', 'aerodynamics', 'medium'],
    Rudder: ['方向舵气动配置', '方向舵气动部件或面积参数。', '变化会影响偏航气动力，具体操控还取决于垂尾与飞控。', 'aerodynamics', 'high'],
    SpinCdloss: ['尾旋阻力损失', '尾旋状态下的阻力损失系数。', '影响尾旋中的阻力变化，具体改出特性还取决于整机气动。', 'aerodynamics', 'high'],
    'AileronCd[]': ['副翼阻力表', '副翼偏转对应的阻力系数表。', '影响滚转操纵带来的附加阻力，具体表现取决于气动配置。', 'aerodynamics', 'high'],
    'ElevonShift[]': ['升降副翼偏移', '升降副翼混控的偏移量表。', '影响升降副翼的配平与偏转，具体表现取决于混控配置。', 'aerodynamics', 'medium'],
    RightOut: ['右外翼面积', '右外翼段的参考面积。', '影响气动力计算中的面积取值，具体表现取决于整机气动。', 'aerodynamics', 'high'],
    'AoaShiftAdd3[]': ['迎角偏移附加3', '第 3 组迎角偏移附加量表格。', '影响气动计算中的迎角修正，具体表现取决于极曲线。', 'aerodynamics', 'medium'],
    Landing: ['着陆襟翼', '着陆构型下的襟翼参数。', '影响着陆时的增升与阻力，具体表现取决于气动布局。', 'aerodynamics', 'high'],
    VAngle: ['机翼上反角', '机翼上反角的几何参数。', '影响横向稳定性与滚转特性，具体表现取决于整机气动。', 'aerodynamics', 'high'],
    'AoaShiftAdd1[]': ['迎角偏移附加1', '第 1 组迎角偏移附加量表格。', '影响气动计算中的迎角修正，具体表现取决于极曲线。', 'aerodynamics', 'medium'],
    SensitivityMultiplier2: ['灵敏度倍率2', '操纵灵敏度的第 2 组倍率表。', '影响操纵输入比例，具体响应取决于飞控与气动。', 'mobility', 'medium'],
    AileronCd: ['副翼阻力系数', '副翼偏转对应的附加阻力系数。', '影响滚转操纵带来的附加阻力，具体表现取决于气动配置。', 'aerodynamics', 'high'],
    CritOverload: ['临界过载', '机翼结构允许的临界过载表。', '影响结构强度边界，具体表现取决于机体与载荷。', 'structure', 'medium'],
    FullFlaps: ['全襟翼构型', '全襟翼构型的参数集合。', '整体增删会替换全襟翼定义，具体表现取决于子参数。', 'aerodynamics', 'medium'],
    OilRadiatorCd: ['滑油散热器阻力', '滑油散热器带来的附加阻力系数。', '影响散热器打开时的阻力，具体表现取决于飞行状态。', 'aerodynamics', 'high'],
    VerStabPlane: ['垂尾气动配置', '垂直安定面的气动参数节点。', '整体增删会替换垂尾定义，具体表现取决于子参数。', 'aerodynamics', 'medium'],
    AirbrakeCd: ['减速板阻力系数', '减速板打开时的附加阻力系数。', '影响减速板的减速效果，具体表现取决于飞行状态。', 'aerodynamics', 'high'],
    AnglesMultiplierPitch2D05: ['俯仰倍率2D05', '俯仰操纵二维角度倍率，名称中的 2D05 表示其表格分组。', '影响俯仰输入到舵面偏转的比例，具体响应取决于飞控与气动。', 'mobility', 'medium'],
    AnglesMultiplierPitch2D15: ['俯仰倍率2D15', '俯仰操纵二维角度倍率，名称中的 2D15 表示其表格分组。', '影响俯仰输入到舵面偏转的比例，具体响应取决于飞控与气动。', 'mobility', 'medium'],
    AoaShiftAdd0: ['迎角偏移附加0', '第 0 组迎角偏移附加量。', '影响气动计算中的迎角修正，具体表现取决于极曲线。', 'aerodynamics', 'medium'],
    FuseCd: ['机身阻力系数', '机身部分的附加阻力系数。', '影响整机阻力，具体表现取决于气动布局与飞行状态。', 'aerodynamics', 'high'],
  }[f.key];
  return T ? E(...T) : null;
}

// ---------- Autopilot / Instructor / FBW ----------
function autopilot(f) {
  const T = {
    dTau: ['自动驾驶时间步长', '自动驾驶各控制回路的时间步长或滤波时间常数。', '调整会改变自动驾驶响应快慢与稳定性，具体手感取决于整套控制参数。', 'mobility', 'high'],
    Kd: ['自动驾驶微分增益', '自动驾驶控制器的微分增益。', '变化会影响姿态控制的阻尼与超调，实际表现取决于同组比例、积分参数。', 'mobility', 'high'],
    'ClimbMinLimByHorSpeed[]': ['爬升速度下限表', '自动驾驶油门回路按水平速度给出的爬升限制表。', '影响自动爬升时的速度与油门约束，具体表现取决于整套自动驾驶参数。', 'mobility', 'medium'],
    'AoaLimiterPushBackRateMult[]': ['迎角限制回推速率', '迎角限制器回推操纵的速率倍率表。', '影响触发迎角限制后回中的快慢，具体手感取决于飞控参数。', 'mobility', 'medium'],
    'YawHeadingToYawRate[]': ['偏航航向转速率表', '自动驾驶中航向误差到偏航角速度的换算表。', '影响自动航向保持的响应，具体表现取决于偏航回路参数。', 'mobility', 'medium'],
    'ClimbMax[]': ['爬升上限表', '自动驾驶油门回路的爬升上限表。', '影响自动爬升的包线边界，具体表现取决于整套自动驾驶参数。', 'mobility', 'medium'],
    'VelMax[]': ['速度上限表', '自动驾驶俯仰或滚转回路的速度上限表。', '影响自动驾驶允许的速度范围，具体表现取决于整套控制参数。', 'mobility', 'medium'],
    'DriftControlByRoll[]': ['滚转漂移控制表', '自动驾驶中由滚转输入控制偏航漂移的映射表。', '影响滚转与偏航的耦合修正，具体表现取决于自动驾驶参数。', 'mobility', 'medium'],
    AoaTimeMult: ['迎角时间倍率', '迎角控制回路的时间倍率。', '影响迎角调节的快慢，具体表现取决于飞控参数。', 'mobility', 'medium'],
    PropTorqueAxis: ['推进扭矩轴', '自动驾驶配平中推进扭矩作用的轴向配置。', '影响配平对推进扭矩的补偿，具体表现取决于整机动力。', 'mobility', 'medium'],
    'PosMax[]': ['位置上限表', '自动驾驶位置回路的最大限幅表。', '影响自动驾驶允许的位置偏移范围，具体表现取决于控制参数。', 'mobility', 'medium'],
    PosMax: ['位置上限', '自动驾驶位置回路的最大限幅。', '影响自动驾驶允许的位置偏移范围，具体表现取决于控制参数。', 'mobility', 'medium'],
    VelPID: ['速度控制回路', '自动驾驶速度回路的比例积分参数节点。', '整体增删会替换速度控制参数，具体表现取决于子参数。', 'structure', 'medium'],
    AoaLimitsMult0: ['迎角限制倍率0', '第 0 组迎角限制倍率表。', '影响迎角限制的触发范围，具体表现取决于飞控参数。', 'mobility', 'medium'],
    AutoRatePidMult: ['自动速率修正倍率', '自动速率回路的比例积分倍率参数。', '影响角速度控制的响应，具体表现取决于整套飞控参数。', 'mobility', 'medium'],
    DriftPID: ['漂移控制回路', '自动驾驶漂移回路的比例积分参数节点。', '整体增删会替换漂移控制参数，具体表现取决于子参数。', 'structure', 'medium'],
    RateDeadZone: ['速率死区', '自动驾驶角速度回路的死区。', '影响小幅输入的响应与抖动，具体手感取决于飞控设置。', 'mobility', 'medium'],
    Aim: ['瞄准控制', '自动驾驶瞄准回路的参数节点。', '整体增删会替换瞄准控制逻辑，具体表现取决于子参数。', 'structure', 'medium'],
    ClimbMinLimByHorSpeed: ['爬升速度下限', '自动驾驶油门回路的爬升速度下限。', '影响自动爬升时的速度约束，具体表现取决于整套参数。', 'mobility', 'medium'],
    Limits: ['油门限制', '自动油门回路的限制参数表。', '影响自动油门的可用范围，具体表现取决于控制参数。', 'mobility', 'medium'],
    Roll: ['滚转控制', '自动驾驶滚转回路的参数节点。', '整体增删会替换滚转控制逻辑，具体表现取决于子参数。', 'structure', 'medium'],
    'Table2[]': ['偏航配平表2', '偏航配平使用的第 2 组查表数据。', '影响偏航配平量，具体表现取决于配平逻辑。', 'mobility', 'medium'],
    Yaw: ['偏航控制', '自动驾驶偏航回路的参数节点。', '整体增删会替换偏航控制逻辑，具体表现取决于子参数。', 'structure', 'medium'],
    AltHoldClimbTreshold: ['高度保持爬升阈值', '高度保持模式允许爬升的阈值。', '影响高度保持的切换逻辑，具体表现取决于自动驾驶参数。', 'mobility', 'medium'],
    HeadingHoldRateTreshold: ['航向保持速率阈值', '航向保持模式的角速度阈值。', '影响航向保持的介入条件，具体表现取决于自动驾驶参数。', 'mobility', 'medium'],
  }[f.key];
  return T ? E(...T) : null;
}

// ---------- Damage parts ----------
const DM_LABEL = {
  turret_hydraulics_01_dm: '炮塔液压01',
  auxiliary_power_unit: '辅助动力单元',
  electronic_block1_dm: '电子设备块1',
  wingcontrol_l_dm: '左翼操纵',
  airbrake_l2_dm: '左减速板2',
  airbrake_r3_dm: '右减速板3',
  airbrake1_l4_dm: '左减速板1-4',
  armor20: '装甲组20号',
  cannon6_dm: '机炮6部件',
  cover11_dm: '盖板11号位',
  cover2_dm: '盖板2部件',
  cover8_dm: '盖板8部件',
  engine4_dm: '发动机4号位',
  flap3_r_dm: '右襟翼3号位',
  gunner3_dm: '炮手3部件',
  mgun1_dm: '机枪1部件',
  mgun2_dm: '机枪2部件',
  mgun8_dm: '机枪8部件',
  radar_dm: '雷达部件',
  radar6_dm: '雷达6部件',
  spar2_r_dm: '右翼梁2号位',
  tank3_dm: '油箱3部件',
  turret_05_side_dm: '炮塔05侧面',
  water4_dm: '水箱4部件',
  body_top_dm: '车体顶部',
  dural5: '硬铝装甲5',
  tank9_dm: '油箱9部件',
  turret_04_front_dm: '炮塔04正面',
  cannon2_dm: '机炮2部件',
  ex_armor_turret_l_01_dm: '炮塔左外挂装甲01',
  gun_barrel_01_dm: '炮管01号位',
  optic_turret_04_dm: '炮塔04光学',
  turret_02_bottom_dm: '炮塔02底部',
  turret_06_bottom_dm: '炮塔06底部',
  aileron1_r_dm: '右副翼1号位',
  armor12: '装甲组12号',
  c_dural15: '复合硬铝15',
  elevon_r_dm: '右升降副翼',
  engine_shaft6_dm: '发动机轴6',
  ex_armor_body_l_05_dm: '车体左外挂装甲05',
  ex_armor_body_r_07_dm: '车体右外挂装甲07',
  ex_armor_r_03_dm: '右侧外挂装甲03',
  ex_decor_r_03_dm: '右侧外部装饰03',
  ex_era_hull_76_dm: '车体反应装甲76',
  ex_skirt_composite_armor_04_dm: '侧裙复合装甲04',
  fire_control_system_dm: '火控系统',
  front_turret_era: '炮塔正面反应装甲',
  glass65: '观察窗玻璃65',
  gun_barrel_armor_dm: '炮管装甲',
  hull_turret_spaced_armor: '车体炮塔间隔装甲',
  oil2_dm: '滑油2部件',
  oil8_dm: '滑油8部件',
  optic_turret_06_dm: '炮塔06光学',
  propeller_shaft5_dm: '螺旋桨轴5',
  rudder1_dm: '方向舵1号位',
  tank13_dm: '油箱13号位',
  turret_02_back_dm: '炮塔02后部',
  turret_07_side_dm: '炮塔07侧面',
  ufp_era_top: '首上反应装甲顶',
  wing2_r_dm: '右翼2部件',
  armor_jet_engine: '喷气发动机装甲',
  turret_grille_armor: '炮塔格栅装甲',
};

function damageParts(f) {
  const k = f.key;
  if (k === 'genericEffectiveThicknessMax') {
    return E('通用等效厚度上限', '损伤部件通用等效装甲厚度的上限值。',
      '变化会影响该部件的防护计算，实际效果还取决于倾角与复合结构。', 'armor', 'high');
  }
  if (k === 'genericDamageMult') {
    return E('通用伤害倍率', '损伤部件承受伤害的通用倍率。',
      '变化会影响该部件被命中后受到的损伤，具体表现取决于弹药与命中位置。', 'armor', 'high');
  }
  if (k === 'ignoreSolidDimension') {
    return E('忽略实体尺寸', '计算该部件损伤时是否忽略实体尺寸的开关。',
      '属于损伤判定配置，可能改变命中判定范围。', 'armor', 'medium');
  }
  if (k === 'stopChanceOnDeadPart') {
    return E('部件毁坏停止率', '部件被摧毁后使后续伤害停止的概率。',
      '属于损伤传播概率参数，具体表现取决于命中与部件状态。', 'armor', 'medium');
  }
  if (k === 'hidableInXrayViewer') {
    return E('透视隐藏开关', '该部件是否在透视查看器中隐藏的开关。',
      '属于界面展示配置，不影响实际防护。', 'visual', 'high');
  }
  if (k === 'submodule') {
    return E('子模块定义', '损伤部件下挂子模块的配置节点。',
      '属于结构组织关系，具体作用取决于子模块内容。', 'structure', 'medium');
  }
  const label = DM_LABEL[k];
  if (label) {
    if (k.startsWith('ex_decor_')) {
      return E(label, `损伤模型中标识为「${label}」的外观部件条目。`,
        '增删会改变该部位的外观部件配置，通常不作为防护性能依据。', 'visual', 'medium');
    }
    return E(label, `损伤模型中标识为「${label}」的部件条目。`,
      '增删会改变该部位的可损伤性与装甲或结构配置，实际效果取决于厚度、倾角与覆盖。', 'armor', 'medium');
  }
  return null;
}

// ---------- Mass ----------
function mass(f) {
  const k = f.key;
  let m;
  if ((m = k.match(/^tank(\d+)_capacity$/))) {
    return E(`${m[1]}号油箱容量`, `第 ${m[1]} 号油箱的燃油容量。`,
      '变化会影响载油量与航程，具体表现还取决于耗油率和飞行状态。', 'mobility', 'high');
  }
  if ((m = k.match(/^tank(\d+)_priority$/))) {
    return E(`${m[1]}号油箱优先级`, `第 ${m[1]} 号油箱在供油顺序中的优先级。`,
      '影响燃油消耗顺序，具体表现取决于燃油系统配置。', 'mobility', 'medium');
  }
  if ((m = k.match(/^tank(\d+)_system$/))) {
    return E(`${m[1]}号油箱系统`, `第 ${m[1]} 号油箱所属的燃油系统编号。`,
      '影响油箱分组与供油逻辑，具体表现取决于燃油系统配置。', 'mobility', 'medium');
  }
  if ((m = k.match(/^tank(\d+)_external$/))) {
    return E(`${m[1]}号油箱外挂`, `第 ${m[1]} 号油箱是否为外挂油箱的开关。`,
      '影响外挂油箱的挂载与抛放，具体表现取决于载具配置。', 'structure', 'medium');
  }
  const T = {
    hasFuelDumping: ['燃油抛放能力', '是否具备空中放油能力的开关。', '决定能否抛放燃油，属于功能配置，不直接改变气动。', 'mobility', 'high'],
    FuelEngineFlowRate0: ['燃油流量基准', '发动机燃油流量计算的基准值。', '影响耗油计算，具体表现取决于发动机与飞行状态。', 'mobility', 'medium'],
    FlapsDestructionIndSpeedP1: ['襟翼破坏速度', '襟翼结构破坏对应的指示空速表。', '影响襟翼允许使用的速度边界，具体表现取决于飞行状态。', 'structure', 'medium'],
    fin_dm: ['尾翼质量', '尾翼部件的质量。', '属于质量分布参数，会影响重心与操控，具体表现取决于整机。', 'mobility', 'medium'],
    cover2_dm: ['盖板2质量', '盖板 2 部件的质量。', '属于质量分布参数，会影响重心，具体表现取决于整机。', 'mobility', 'medium'],
    fuse_dm: ['机身质量', '机身部件的质量。', '属于质量分布参数，会影响重心与加速，具体表现取决于整机。', 'mobility', 'medium'],
    rudder_dm: ['方向舵质量', '方向舵部件的质量。', '属于质量分布参数，会影响重心与操控，具体表现取决于整机。', 'mobility', 'medium'],
    wing2_l_dm: ['左翼2质量', '左侧第 2 翼段的质量。', '属于质量分布参数，会影响重心与滚转，具体表现取决于整机。', 'mobility', 'medium'],
    armor3_dm: ['装甲3质量', '3 号装甲部件的质量。', '属于质量分布参数，会影响重心与防护配平。', 'mobility', 'medium'],
    gun2_dm: ['火炮2质量', '2 号火炮部件的质量。', '属于质量分布参数，会影响重心与俯仰配平。', 'mobility', 'medium'],
    oil4_dm: ['滑油4质量', '4 号滑油部件的质量。', '属于质量分布参数，会影响重心，具体表现取决于整机。', 'mobility', 'medium'],
    transmission1_dm: ['传动1质量', '1 号传动部件的质量。', '属于质量分布参数，会影响重心与加速，具体表现取决于整机。', 'mobility', 'medium'],
    stab_dm: ['水平安定面质量', '水平安定面部件的质量。', '属于质量分布参数，会影响重心与俯仰配平。', 'mobility', 'medium'],
  }[k];
  return T ? E(...T) : null;
}

// ---------- Modifications ----------
function modifications(f) {
  const T = {
    image: ['改装图标', '改装件在界面中显示的图标资源路径。', '属于界面表现配置，更换图标不会改变载具性能。', 'visual', 'high'],
    dmPart: ['改装损伤部件', '改装件关联的损伤模型部件列表。', '属于损伤模型与改装件的绑定关系，具体效果取决于所引用部件。', 'armor', 'medium'],
    night_vision_system: ['夜视系统改装', '夜视或热成像系统改装件的定义条目。', '增删会改变可用的夜视设备配置，具体效果取决于载具与改装树。', 'sensor', 'medium'],
    modClass: ['改装分类', '改装件所属的类别，如防护、武器或装甲。', '分类变化会影响改装树的归类与解锁关系，不直接改变性能。', 'progression', 'high'],
    effects: ['改装效果引用', '改装件挂载的效果定义集合。', '属于效果引用结构变化，实际作用取决于被引用的效果条目。', 'reference', 'medium'],
    cn_ls_1000j: ['雷石1000J改装', '名为 cn_ls_1000j 的挂载或改装件条目。', '增删会改变可用的挂载或升级选项，具体效果取决于载具配置。', 'progression', 'medium'],
    gunnerDm: ['炮手损伤部件', '武器改装关联的炮手损伤模型部件。', '属于损伤部件绑定变化，实际防护取决于部件定义。', 'armor', 'medium'],
    noiseFactor: ['夜视噪声系数', '夜视或热像通道的噪声强度系数。', '影响夜视画面的噪点表现，属于观感参数。', 'sensor', 'medium'],
    trigger: ['武器触发组', '武器预设使用的触发或射手分组标识。', '影响武器分组与触发逻辑，具体表现取决于武器配置。', 'firepower', 'medium'],
    cn_q5_hf6: ['强5挂载改装', '名为 cn_q5_hf6 的挂载或改装件条目。', '增删会改变可用挂载，具体效果取决于载具与武器配置。', 'progression', 'medium'],
    stopForFire: ['射击停止', '该武器效果是否在射击时停止相关动作的开关。', '属于武器行为配置，具体表现取决于武器与动画逻辑。', 'firepower', 'medium'],
    AttackMaxRadius: ['最大攻击半径', '武器或传感器允许的最大攻击或探测半径。', '变化会影响可攻击范围，具体效果还取决于目标探测与武器包线。', 'firepower', 'high'],
    commonWeapons: ['通用武器配置', '改装件引用的通用武器定义节点。', '属于武器引用结构变化，实际火力取决于所引用武器。', 'firepower', 'medium'],
    emitterGenRange: ['发射器生成范围', '发射器或干扰物生成范围表。', '影响对抗措施或发射效果的作用范围，具体表现取决于配置。', 'sensor', 'medium'],
    errTargettingOn100kmph: ['百公里瞄准误差', '目标以约 100 公里每小时运动时的瞄准误差参数。', '属于火控误差模型参数，具体命中表现取决于目标与火控状态。', 'firepower', 'medium'],
    lightMult: ['夜视亮度倍率', '夜视通道画面的亮度倍率。', '影响夜视画面亮度，属于观感参数。', 'visual', 'high'],
    recoilMultiplier: ['后坐力倍率', '武器后坐力或炮口扰动的倍率。', '变化会影响射击后的炮口跳动，具体手感取决于武器与稳定器。', 'firepower', 'high'],
    su_arm: ['苏系武器改装', '名为 su_arm 的挂载或改装件条目。', '增删会改变可用挂载，具体效果取决于载具与武器配置。', 'progression', 'low'],
    '105mm_china_ATGM_ammo_pack': ['105毫米炮射导弹包', '105 毫米火炮的炮射导弹弹药包改装条目。', '增删会改变可用弹药类型，具体威力取决于弹药定义。', 'firepower', 'medium'],
    animatedEmitter: ['动态发射器', '武器发射器使用的骨骼或动画节点名称。', '属于表现层绑定变化，通常不改变武器性能。', 'visual', 'medium'],
    cn_cm_502kg_mitl: ['CM502KG导弹改装', '名为 cn_cm_502kg_mitl 的挂载或改装件条目。', '增删会改变可用挂载，具体效果取决于武器定义。', 'progression', 'medium'],
    cn_pl5c: ['霹雳5C导弹改装', '名为 cn_pl5c 的挂载或改装件条目。', '增删会改变可用挂载，具体效果取决于武器定义。', 'progression', 'medium'],
    f_4c_CdMin_Fuse: ['F-4C阻力引信改装', 'F-4C 相关的阻力与引信参数改装条目。', '属于改装件参数变化，具体影响取决于载具与武器配置。', 'progression', 'low'],
    improved_optics: ['改进型光学', '改进光学观瞄设备的改装件定义。', '增删会改变观瞄升级选项，具体效果取决于载具。', 'progression', 'high'],
    maxAdditionalPitch: ['最大附加俯仰', '武器或炮塔允许的附加俯仰角。', '影响俯仰射界或瞄准范围，具体表现取决于炮塔结构。', 'firepower', 'medium'],
    mig_29_r_27t1: ['R-27T1导弹改装', '名为 mig_29_r_27t1 的挂载或改装件条目。', '增删会改变可用挂载，具体效果取决于武器定义。', 'progression', 'medium'],
    shellGroundRangeMax: ['炮弹地面射程', '炮弹对地面目标的最大射程参数。', '影响对地射击的可用距离，具体表现取决于弹道与瞄准。', 'firepower', 'high'],
    targetAngularRateMax: ['目标角速度上限', '火控可跟踪的目标最大角速度。', '影响对快速移动目标的跟踪能力，具体表现取决于火控整体。', 'firepower', 'high'],
    us_2000lb_mk84: ['两千磅航空炸弹', '2000 磅 Mk84 炸弹挂载条目。', '增删会改变可用挂载，具体威力取决于炸弹定义。', 'firepower', 'medium'],
    us_gbu_16: ['激光制导炸弹', 'GBU-16 激光制导炸弹挂载条目。', '增删会改变可用挂载，具体效果取决于制导与目标指示。', 'firepower', 'medium'],
  }[f.key];
  return T ? E(...T) : null;
}

// ---------- Weapons ----------
const WEAPON_EXACT = {
  'weapon_presets|[]': ['武器预设数组', '载具可用武器预设的数组条目。', '增删会改变可选挂载组合，具体效果取决于武器配置。', 'firepower', 'medium'],
  'weapon_presets|weaponConfig': ['武器配置', '武器预设引用的具体武器配置。', '属于挂载配置变化，实际火力取决于所引用武器。', 'firepower', 'medium'],
  'WeaponSlots|iconType': ['武器图标类型', '武器预设显示的图标类型标识。', '属于界面图标映射，不改变武器性能。', 'visual', 'high'],
  'WeaponSlots|dragCx': ['挂载阻力系数', '武器挂载带来的附加阻力系数。', '变化会影响挂载后的阻力与速度，具体表现取决于飞行状态。', 'aerodynamics', 'high'],
  'WeaponSlots|slot': ['挂载槽位', '依赖武器预设所使用的挂载槽编号。', '属于挂载关系配置，改变槽位会影响武器组合。', 'firepower', 'medium'],
  'WeaponSlots|ShowDmParts': ['显示损伤部件', '武器预设中需要显示损伤模型部件的配置。', '属于界面与损伤模型展示配置，通常不影响性能。', 'visual', 'medium'],
  'WeaponSlots|BannedWeaponPreset': ['禁用武器预设', '该槽位禁止搭配的武器预设列表。', '属于挂载限制配置，会影响可用武器组合。', 'firepower', 'medium'],
  'WeaponSlots|ai': ['传感器自动控制', '武器预设中传感器是否由自动控制接管的开关。', '影响传感器控制方式，具体表现取决于载具与传感器。', 'sensor', 'medium'],
  'WeaponSlots|WeaponSlot': ['挂载槽定义', '武器挂载槽的整体定义节点。', '结构变化会影响槽位与武器预设的绑定关系。', 'structure', 'medium'],
  'commonWeapons|blk': ['武器配置文件', '通用武器引用的配置文件路径。', '更换引用会替换整套武器定义，属于配置引用变化。', 'reference', 'high'],
  'commonWeapons|verDriveDm': ['垂直驱动损伤', '炮塔垂直驱动对应的损伤模型部件。', '属于损伤部件绑定，实际防护取决于部件定义。', 'armor', 'medium'],
  'commonWeapons|emitter': ['发射器节点', '武器发射器使用的骨骼或特效节点名称。', '属于表现层绑定，通常不改变武器性能。', 'visual', 'medium'],
  'commonWeapons|hideNodes': ['隐藏节点', '特定状态下需要隐藏的模型节点集合。', '属于表现层开关，通常不影响性能。', 'visual', 'medium'],
  'commonWeapons|remotelyGuidedWeaponsMax': ['遥控武器上限', '可同时控制的遥控武器数量上限。', '影响遥控武器配置数量，具体表现取决于载具。', 'firepower', 'medium'],
  'commonWeapons|AttackMaxRadius': ['最大攻击半径', '武器允许的最大攻击半径。', '变化会影响可攻击范围，具体效果还取决于目标探测与武器包线。', 'firepower', 'high'],
  'commonWeapons|isBulletBelt': ['弹链标识', '该武器是否使用弹链供弹的标识。', '属于供弹方式配置，具体表现取决于武器定义。', 'firepower', 'medium'],
  'commonWeapons|node': ['动画节点', '动画骨骼节点名称或节点列表。', '属于表现层绑定变化，通常不影响性能。', 'visual', 'medium'],
  'commonWeapons|targetPriorityDefault': ['默认目标优先级', '武器或传感器默认的目标优先级。', '影响自动目标选择顺序，具体表现取决于火控逻辑。', 'sensor', 'medium'],
  'ammoStowages|ammo_body_29_dm': ['车体弹药架29', '第 29 组车体弹药架的损伤模型定义。', '属于弹药布置与损伤模型配置，具体殉爆效果取决于弹药与防护。', 'armor', 'medium'],
  'ammoStowages|ammo_turret_29_dm': ['炮塔弹药架29', '第 29 组炮塔弹药架的损伤模型定义。', '属于弹药布置与损伤模型配置，具体殉爆效果取决于弹药与防护。', 'armor', 'medium'],
  'ammoStowages|fireParamsPreset': ['弹药架火焰预设', '弹药架起火或殉爆效果使用的预设名称。', '属于损伤特效配置，具体表现取决于特效定义。', 'visual', 'medium'],
  'ammoLoadDistribution|ammoLoadDistribution': ['弹药装载分布', '各弹药类型在载具内的装载分布配置。', '影响弹药布置与命中后的殉爆风险，具体表现取决于弹药架结构。', 'armor', 'medium'],
  'DamageEffects|nothing': ['无特效占位', '击杀或命中特效列表中的空占位条目。', '属于表现层占位配置，通常不代表实际战斗效果。', 'visual', 'medium'],
};

// ---------- Cockpit / sensors ----------
const COCKPIT = {
  'sensors|[]': ['传感器数组', '传感器列表中的数组条目，用于承载单个传感器配置。', '增删该条目会改变载具可用的传感器组合，具体功能取决于所引用的传感器文件。', 'sensor', 'medium'],
  'sensors|blk': ['传感器文件引用', '指向具体传感器配置文件路径的引用。', '更换引用会替换整套传感器定义，属于配置引用变化。', 'reference', 'high'],
  'commanderView|[]': ['车长镜视野数组', '车长观察镜视野尺寸数组中的条目。', '调整会影响车长视角的视野范围，实际观感还受倍率和界面设置影响。', 'sensor', 'medium'],
  'cockpit|hasAAMRocketMode': ['空空火箭模式', '驾驶舱是否启用空空火箭瞄准模式的开关。', '属于座舱航电配置变化，通常影响界面与操作模式而非直接性能。', 'sensor', 'high'],
  'cockpit|cockpit': ['座舱配置', '座舱航电与仪表配置的根节点。', '整体增删会替换座舱显示与操作配置，具体表现取决于所引用的座舱定义。', 'visual', 'medium'],
  'cockpit|lightColor3': ['座舱灯光颜色', '座舱内第三组指示灯或照明的颜色定义。', '属于表现层颜色配置，通常不改变飞行或作战性能。', 'visual', 'high'],
  'cockpit|multifunctionDisplays': ['多功能显示器', '座舱多功能显示器的布局与页面配置。', '变化会影响座舱信息显示方式，具体可用页面取决于配置内容。', 'sensor', 'high'],
  'cockpit|aviahorizon_pitch1': ['地平仪俯仰通道', '座舱地平仪俯仰指示通道的仪表配置。', '属于座舱仪表显示配置，通常不影响实际飞行性能。', 'visual', 'high'],
  'cockpit|controlsPage': ['操纵页面引用', '多功能显示器中操纵页面的配置引用。', '仅改变座舱界面可显示的页面，属于界面结构变化。', 'reference', 'high'],
  'cockpit|hmdScreenBlockRad': ['头盔屏遮挡半径', '头盔显示器屏幕遮挡区域的半径参数。', '变化会影响头盔显示的视野遮挡范围，具体观感受座舱布局影响。', 'visual', 'medium'],
  'cockpit|oil_pressure1': ['滑油压力仪表', '座舱滑油压力表的第一组显示配置。', '仅影响仪表显示，读数本身由发动机状态决定。', 'visual', 'high'],
  'cockpit|rpm_hour': ['发动机小时表', '座舱发动机转速或小时计数仪表的显示配置。', '属于仪表显示结构变化，不改变发动机实际参数。', 'visual', 'high'],
  'cockpit|rwr': ['雷达告警接收机', '座舱雷达告警接收机的显示与告警配置。', '变化会影响告警信息的呈现方式，具体探测能力取决于传感器定义。', 'sensor', 'high'],
  'cockpit|water_temperature1': ['水温仪表', '座舱冷却液温度表的第一组显示配置。', '仅影响仪表显示，实际温度由发动机热模型决定。', 'visual', 'high'],
  'nightVision|sightThermal': ['热成像瞄准配置', '夜视或热成像瞄具的热像通道参数。', '调整会影响热像画面的呈现与识别效果，具体成像还受目标与环境影响。', 'sensor', 'high'],
  'nightVision|noiseFactor': ['热像噪声系数', '热成像画面的噪声强度系数。', '影响热像画面的噪点表现，属于观感参数，不直接改变探测距离。', 'sensor', 'medium'],
  'gunConvergence|defaultDistance': ['默认枪炮交汇距离', '机炮或机枪默认交汇距离设置。', '调整会改变弹道交汇的默认距离，具体命中效果还取决于武器安装位置。', 'firepower', 'high'],
  'AutoThrottle|': ['自动油门', '自动油门配置。', '属于结构配置。', 'structure', 'medium'],
};

// ---------- Vehicle physics / gear / focus ----------
const PHYS = {
  'VehiclePhys|sideGearRatio': ['侧传动比', '侧传动或转向机构的传动比。', '影响转向响应与速度，具体表现取决于整车物理。', 'mobility', 'high'],
  'VehiclePhys|defaultGearRadius': ['默认齿轮半径', '悬挂或传动默认齿轮半径。', '属于物理几何参数，会影响速度与扭矩换算。', 'mobility', 'medium'],
  'VehiclePhys|wheel_r_drive': ['驱动轮半径', '驱动轮半径参数。', '影响驱动与速度换算，具体表现取决于整车物理。', 'mobility', 'high'],
  'VehiclePhys|maxBrakeForce': ['最大制动力', '载具制动系统可提供的最大制动力。', '影响制动距离，具体表现取决于重量与地面。', 'mobility', 'high'],
  'VehiclePhys|trackMass': ['履带质量', '履带部分的质量。', '属于质量分布参数，会影响加速与转向。', 'mobility', 'high'],
  'VehiclePhys|wheel_r_01': ['车轮损伤权重', '第 1 组车轮的损伤权重。', '属于损伤模型权重，具体表现取决于命中部位。', 'armor', 'medium'],
  'Gear|Retractable': ['起落架可收放', '该起落架支柱是否可收放的开关。', '决定起落架能否收起，属于结构配置，不直接改变气动数值。', 'structure', 'high'],
  'Gear|RightWheelRadius': ['右轮半径', '右侧起落架机轮半径。', '属于起落架几何参数，会影响接地姿态，具体表现取决于整机。', 'structure', 'high'],
  'Gear|CenterWheelRadius': ['中轮半径', '中央起落架机轮半径。', '属于起落架几何参数，会影响接地姿态，具体表现取决于整机。', 'structure', 'high'],
  'Gear|StrutR': ['右起落架支柱', '右侧起落架支柱的几何与减震配置。', '属于起落架结构配置，具体表现取决于整机重量与接地。', 'structure', 'high'],
  'Gear|SinkFactor': ['起落架下沉系数', '起落架减震下沉量的计算系数。', '影响接地缓冲表现，具体效果取决于起落架与重量。', 'mobility', 'medium'],
  'Gear|Height': ['起落架高度', '起落架支柱的参考高度。', '属于几何参数，会影响机体离地姿态。', 'structure', 'high'],
  'Focus|Fuselage[]': ['机身焦点', '机身气动焦点参考位置数组。', '影响焦点与重心关系，具体操稳表现取决于整机布局。', 'aerodynamics', 'high'],
  'Focus|FlapsShift': ['襟翼焦点偏移', '襟翼放下引起的气动焦点偏移量。', '影响放襟翼后的配平变化，具体表现取决于气动布局。', 'aerodynamics', 'high'],
  'Focus|LeftStab': ['左平尾焦点', '左侧水平安定面的气动焦点位置。', '影响俯仰配平，具体表现取决于整机气动。', 'aerodynamics', 'high'],
  'Focus|WingInFocus': ['机翼焦点权重', '机翼焦点计算中的权重系数。', '影响焦点位置计算，具体表现取决于整机气动。', 'aerodynamics', 'medium'],
  'Areas|Rudder': ['方向舵面积', '方向舵的参考面积。', '影响偏航气动力，具体表现取决于垂尾与飞控。', 'aerodynamics', 'high'],
  'Areas|WingRightMid': ['右中翼面积', '右侧中段机翼的参考面积。', '影响升力与阻力计算，具体表现取决于整机气动。', 'aerodynamics', 'high'],
  'Transmission0|AllowDamageAfterLinksDamage': ['传动损伤连锁', '传动链路受损后是否允许继续受损的开关。', '影响传动损伤传播逻辑，具体表现取决于损伤模型。', 'armor', 'medium'],
  'Transmission0|Propeller0': ['螺旋桨传动索引', '传动系统关联的螺旋桨编号。', '属于传动与螺旋桨绑定关系，具体表现取决于传动配置。', 'structure', 'medium'],
  'FlyByWire|PropulsorMode': ['电传推力模式', '电传飞控模式预设中的推力或推进器控制模式。', '改变该预设下推进器的控制方式，具体表现取决于飞控整套配置。', 'mobility', 'high'],
  'FlyByWire|ElevatorMode': ['电传升降模式', '电传飞控预设中升降舵的控制模式，如角速度、角度或位置。', '改变升降舵控制律，具体手感取决于该预设的整套参数。', 'mobility', 'high'],
  'FlyByWire|allowOverrideByForcedStabilization': ['强制增稳覆盖', '是否允许强制增稳模式覆盖该电传预设的开关。', '影响飞控模式优先级，具体表现取决于整套电传逻辑。', 'mobility', 'high'],
  'AvailableControls|hasChutes': ['减速伞配置', '载具是否配备减速伞的开关。', '决定减速伞功能是否可用，属于功能配置。', 'mobility', 'high'],
  'AvailableControls|secondaryMechDependentRange[]': ['机构联动范围', '增升或减速等机构与次级机构联动范围表。', '影响机构动作的允许范围，属于控制逻辑配置。', 'structure', 'medium'],
  'AvailableControls|hasTakeoffFlapsPosition': ['起飞襟翼档位', '是否提供起飞襟翼位置的开关。', '决定起飞襟翼档位是否可用，属于功能配置。', 'mobility', 'high'],
  'AvailableControls|dvRudderTrim': ['方向舵配平步长', '方向舵配平单次调节量。', '影响配平调节速度，具体表现取决于操控设置。', 'mobility', 'high'],
  'AvailableControls|hasThrustVectoringMode': ['推力矢量模式', '是否提供推力矢量控制模式的开关。', '决定矢量模式是否可用，属于功能配置。', 'mobility', 'high'],
  'AvailableControls|SemiAuto': ['半自动模式', '机翼后掠控制是否支持半自动模式的开关。', '决定后掠控制方式，属于功能配置。', 'mobility', 'high'],
  'AvailableControls|dvAileronTrim': ['副翼配平步长', '副翼配平单次调节量。', '影响配平调节速度，具体表现取决于操控设置。', 'mobility', 'high'],
  'AvailableControls|mechLockIas': ['机构锁定空速', '增升或减速机构锁定对应的指示空速。', '影响机构允许动作的速度边界，具体表现取决于飞行状态。', 'mobility', 'medium'],
  'Instructor|critMult[]': ['临界修正倍率', '辅助系统在临界状态下的修正倍率表。', '影响辅助控制介入强度，具体手感取决于辅助设置。', 'mobility', 'medium'],
  'Instructor|loadFactorLimit[]': ['载荷限制表', '辅助系统允许的载荷因数上下限表。', '影响辅助控制允许的机动范围，具体表现取决于飞行状态。', 'mobility', 'high'],
  'Instructor|limitLoadfactor': ['限制载荷因数', '是否启用载荷因数限制的开关。', '属于辅助控制开关，具体表现取决于辅助设置。', 'mobility', 'high'],
  'Instructor|rollTimeMult': ['滚转时间倍率', '鼠标瞄准滚转回路的时间倍率。', '影响滚转响应快慢，具体手感取决于飞控参数。', 'mobility', 'high'],
  'Instructor|dirXZFactorPitch0': ['俯仰方向系数', '鼠标瞄准俯仰通道的方向系数表。', '影响俯仰输入映射，具体表现取决于飞控。', 'mobility', 'medium'],
  'Instructor|localDirYawPitchRotYZMax0': ['偏航俯仰旋转上限', '局部坐标系下偏航与俯仰旋转量的上限。', '影响鼠标瞄准的旋转范围，具体表现取决于飞控。', 'mobility', 'medium'],
  'Instructor|rollRateLimToDirXZFactorMin': ['滚转限制方向系数', '滚转角速度限制到方向系数的最小值表。', '影响滚转限制与方向映射，具体表现取决于飞控。', 'mobility', 'medium'],
};

// ---------- Passport ----------
const PASSPORT = {
  'Passport|minClimbTimeWep[][]': ['作战功率最短爬升', '作战紧急功率下按高度与速度索引的最短爬升时间表。', '属于性能档案数据，会影响档案中的爬升指标，实际表现还取决于飞行模型。', 'mobility', 'medium'],
  'Passport|maxSpeedNom[]': ['标称最大速度表', '按高度索引的标称最大速度档案数据。', '属于性能档案条目，调整会影响档案指标，实际速度还取决于飞行模型。', 'mobility', 'medium'],
  'Passport|speedMax0': ['最大速度0', '0 号高度层的最大速度档案值。', '属于档案数据，具体飞行表现取决于飞行模型。', 'mobility', 'medium'],
  'Passport|minClimbTimeNom[]': ['标称最短爬升时间', '按高度索引的标称最短爬升时间档案数据。', '属于性能档案条目，调整会影响档案指标。', 'mobility', 'medium'],
  'Passport|maxRollRateRight': ['最大右滚转率', '向右滚转的最大角速度档案数据。', '属于档案指标，实际滚转还取决于气动与飞控。', 'mobility', 'medium'],
  'Passport|speedMax2': ['最大速度2', '2 号高度层的最大速度档案值。', '属于档案数据，具体飞行表现取决于飞行模型。', 'mobility', 'medium'],
  'Passport|speedWEP2': ['作战功率最大速度2', '2 号高度层作战紧急功率下的最大速度档案值。', '属于档案数据，具体飞行表现取决于飞行模型。', 'mobility', 'medium'],
};

// ---------- Afterburner visuals ----------
const BURNER = {
  'AfterBurner0|[]': ['加力特效参数', '加力燃烧室体积特效的参数数组。', '属于表现层参数，通常不影响飞行性能。', 'visual', 'medium'],
  'AfterBurner0|startOffset': ['火焰起始偏移', '加力火焰效果的起始偏移量。', '属于表现层参数，通常不影响飞行性能。', 'visual', 'high'],
  'AfterBurner0|colorOverHeightMult': ['火焰高度颜色倍率', '加力火焰颜色随高度变化的倍率。', '属于表现层参数，通常不影响飞行性能。', 'visual', 'high'],
  'AfterBurner0|minInnerCircleParamMult': ['内焰圆参数倍率', '加力火焰内层圆参数的倍率。', '属于表现层参数，通常不影响飞行性能。', 'visual', 'medium'],
  'AfterBurner0|colorOverRadiusMult': ['火焰半径颜色倍率', '加力火焰颜色随半径变化的倍率。', '属于表现层参数，通常不影响飞行性能。', 'visual', 'high'],
  'AfterBurner0|ringAngleFadeMult': ['环角淡出倍率', '加力火焰环状角度的淡出倍率。', '属于表现层参数，通常不影响飞行性能。', 'visual', 'medium'],
};

// ---------- Singletons ----------
const SINGLE = {
  'MomentOfInertia[]|MomentOfInertia[]': ['转动惯量数组', '机体绕滚转、俯仰、偏航轴的转动惯量数组。', '变化会改变各轴加速与操控响应，具体手感还取决于质量分布。', 'mobility', 'high'],
  'AirbrakeLimMinByMach[]|AirbrakeLimMinByMach[]': ['减速板马赫限制', '按马赫数给出的减速板最低允许限制数组。', '影响减速板可用范围与限制逻辑，具体表现取决于飞行状态。', 'aerodynamics', 'high'],
  'ArcadeYawModificators|ArcadeYawModificators': ['街机偏航修正', '街机模式下偏航操纵的修正系数表。', '影响街机模式偏航手感，具体表现取决于模式参数。', 'mobility', 'medium'],
  'ElevatorsEffectiveSpeed|ElevatorsEffectiveSpeed': ['升降舵有效速度', '升降舵操纵效应对应的速度参数。', '影响不同速度下升降舵响应，具体表现取决于飞控。', 'mobility', 'high'],
  'minChuteSpeed|minChuteSpeed': ['减速伞最小速度', '减速伞允许工作的最小速度。', '影响减速伞可用速度窗口，具体效果取决于载具状态。', 'mobility', 'high'],
  'maxChuteSpeed|maxChuteSpeed': ['减速伞最大速度', '减速伞允许工作的最大速度。', '影响减速伞可用速度窗口，具体效果取决于载具状态。', 'mobility', 'high'],
  'AileronPowerLoss|AileronPowerLoss': ['副翼功率损失', '副翼偏转造成的操纵功率损失系数。', '影响滚转操纵的力度与速度损失，具体手感取决于气动。', 'aerodynamics', 'high'],
  'ArcadePitchModificators|ArcadePitchModificators': ['街机俯仰修正', '街机模式下俯仰操纵的修正系数表。', '影响街机模式俯仰手感，具体表现取决于模式参数。', 'mobility', 'medium'],
  'ElevatorSens|ElevatorSens': ['升降舵灵敏度', '升降舵操纵输入到响应的灵敏度。', '影响升降舵手感，具体响应还取决于飞控与速度。', 'mobility', 'high'],
  'ExtThrustBaseMult|ExtThrustBaseMult': ['外部推力基准倍率', '外部或附加推力基准的倍率。', '影响附加推力计算，具体表现取决于动力配置。', 'mobility', 'medium'],
  'RudderAngles|RudderAngles': ['方向舵角度', '方向舵偏转角度范围。', '影响偏航操纵的可用偏转量，具体响应取决于飞控。', 'mobility', 'high'],
  'StabAngle|StabAngle': ['安定面角度', '水平安定面安装角。', '影响俯仰配平，具体表现取决于整机气动。', 'aerodynamics', 'high'],
  'VneMach|VneMach': ['极限马赫数', '载具允许的最大马赫数限制。', '影响高速包线边界，具体表现取决于机体结构。', 'mobility', 'high'],
  'AlphaAileronMin|AlphaAileronMin': ['副翼最小迎角', '副翼操纵对应的最小迎角参数。', '影响副翼在低迎角下的响应，具体表现取决于飞控。', 'aerodynamics', 'medium'],
  'CockpitOpenedDoorBreakSpeed|CockpitOpenedDoorBreakSpeed': ['座舱门破坏速度', '打开座舱门时结构破坏对应的速度阈值。', '影响开舱门的安全速度范围，具体表现取决于机体。', 'structure', 'high'],
  'MouseAim|MouseAim': ['鼠标瞄准', '鼠标瞄准控制参数节点。', '属于操控配置结构变化，具体手感取决于其子参数。', 'mobility', 'medium'],
  'RollLeveling|RollLeveling': ['滚转回正', '是否启用滚转自动回正的开关。', '影响松杆后的滚转回正，具体手感取决于飞控设置。', 'mobility', 'high'],
  'WingActuatorSpeed|WingActuatorSpeed': ['机翼作动速度', '可变后掠翼作动机构的动作速度。', '影响机翼构型切换快慢，具体表现取决于飞行状态。', 'mobility', 'high'],
  'ikPilot|[]': ['飞行员骨骼节点', '飞行员骨骼节点配置条目。', '属于乘员表现配置，通常不影响性能。', 'visual', 'medium'],
  'autoSightDistanceCorrection|autoSightDistanceCorrection': ['自动瞄准距离修正', '是否启用瞄准距离自动修正的开关。', '影响瞄准修正行为，具体表现取决于火控。', 'sensor', 'medium'],
  'cutting|finCut': ['尾翼切割', '尾翼被切割或断裂的表现开关。', '属于损伤表现配置，具体判定取决于损伤模型。', 'visual', 'low'],
  'default_skin_tomoe|replace_tex': ['默认涂装替换', '默认涂装纹理替换配置。', '属于外观资源变化，不影响性能。', 'visual', 'high'],
  'hasAimingPointsMemory|hasAimingPointsMemory': ['瞄准点记忆', '是否记忆瞄准点位置的开关。', '属于瞄准辅助配置，具体表现取决于界面设置。', 'sensor', 'medium'],
  'tpsCameraTargetOffsetAtZoom|[]': ['第三人称瞄准偏移', '第三人称视角缩放时瞄准点的偏移量。', '属于镜头表现配置，不改变武器性能。', 'visual', 'medium'],
  'bailout|[]': ['乘员逃生残骸', '乘员逃生后遗留残骸或舱盖的模型条目。', '属于表现层模型配置，通常不影响性能。', 'visual', 'medium'],
  'drowningCheckHeightMultiplier|drowningCheckHeightMultiplier': ['溺水检测高度', '乘员溺水判定使用的高度倍率。', '属于环境判定参数，通常不影响载具性能。', 'structure', 'low'],
  'helmetDesignatorZone2|helmetDesignatorZone2': ['头盔指示区2', '头盔瞄准具第 2 指示区的配置。', '影响头盔指示范围，具体表现取决于座舱航电。', 'sensor', 'medium'],
  'ilsJ10c|ilsJ10c': ['歼10C仪表着陆', '歼10C 仪表着陆系统配置开关。', '属于航电功能配置，具体表现取决于机场与模式。', 'sensor', 'medium'],
  'model|model': ['模型引用', '载具使用的三维模型资源名。', '更换模型会改变外观与碰撞体，属于资源引用变化。', 'visual', 'high'],
  'counterMeasures|counterMeasures': ['对抗措施', '对抗措施如干扰弹或箔条的配置节点。', '增删会改变可用对抗手段，具体效果取决于配置。', 'sensor', 'medium'],
  'damagedExhaustFx|damagedExhaustFx': ['受损排气特效', '发动机受损时使用的排气特效名。', '属于表现层特效配置，通常不改变性能。', 'visual', 'high'],
  'fmFile|fmFile': ['飞行模型文件', '载具飞行模型配置文件的路径引用。', '更换引用会替换整套飞行模型，属于配置引用变化。', 'reference', 'high'],
  'gyroSight|gyroSight': ['陀螺瞄准具', '是否配备陀螺瞄准具的开关。', '影响瞄准具功能可用性，具体表现取决于火控。', 'sensor', 'high'],
  'hmdShelZoom|hmdShelZoom': ['头盔显示缩放', '头盔显示器外壳的缩放参数。', '属于座舱显示几何配置，通常不影响性能。', 'visual', 'medium'],
  'isMetricMfd|isMetricMfd': ['公制多功能显示', '多功能显示器是否使用公制单位的开关。', '属于界面单位配置，不改变实际性能。', 'visual', 'high'],
  'stopSignalLights|lightPatternSize': ['停止信号灯尺寸', '停止信号灯灯组图案的尺寸参数。', '属于外部灯光表现配置，通常不影响性能。', 'visual', 'medium'],
  'type|type': ['载具类型', '载具的分类类型标识，如轻型或中型坦克。', '类型变化会影响分类与匹配，不直接改变性能。', 'progression', 'high'],
  'damagePartsToFmPartsMapBlk|damagePartsToFmPartsMapBlk': ['损伤飞行模型映射', '损伤部件到飞行模型部件的映射文件引用。', '更换映射会改变损伤对飞行模型的影响方式，属于配置引用。', 'reference', 'high'],
  'damagePartsToVisualEffectsMapBlk|damagePartsToVisualEffectsMapBlk': ['损伤特效映射', '损伤部件到视觉特效的映射文件引用。', '更换映射会改变受损表现，属于配置引用变化。', 'reference', 'high'],
  'xray_viewer_data|xray_viewer_data': ['透视查看器数据', '载具透视查看器使用的部件与装甲数据。', '属于查看器数据配置，不直接改变战斗性能。', 'visual', 'medium'],
  'attachables|ex_decor_r_06_dm': ['外部装饰06', '可附加到载具右侧的外部装饰部件开关。', '属于外观挂载配置，具体表现取决于所引用模型。', 'visual', 'medium'],
  'attachables|ex_armor_09_dm': ['外挂装甲09', '可附加到载具上的第 9 号外挂装甲开关。', '属于附加装甲挂载配置，实际防护取决于所引用部件。', 'armor', 'medium'],
  'attachables|ex_armor_turret_01_dm': ['炮塔外挂装甲01', '可附加到炮塔上的第 1 号外挂装甲开关。', '属于附加装甲挂载配置，实际防护取决于所引用部件。', 'armor', 'medium'],
  'attachables|ex_decor_body_r_01_dm': ['车体右装饰01', '可附加到车体右侧的外部装饰部件开关。', '属于外观挂载配置，具体表现取决于所引用模型。', 'visual', 'medium'],
  'Engine1|AileronsToThrustDeflection[]': ['副翼推力偏转表', '副翼输入映射到推力矢量偏转的表格。', '影响副翼与推力矢量的耦合，具体操控取决于喷口配置。', 'mobility', 'medium'],
  'Engine1|Ailerons': ['喷口副翼权重', '喷口角度轴权重中的副翼分量。', '影响副翼输入对推力矢量的作用，具体表现取决于喷口配置。', 'mobility', 'medium'],
  'Engine1|Direction2': ['喷口方向2', '推力矢量喷口的第二方向配置。', '影响喷口偏转方向，具体表现取决于喷口与飞控。', 'mobility', 'medium'],
  'Engine1|FuelSystemNum': ['燃油系统编号', '发动机所属的燃油系统编号。', '影响供油分组，具体表现取决于燃油系统配置。', 'mobility', 'medium'],
  'Engine1|Reverse': ['反推权重', '喷口反推方向的轴权重。', '影响反推推力分配，具体表现取决于喷口配置。', 'mobility', 'medium'],
  'Engine1|ThrustMax': ['发动机1最大推力', '发动机 1 的最大推力参数。', '影响该发动机的出力上限，具体表现取决于整机动力。', 'mobility', 'high'],
  'Engine1|Vertical': ['喷口垂直配置', '喷口垂直方向的角度范围或轴权重。', '影响垂直推力矢量偏转，具体表现取决于喷口配置。', 'mobility', 'medium'],
  'Engine1|ContorllerKi': ['油门积分增益', '自动油门控制器的积分增益。', '影响油门调节的稳态误差与响应，具体表现取决于整套控制参数。', 'mobility', 'medium'],
  'Engine1|NozzleAnglesRanges': ['喷口角度范围', '推力矢量喷口在各轴上的角度范围。', '影响喷口可偏转范围，具体表现取决于喷口与飞控。', 'mobility', 'high'],
  'Engine1|ThrustMaxCoeff_1_2': ['发动机1推力系数1-2', '发动机 1 最大推力系数表中索引 1-2 的取值。', '调整该格会改变对应工况的推力，具体表现取决于整张系数表。', 'mobility', 'high'],
  'Engine1|TorqueMaxCoeff_1_2': ['发动机1扭矩系数1-2', '发动机 1 最大扭矩系数表中索引 1-2 的取值。', '调整该格会改变对应工况的扭矩，具体表现取决于整张系数表。', 'mobility', 'high'],
};

function make(f) {
  let r = null;
  switch (f.root) {
    case 'EngineType0': r = engineType0(f); break;
    case 'Engine0': r = engine0(f); break;
    case 'PropellerType0':
    case 'PropellerType1':
    case 'Propeller0':
    case 'Propeller1': r = propeller(f); break;
    case 'Aerodynamics': r = aero(f); break;
    case 'Autopilot': r = autopilot(f); break;
    case 'DamageParts': r = damageParts(f); break;
    case 'Mass': r = mass(f); break;
    case 'modifications': r = modifications(f); break;
  }
  if (r) return r;
  if (WEAPON_EXACT[f.id]) return E(...WEAPON_EXACT[f.id]);
  if (COCKPIT[f.id]) return E(...COCKPIT[f.id]);
  if (PHYS[f.id]) return E(...PHYS[f.id]);
  if (PASSPORT[f.id]) return E(...PASSPORT[f.id]);
  if (BURNER[f.id]) return E(...BURNER[f.id]);
  if (SINGLE[f.id]) return E(...SINGLE[f.id]);
  return null;
}

const entries = [];
const missing = [];
for (const f of input.fields) {
  const r = make(f);
  if (!r) { missing.push(f.id); continue; }
  entries.push({ id: f.id, ...r });
}
if (missing.length) {
  console.error('MISSING', missing.length);
  console.error(missing.join('\n'));
  process.exit(2);
}
const out = { chunk: 3, entries };
fs.mkdirSync(path.join(ROOT, 'output'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'output/chunk-03.json'), JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log('wrote', entries.length);
