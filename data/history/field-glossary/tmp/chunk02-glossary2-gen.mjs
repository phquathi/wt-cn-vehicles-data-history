// One-off generator for glossary chunk 02. Not part of the app.
import fs from 'node:fs';

const INPUT = 'data/history/field-glossary/input/chunk-02.json';
const OUTPUT = 'data/history/field-glossary/output/chunk-02.json';
const KINDS = new Set(['armor', 'firepower', 'mobility', 'sensor', 'aerodynamics', 'structure', 'reference', 'visual', 'progression', 'unknown']);
const CONFS = new Set(['high', 'medium', 'low']);

const input = JSON.parse(fs.readFileSync(INPUT, 'utf8'));
const fields = input.fields;

const CURATED = new Map();
function add(id, label, plain, effect, impactKind, confidence) {
  if (!id.includes('|')) id = id + '|' + id;
  if (CURATED.has(id)) throw new Error('duplicate curated id ' + id);
  CURATED.set(id, { label, plain, effect, impactKind, confidence });
}

/* ---------- sensors / cockpit ---------- */
add('rwr|[]', '雷达告警目标', '雷达告警接收机分组中的一个威胁型号条目，用于匹配与显示告警目标�?, '条目或型号增删会改变可识别的告警目标集合；具体显示还取决于座舱告警逻辑�?, 'sensor', 'high');
add('cockpit|hmdBlockIlsArea', '头显遮挡区域', '座舱中会被头盔显示器遮挡的仪表或告警区域定义�?, '属座舱显示配置，变化会影响头显开启时的遮挡范围，不直接改变飞行性能�?, 'visual', 'medium');
add('cockpit|isDoubleBulletImpactLine', '弹道双线显示', '是否以双线形式绘制子弹弹道落点提示�?, '属瞄具显示样式开关，变化只影响弹道提示的呈现方式�?, 'visual', 'medium');
add('nightVision|nightVisionDmPart', '夜视损伤部件', '夜视设备在损伤模型中对应的部件条目�?, '属损伤模型挂接变化，会影响夜视设备被命中后的损坏判定；具体还取决于部件布局�?, 'armor', 'medium');
add('cockpit|bank1', '座舱姿态仪', '座舱内第二组滚转与俯仰姿态仪表（bank 编号）的定义�?, '属座舱仪表配置，改动影响仪表外观与读数样式，不改变机体数据�?, 'visual', 'medium');
add('cockpit|lightRadius3', '舱内灯光半径', '座舱第四组灯光的照明半径�?, '属表现层光照参数，只影响座舱内灯光观感�?, 'visual', 'high');
add('nightVision|pilotIr', '飞行员红外视�?, '飞行员红外成像（IR）视图的显示配置块�?, '属观瞄显示配置，变化会影响红外视图的成像效果，不代表探测距离变化�?, 'sensor', 'medium');
add('cockpit|altitude1_hour', '座舱高度�?, '座舱高度表（小时刻度样式）仪表定义�?, '属仪表配置，只影响高度读数呈现，不改变实际高度性能�?, 'visual', 'medium');
add('cockpit|compass2', '座舱罗盘', '座舱第三组罗盘仪表定义�?, '属仪表配置，改动影响航向读数的显示方式�?, 'visual', 'medium');
add('cockpit|fuel1', '座舱燃油�?, '座舱第二组燃油表定义�?, '属仪表配置，只影响油量显示的呈现�?, 'visual', 'medium');
add('cockpit|newTargetHoldTime', '新目标保持时�?, '雷达告警中新出现目标在显示上保持的时长�?, '改动会改变告警目标停留时间，影响信息可读性；不代表探测能力变化�?, 'sensor', 'medium');
add('cockpit|radio_altitude', '无线电高度表', '座舱无线电高度表仪表定义�?, '属仪表配置，只影响无线电高度读数显示�?, 'visual', 'medium');
add('cockpit|rpm3', '座舱转速表', '座舱第四组发动机转速表定义�?, '属仪表配置，不影响发动机实际转速�?, 'visual', 'medium');
add('cockpit|turn', '转弯指示�?, '座舱转弯与侧滑指示仪表定义�?, '属仪表配置，只影响转弯指示的呈现方式�?, 'visual', 'medium');
add('commanderView|ircmProjector', '红外干扰�?, '车长周视镜上的红外干�?炫目装置配置块�?, '属观瞄与对抗设备配置，变化会影响干扰表现；实际效果取决于对方制导方式�?, 'sensor', 'medium');
add('nightVision|ghosting', '夜视拖影', '夜视图像中拖影与残影的强度�?, '属成像表现参数，改变观感但不代表夜视探测性能变化�?, 'visual', 'high');
add('sensors|autoTargetTracker', '自动目标跟踪', '传感器是否启用自动目标跟踪�?, '开关会改变目标跟踪的自动化程度；实际锁定效果还取决于传感器与目标状态�?, 'sensor', 'medium');

/* ---------- Autopilot ---------- */
add('Autopilot|RateMult', '自动驾驶速率系数', '自动驾驶 PID 控制中速率项的乘数�?, '属飞控辅助参数，变化会改变自动配平与瞄准的响应强弱；不直接改变机体气动�?, 'mobility', 'medium');
add('Autopilot|Ki', '自动驾驶积分增益', '自动驾驶 PID 控制中积分项的增益�?, '改动会影响稳态误差的修正速度，过强或过弱都可能带来迟滞或振荡�?, 'mobility', 'medium');
add('Autopilot|AngleMax[]', '自动驾驶角度上限', '自动驾驶某轴目标角度的上限表�?, '限制变宽或收窄会改变自动驾驶可用姿态范围；具体手感还取决于飞控模式�?, 'mobility', 'medium');
add('Autopilot|PropTorqueAxis[]', '螺旋桨扭矩配平轴', '自动驾驶中螺旋桨扭矩配平在各轴上的分量表�?, '改动会改变配平抵消螺旋桨扭矩的方式，影响平飞与滚转稳定性�?, 'mobility', 'medium');
add('Autopilot|LoadFactorLimiterStrengthMax', '过载限制强度', '自动驾驶过载限制器的最大约束强度�?, '强度变化会影响拉杆时允许的过载上限；实际限制还取决于机体结构�?, 'mobility', 'medium');
add('Autopilot|PitchRateMax', '俯仰速率上限', '自动驾驶允许的最大俯仰角速度�?, '改动会改变自动拉升或压机头的快慢，过大会带来过冲�?, 'mobility', 'medium');
add('Autopilot|RateMax0[]', '俯仰速率�?, '俯仰通道速率上限的分段取值表�?, '分段值变化会改变不同空速下的俯仰响应上限；具体表现取决于飞控调参�?, 'mobility', 'medium');
add('Autopilot|RateMax4', '滚转速率�?, '滚转通道速率上限的分段取值表�?, '改动会影响自动滚转的快慢与收敛，不代表机体滚转性能变化�?, 'mobility', 'medium');
add('Autopilot|ClimbAngleMax[]', '爬升角上�?, '自动驾驶允许的最大爬升角表�?, '上限变化会改变自动爬升的陡峭程度；实际爬升率仍取决于推力与重量�?, 'mobility', 'medium');
add('Autopilot|AoaLimitsMult1[]', '迎角限制倍率', '自动驾驶迎角限制的分段倍率�?, '改动会放松或收紧自动控制的迎角余量，影响失速保护触发时机�?, 'mobility', 'medium');
add('Autopilot|AoaLimitsManeuverabilityMult', '机动迎角倍率', '机动状态下迎角限制的缩放倍率�?, '改动会改变机动时允许的迎角范围；实际可用迎角仍受气动与结构限制�?, 'mobility', 'medium');
add('Autopilot|AoaLimitsManeuverabilityMult1[]', '机动迎角倍率�?, '机动迎角限制倍率的分段取值表�?, '分段值变化会改变不同速度下的机动迎角余量，具体表现取决于飞控调参�?, 'mobility', 'medium');
add('Autopilot|PitchMax', '俯仰角上�?, '自动驾驶允许的最大俯仰角�?, '改动会改变自动控制可达到的机头指向范围，不改变气动性能�?, 'mobility', 'medium');
add('Autopilot|PitchLimByRaltitude[]', '高度俯仰限制', '按无线电高度分段的俯仰角限制表�?, '改动会改变低空自动拉起时的俯仰余量，影响低空飞行的保护逻辑�?, 'mobility', 'medium');
add('Autopilot|VelMax', '速度上限', '自动驾驶允许的最大速度设定�?, '改动会改变自动油门或姿态控制的限速目标，不直接改变极速�?, 'mobility', 'medium');
add('Autopilot|ClimbMax', '爬升率上�?, '自动油门允许的最大爬升率表�?, '改动会影响自动爬升时油门与姿态的配合，实际爬升率仍取决于推力与重量�?, 'mobility', 'medium');
add('Autopilot|AutoAngleToAutoRateMult', '角度速率换算', '自动驾驶中目标角度换算为目标角速度的倍率�?, '改动会改变姿态控制的激进程度，过大会带来过冲或抖动�?, 'mobility', 'medium');
add('Autopilot|DriftControlByRoll', '滚转漂移控制', '用滚转修正航向漂移的控制表�?, '改动会改变自动航向保持的修正方式，影响平飞稳定性�?, 'mobility', 'medium');
add('Autopilot|Propulsor', '推进配平', '自动驾驶中推进系统的配平配置块�?, '属飞控辅助配置，变化会影响推力与姿态的协调，不直接改变发动机出力�?, 'mobility', 'medium');
add('Autopilot|HeadingToRollMultByIas', '航向滚转系数', '按指示空速分段的航向误差转滚转指令系数�?, '改动会影响自动航向修正的滚转幅度，过快或过慢都会改变手感�?, 'mobility', 'medium');
add('Autopilot|PosHoldVelTreshold', '位置保持阈�?, '位置保持模式下判定速度偏差的阈值�?, '阈值变化会影响位置保持的介入时机，不代表飞控性能提升�?, 'mobility', 'medium');
add('Autopilot|Table1[]', '配平�?, '该轴配平量的分段查表数据�?, '表值变化会改变配平基准，影响放手后的姿态保持�?, 'mobility', 'medium');
add('Autopilot|VelDeadZone', '速度死区', '速度控制中不作出响应的误差死区�?, '死区变化会影响速度保持的灵敏度与抖动倾向�?, 'mobility', 'medium');
add('Autopilot|AltDeadZone', '高度死区', '高度控制中不作出响应的误差死区�?, '死区变化会影响高度保持的介入频率与稳定性�?, 'mobility', 'medium');
add('Autopilot|ClimbDeadZone', '爬升率死�?, '爬升率控制中不作出响应的误差死区�?, '死区变化会影响爬升率保持的平滑程度�?, 'mobility', 'medium');

/* ---------- EngineType0 ---------- */
add('EngineType0|OilTemperature', '滑油温度设定', '发动机滑油在对应负载档下的温度设定值�?, '改动会移动滑油温度基准，影响过热与散热判定；实际表现还取决于冷却配置�?, 'mobility', 'high');
add('EngineType0|ThrustMult', '发动机推力乘�?, '该发动机模式下的整体推力乘数�?, '乘数改动会按比例缩放推力，影响加速与爬升；实际还取决于机体重量与飞行状态�?, 'mobility', 'high');
add('EngineType0|maxTime', '阶段持续时间', '发动机阶段（Stage）允许的最大持续时间�?, '时长变化会改变该阶段的可用窗口，例如加力或应急功率的维持时间�?, 'mobility', 'medium');
add('EngineType0|Altitude', '温度高度基准', '温度或功率模式所对应的高度基准值�?, '基准高度改变会移动温度与功率修正的参考点，影响不同高度下的出力�?, 'mobility', 'medium');
add('EngineType0|Power', '灭火功率', '灭火系统的功率或作用强度�?, '改动会影响灭火系统的抑制能力；实际效果还取决于火情与系统配置�?, 'mobility', 'medium');
add('EngineType0|ThrottleRPMAuto1[]', '自动油门转速表', '自动油门在不同工况下的目标转速分段表�?, '表值变化会改变自动油门的转速目标，影响加速与巡航的油门管理�?, 'mobility', 'medium');
add('EngineType0|ThrustMax0', '最大推力档', '最大推力表中第一个推力档位的取值�?, '改动会调整该档位的基准推力，影响低速段加速；实际表现取决于整机�?, 'mobility', 'medium');
add('EngineType0|Type', '发动机类�?, '发动机或加力燃烧室的类型编号�?, '类型编号变化会切换对应的逻辑分支，属于配置归类而非直接性能数值�?, 'structure', 'medium');
add('EngineType0|RPMAfterburner', '加力目标转�?, '加力状态下的目标转速�?, '改动会改变加力时的转速目标，影响推力与热负荷；实际表现取决于发动机调校�?, 'mobility', 'high');
add('EngineType0|TurbineTimeConstant', '涡轮时间常数', '涡轮转速响应的时间常数，用于描述加减速滞后�?, '时间常数变化会改变油门响应快慢，过小或过大都会影响操控跟手程度�?, 'mobility', 'medium');
add('EngineType0|RPMAmplitude1[]', '转速振幅表', '转速周期性波动的振幅分段表�?, '属发动机运转表现参数，改动会影响转速波动幅度，不代表推力变化�?, 'mobility', 'medium');
add('EngineType0|SpeedManifoldMultiplier', '进气增压系数', '压气机进气速度与歧管压力的修正系数�?, '系数改动会影响不同速度下的进气增压，进而影响功率保持；实际还取决于高度�?, 'mobility', 'medium');
add('EngineType0|WaterTemperatureInertia', '水温惯�?, '冷却水温变化的惯性（热容）参数�?, '惯性变化会改变水温升降速度，影响过热与冷却的时间尺度�?, 'mobility', 'medium');
add('EngineType0|PowerConstRPM0', '定转速功�?, '恒定转速工况下的功率值�?, '改动会调整该转速下的功率基准，影响持续输出；实际取决于整机与高度�?, 'mobility', 'medium');
add('EngineType0|ATA0', '压气机工况参�?, '字段名不足以确定具体用途，按原始配置保留；可能与压气机某档工况或增压比有关�?, '含义不明确，改动可能影响发动机工况曲线；未确认前不宜据此判断性能增减�?, 'unknown', 'low');
add('EngineType0|ATA1', '压气机工况参数二', '字段名不足以确定具体用途，按原始配置保留；疑似压气机第二档工况参数�?, '含义不明确，改动可能影响增压或功率换算；未确认前不宜据此判断性能增减�?, 'unknown', 'low');
add('EngineType0|ATA2', '压气机工况参数三', '字段名不足以确定具体用途，按原始配置保留；疑似压气机第三档工况参数�?, '含义不明确，改动可能影响增压或功率换算；未确认前不宜据此判断性能增减�?, 'unknown', 'low');
add('EngineType0|Cylinders', '气缸数量', '发动机的气缸数量�?, '属结构参数，改动会牵动排量与功率曲线计算，不能直接当作性能增减�?, 'mobility', 'high');
add('EngineType0|Mode0', '发动机工况模�?, '发动机第一个工况模式的参数块�?, '模式块增删或改值会改变该工况下的转速与功率设定，属配置结构变化�?, 'structure', 'medium');
add('EngineType0|Mode7', '发动机第八模�?, '发动机第八个工况模式的参数块�?, '属工况模式配置，变化会调整该模式下的运行参数，不直接等于性能提升�?, 'structure', 'medium');
add('EngineType0|OilThermostatSetPoint', '滑油恒温设定', '滑油恒温器开始调节的温度点�?, '设定点变化会改变滑油温度调节时机，影响散热与过热表现�?, 'mobility', 'medium');
add('EngineType0|Thrust', '基准推力', '该发动机的基准推力数值�?, '基准推力变化会牵动整个推力表，影响加速与爬升；实际表现还取决于重量与高度�?, 'mobility', 'high');
add('EngineType0|CarbureutorCapacity', '化油器容�?, '化油器或燃油计量装置的容量参数�?, '容量变化会影响燃油供给能力，间接影响功率发挥；不宜直接换算为马力�?, 'mobility', 'medium');
add('EngineType0|Afterburner', '加力燃烧�?, '加力燃烧室的配置块�?, '属结构配置，其子参数增删会改变加力推力与油耗表现�?, 'structure', 'high');
add('EngineType0|Controls', '发动机控制配�?, '发动机控制通道与开关的配置块�?, '属控制结构配置，变化会影响可用控制项，不代表性能数值变化�?, 'structure', 'medium');
add('EngineType0|External', '外部动力单元', '标记该发动机是否为外部或独立动力单元�?, '属归类开关，切换会改变系统对该发动机的处理方式�?, 'structure', 'low');
add('EngineType0|hasOilRadiatorControl', '滑油散热控制', '是否提供滑油散热器的可调控制�?, '开关变化会影响玩家可用的散热操作，进而影响持续出力�?, 'mobility', 'medium');
add('EngineType0|IsAutonomous', '自主运转标志', '该发动机是否自主运转、无需玩家油门控制�?, '属控制方式配置，切换会改变操作逻辑，不直接改变推力�?, 'structure', 'medium');
add('EngineType0|Load5', '温度负载�?, '温度模型中第六个负载档的设定块�?, '负载档变化会改变该工况下的温度基准，影响过热判定�?, 'mobility', 'medium');
add('EngineType0|NoIgnitionOilHeatProducingFactor', '未点火滑油产�?, '未点火时滑油受热产生热量的系数�?, '系数变化会影响停车或未点火状态下的油温上升速度�?, 'mobility', 'medium');
add('EngineType0|OilPropFlowSpeedCoeff', '滑油流速系�?, '滑油在管路中流速的修正系数�?, '系数变化会影响滑油散热效率，进而影响持续运转时的油温�?, 'mobility', 'medium');
add('EngineType0|RPMAmplitude0', '转速振幅基�?, '转速周期性波动的基础振幅�?, '属运转表现参数，改动影响转速波动幅度，不代表推力变化�?, 'mobility', 'medium');
add('EngineType0|Stage4', '增压级配�?, '压气机第四级的增压配置块�?, '属结构配置，子参数变化会调整该级的增压特性�?, 'structure', 'medium');
add('EngineType0|ThrustMax', '最大推力表', '发动机最大推力的分档数据块�?, '整块推力表增删会改变各速度与高度档的推力基准，属核心动力配置�?, 'mobility', 'high');
add('EngineType0|WaterPropFlowSpeedCoeff', '冷却水流速系�?, '冷却水在管路中流速的修正系数�?, '系数变化会影响水冷散热效率，进而影响过热出现的时间�?, 'mobility', 'medium');
add('EngineType0|AfterburnerPressureBoost0', '加力压力提升', '加力燃烧室第一档压力提升量�?, '提升量变化会改变加力推力与热负荷，实际表现取决于发动机调校�?, 'mobility', 'medium');
add('EngineType0|PowerAtCeiling1', '升限功率', '第二档升限高度下的可用功率�?, '改动会影响高空功率保持，进而影响高空爬升与加速�?, 'mobility', 'medium');
add('EngineType0|RPM2', '压气机转�?, '压气机对应档位的转速值�?, '转速变化会改变增压与功率输出，实际表现取决于整个动力系统�?, 'mobility', 'medium');
add('EngineType0|WaterTemperatureNoFlow', '无流动水�?, '冷却水无流动状态下的温度上限�?, '改动会影响停车或低流量时的水温上限，进而影响过热判定�?, 'mobility', 'medium');

/* ---------- Engine0 / Engine1 ---------- */
add('Engine0|ThrustMax0', '最大推力档', '最大推力表中第一个推力档位的取值�?, '改动会调整该档位的基准推力，影响低速段加速；实际表现取决于整机�?, 'mobility', 'medium');
add('Propeller0|alphaCritLow', '低迎角临界角', '螺旋桨桨叶低迎角侧的临界迎角�?, '改动会移动桨叶失速边界，影响大侧滑或负迎角下的拉力�?, 'aerodynamics', 'medium');
add('Propeller0|RollDamping[]', '滚转阻尼�?, '螺旋桨滚转阻尼的分段取值表�?, '表值变化会影响不同状态下滚转阻尼的强弱，属调校参数�?, 'aerodynamics', 'medium');
add('Engine0|RPM', '发动机目标转�?, '该发动机温度模式下的目标转速�?, '转速设定变化会影响出力与热负荷，实际表现取决于螺旋桨与整机�?, 'mobility', 'high');
add('Engine0|Position[]', '喷口位置', '喷口或发动机安装位置坐标的一个分量�?, '属安装位置配置，改动会影响推力作用点与外观，不直接改变推力大小�?, 'structure', 'medium');
add('Engine0|ThrustMult', '发动机推力乘�?, '该发动机模式下的推力乘数�?, '乘数变化会按比例缩放推力，影响加速与爬升；实际还取决于整机状态�?, 'mobility', 'high');
add('Engine0|OilThermalConductionCrossCoeffTable[]', '滑油横向导热�?, '滑油与相邻部件之间横向导热的系数表�?, '表值变化会改变油温传递速度，影响过热与散热节奏�?, 'mobility', 'medium');
add('Engine0|TorqueMultMinRpm', '最低转速扭矩系�?, '最低转速下的扭矩修正系数�?, '系数变化会影响低速段的扭矩输出，进而影响起步与加速�?, 'mobility', 'medium');
add('Engine0|RudderToThrust[]', '方向舵推力矢�?, '方向舵输入映射到推力矢量偏转的分量表�?, '表值变化会改变用方向舵控制推力方向的幅度，影响低速操控�?, 'mobility', 'medium');
add('Engine0|Horizontal', '水平喷口偏转', '喷口在水平方向上的偏转权重配置�?, '属矢量喷口配置，改动会改变水平推力转向的分配方式，不直接改变总推力�?, 'mobility', 'medium');
add('Engine0|ReverseToThrustDeflection[]', '反推偏转�?, '反推状态下喷口偏转量的分段表�?, '改动会影响反推时的推力方向与效率，具体表现取决于喷口结构�?, 'mobility', 'medium');
add('Engine0|ThrustMax', '最大推力配�?, '该发动机最大推力的配置块�?, '属动力核心配置，子项增删会改变各工况的推力基准�?, 'mobility', 'high');
add('Engine0|fromSuperchargerRPM', '增压器起始转�?, '增压器开始介入的转速�?, '起点变化会改变增压介入时机，影响中低转速的功率发挥�?, 'mobility', 'medium');
add('Engine0|AltitudePressureToP0', '高度压力换算', '高度与进气压力的换算系数�?, '系数变化会改变不同高度下的进气压力设定，影响功率衰减�?, 'mobility', 'medium');
add('Engine0|WaterTemperatureInertia', '水温惯�?, '冷却水温变化的惯性参数�?, '惯性变化会改变水温升降速度，影响过热与冷却的时间尺度�?, 'mobility', 'medium');
add('Engine0|AfterburnerManifoldPressure', '加力歧管压力', '加力状态下的歧管压力设定�?, '压力设定变化会影响加力推力与热负荷，实际表现取决于发动机调校�?, 'mobility', 'medium');
add('Engine0|Altitude0', '增压高度基准', '压气机第一档高度基准值�?, '基准变化会移动增压修正的参考高度，影响中高空功率保持�?, 'mobility', 'medium');
add('Engine0|Compressor', '压气机配�?, '压气机的完整参数块，包含级数与增压特性�?, '属结构配置，子参数增删会改变增压与功率曲线�?, 'structure', 'high');
add('Engine0|DegradationTime_10_5', '性能衰减时间', '发动机在指定工况下性能衰减所需的时间表�?, '时长变化会影响长时间高负荷运行的衰减速度，属耐久相关设定�?, 'mobility', 'medium');
add('Engine0|FlapsToThrust', '襟翼推力耦合', '襟翼位置对推�?喷流方向的耦合配置�?, '改动会改变放襟翼时推力方向或升力的配合，影响起降与低速操控�?, 'mobility', 'medium');
add('Engine0|HalfHealthWaterTemperatureToleranceDecrease', '半血水温容差下降', '发动机半血状态下水温容差的减少量�?, '数值变化会改变受损后过热阈值，属损伤与冷却耦合设定�?, 'mobility', 'medium');
add('Engine0|HasThrustVecMainControlsMode', '主控矢量模式', '是否启用主控制通道的推力矢量模式�?, '开关变化会改变矢量喷口的控制方式，不直接改变推力大小�?, 'structure', 'medium');
add('Engine0|Load3', '温度负载�?, '温度模型中第四个负载档的设定块�?, '负载档变化会改变该工况的温度基准，影响过热判定�?, 'mobility', 'medium');
add('Engine0|NitroConsumption', '硝基消耗量', '硝基加速系统的消耗速率�?, '消耗量变化会影响加速持续时间，实际效果取决于载量与使用方式�?, 'mobility', 'medium');
add('Engine0|NumSteps', '压气机级�?, '压气机的增压级数�?, '属结构参数，改动会重算增压特性，不能直接当作性能增减�?, 'mobility', 'medium');
add('Engine0|OilRadiatorAuto', '滑油散热自动', '滑油散热器是否自动调节�?, '开关变化会改变散热控制方式，进而影响持续出力时的油温�?, 'mobility', 'medium');
add('Engine0|PhiFeather', '顺桨角度', '螺旋桨顺桨状态对应的桨叶角�?, '角度变化会影响顺桨后的阻力与风车效应，属螺旋桨控制设定�?, 'mobility', 'medium');
add('Engine0|ReverseToThrust', '反推配置', '反推状态下推力方向的配置表�?, '表值变化会改变反推效率，具体表现取决于喷口与滑跑状态�?, 'mobility', 'medium');
add('Engine0|RPMMax', '最大转�?, '发动机允许的最大转速�?, '上限变化会影响高功率段的出力与超转保护，实际表现取决于调校�?, 'mobility', 'high');
add('Engine0|Stage1', '增压级配�?, '压气机第一级的增压配置块�?, '属结构配置，子参数变化会调整该级的增压特性�?, 'structure', 'medium');
add('Engine0|Temperature', '温度模型', '发动机温度与散热模型的整体配置块�?, '属结构配置，子项增删会改变过热、散热与损伤耦合行为�?, 'structure', 'high');
add('Engine0|ThrustRatio', '推力比例', '喷口推力分配的比例系数�?, '比例变化会改变各喷口的推力分配，影响矢量与配平表现�?, 'mobility', 'medium');
add('Engine0|TurboChargerRPMMaxAllowed', '涡轮最大转�?, '涡轮增压器允许的最高转速�?, '上限变化会影响高增压工况的可用范围与保护逻辑�?, 'mobility', 'medium');
add('Engine0|AfterCritMaxDistanceAngle', '临界后最大距离角', '螺旋桨极曲线临界后的最大距离角参数�?, '属螺旋桨极曲线设定，改动会影响大迎角下的拉力与阻力表现�?, 'aerodynamics', 'low');
add('Engine0|Cl0', '零升力系�?, '螺旋桨或翼面的零升力系数�?, '系数变化会平移升力曲线，影响配平与小迎角升力；实际取决于整机气动�?, 'aerodynamics', 'medium');
add('Engine0|ContorllerKi', '自动油门积分增益', '自动油门控制器的积分增益�?, '增益变化会改变油门修正速度，过强可能带来转速振荡�?, 'mobility', 'medium');
add('Engine0|GovernorAfterburnerParam', '加力调速器参数', '加力状态下螺旋桨调速器的目标参数�?, '参数变化会改变加力时的桨�?转速配合，影响推力输出�?, 'mobility', 'medium');
add('Engine0|InertiaMomentCoeff', '转动惯量系数', '螺旋桨或转子转动惯量的修正系数�?, '系数变化会改变加减速响应，影响油门跟随与停车风车特性�?, 'mobility', 'medium');
add('Engine0|OilFlowEffectPower', '滑油流动功率影响', '滑油流动对功率影响的经验指数�?, '指数变化会改变油温与功率的耦合强度，属调校参数�?, 'mobility', 'low');
add('Engine0|Propellor', '螺旋桨配�?, '该发动机螺旋桨的完整参数块�?, '属结构配置，子项增删会改变桨叶、调速与极曲线设定�?, 'structure', 'high');
add('Engine0|PropWidth0', '桨叶宽度', '螺旋桨第一段桨叶的宽度�?, '宽度变化会影响桨叶效率与阻力，实际表现取决于整副螺旋桨�?, 'mobility', 'medium');
add('Engine0|ThrottleRPMAuto2', '自动油门转速表', '自动油门在第三组工况下的目标转速表�?, '表值变化会改变自动油门的转速目标，影响加速与巡航管理�?, 'mobility', 'medium');
add('Engine0|WaterPropFlowSpeedCoeff', '冷却水流速系�?, '冷却水流速的修正系数�?, '系数变化会影响水冷散热效率，进而影响过热出现的时间�?, 'mobility', 'medium');
add('Engine0|AutoThrottle', '自动油门', '自动油门控制器的配置块�?, '属结构配置，子参数变化会改变油门自动调节行为�?, 'structure', 'medium');
add('Engine0|CoolingEffectiveAirSpeed', '冷却有效空�?, '散热计算中视为有效冷却的空速�?, '数值变化会改变不同速度下的散热效率，影响过热节奏�?, 'mobility', 'medium');
add('Engine0|Mode8', '发动机第九模�?, '发动机第九个工况模式的参数块�?, '属工况模式配置，变化会调整该模式下的运行参数�?, 'structure', 'medium');
add('Engine0|RadiatorMode2', '散热器模�?, '散热器第三档工作模式的参数块�?, '属散热控制配置，变化会影响散热能力与操作方式�?, 'structure', 'medium');
add('Engine0|ShaftRPMMin', '最低轴转�?, '传动轴允许的最低转速�?, '下限变化会影响怠速与低速响应，属动力传动设定�?, 'mobility', 'medium');
add('Engine0|WaterBoilingTemperature', '冷却水沸�?, '冷却水的沸点温度�?, '沸点变化会移动过热阈值，影响高负荷下的可用时间�?, 'mobility', 'medium');
add('Engine0|WaterThermalConductionCrossCoeffTable', '水横向导热表', '冷却水与相邻部件横向导热的系数表�?, '表值变化会改变水温传递速度，影响散热节奏�?, 'mobility', 'medium');
add('Engine1|FlapsToThrust[]', '襟翼推力分量', '襟翼位置映射到该喷口推力方向的分量表�?, '表值变化会改变放襟翼时的推力分配，影响低速与起降操控�?, 'mobility', 'medium');
add('Engine1|AileronsToThrust[]', '副翼推力矢量', '副翼输入映射到喷口推力偏转的分量表�?, '表值变化会改变用副翼控制推力方向的幅度，影响滚转响应�?, 'mobility', 'medium');
add('Engine1|RudderToThrustDeflection[]', '方向舵推力偏�?, '方向舵输入映射到喷口偏转的分量表�?, '表值变化会改变方向舵参与推力转向的强度，影响偏航控制�?, 'mobility', 'medium');
add('Engine1|VtolToThrustDeflection[]', '垂直起降推力偏转', '垂直起降模式下喷口偏转量的分段表�?, '改动会影响垂直起降时的推力方向分配，具体表现取决于喷口结构�?, 'mobility', 'medium');
add('Engine1|Direction', '喷口方向', '喷口推力方向向量�?, '属安装方向配置，改动会改变推力作用方向，不直接改变推力大小�?, 'structure', 'medium');
add('Engine1|FlapsToThrust', '襟翼推力配置', '襟翼与该喷口推力耦合的配置块�?, '属结构配置，子项变化会改变放襟翼时的推力配合�?, 'structure', 'medium');
add('Engine1|Position', '喷口位置', '喷口安装位置坐标�?, '属安装位置配置，改动会影响推力作用点与外观�?, 'structure', 'medium');
add('Engine1|RudderToThrustDeflection', '方向舵推力偏转配�?, '方向舵与喷口偏转耦合的配置块�?, '属结构配置，子项变化会改变方向舵参与推力转向的方式�?, 'structure', 'medium');
add('Engine1|Type', '发动机类�?, '该发动机或喷口的类型编号�?, '类型编号切换会改变逻辑分支，属配置归类而非直接性能数值�?, 'structure', 'medium');
add('Engine1|ContorllerKd', '自动油门微分增益', '自动油门控制器的微分增益�?, '增益变化会改变油门修正的阻尼，过强可能引起抖动�?, 'mobility', 'medium');
add('Engine1|NozzleAnglesAxesWeights', '喷口角度轴权�?, '喷口角度在各轴上的权重配置块�?, '属矢量喷口配置，子项变化会改变各轴偏转的分配比例�?, 'structure', 'medium');
add('Engine1|UseTime', '灭火使用时间', '灭火系统的有效作用时长�?, '时长变化会影响灭火持续时间，实际效果取决于火情与系统配置�?, 'mobility', 'medium');

/* ---------- Aerodynamics ---------- */
add('Aerodynamics|alphaCritHigh', '高迎角临界角', '机翼在高迎角一侧的临界迎角�?, '改动会移动失速边界，影响大迎角下的升力与操控余量；具体还取决于整机气动�?, 'aerodynamics', 'high');
add('Aerodynamics|lineClCoeff', '线性升力斜�?, '升力曲线线性段的斜率系数�?, '斜率变化会改变单位迎角产生的升力，影响盘旋与拉升手感；实际取决于整机气动�?, 'aerodynamics', 'high');
add('Aerodynamics|AfterCritDeclineCoeff', '临界后升力衰�?, '超过临界迎角后升力下降快慢的系数�?, '数值变化会影响临界迎角后的升力衰减与操控余量；具体手感还取决于整机气动与重量�?, 'aerodynamics', 'high');
add('Aerodynamics|ClAfterCrit', '临界后升力�?, '临界迎角之后的升力系数取值�?, '改动会改变失速后的残余升力，影响失速改出与低速操控；实际还取决于整机�?, 'aerodynamics', 'high');
add('Aerodynamics|Slats', '缝翼偏转', '缝翼（Slats）在当前襟翼档位下的偏转量�?, '偏转量变化会改变大迎角升力与失速特性，具体表现取决于机翼与飞控�?, 'aerodynamics', 'medium');
add('Aerodynamics|AnglesMultiplierPitch', '俯仰角倍率', '升降舵俯仰角指令的分段倍率表�?, '倍率变化会改变同样杆量下的俯仰幅度，影响操控灵敏度；实际还取决于速度�?, 'aerodynamics', 'medium');
add('Aerodynamics|SensitivityCd', '阻力敏感�?, '阻力对舵面偏转的敏感度配置表�?, '敏感度变化会影响偏转舵面带来的附加阻力，进而影响能量保持�?, 'aerodynamics', 'medium');
add('Aerodynamics|AnglesMultiplierYaw', '偏航角倍率', '方向舵偏航角指令的分段倍率表�?, '倍率变化会改变同样舵量下的偏航幅度，影响协调转弯与侧滑控制�?, 'aerodynamics', 'medium');
add('Aerodynamics|MNE', '结构马赫限制', '机翼结构允许的最大马赫数（MNE）�?, '限制变化会移动高速抖振与结构风险边界，实际表现还取决于高度与载弹�?, 'aerodynamics', 'high');
add('Aerodynamics|DownwashType', '下洗模型类型', '机翼下洗流的模型类型编号�?, '类型切换会改变尾翼受到的下洗影响，属模型分支选择而非直接数值�?, 'aerodynamics', 'low');
add('Aerodynamics|RightIn', '右内翼面�?, '右内侧机翼的参考面积�?, '面积变化会影响升力与阻力分配，进而影响滚转配平；实际取决于整机气动�?, 'aerodynamics', 'high');
add('Aerodynamics|AoaShiftAdd', '迎角偏移�?, '升力曲线整体迎角偏移的附加量�?, '偏移会平移升力曲线，改变配平迎角与失速边界；具体表现取决于整机�?, 'aerodynamics', 'medium');
add('Aerodynamics|FlapsAxis', '襟翼轴配�?, '襟翼转轴与偏转方向的配置块�?, '属结构配置，子项变化会改变襟翼运动方式与气动增量�?, 'aerodynamics', 'medium');
add('Aerodynamics|Takeoff', '起飞襟翼�?, '起飞襟翼档位的偏转与气动配置�?, '档位参数变化会影响起飞升力与阻力，具体表现取决于机重与场地�?, 'aerodynamics', 'medium');
add('Aerodynamics|GearCd', '起落架阻力系�?, '起落架放下时产生的附加阻力系数�?, '系数变化会影响放起落架后的减速与极速，实际取决于整机阻力�?, 'aerodynamics', 'high');
add('Aerodynamics|ClToCmCoeff', '俯仰力矩系数', '升力对俯仰力矩的耦合系数�?, '系数变化会改变升力变化带来的俯仰趋势，影响配平与稳定性�?, 'aerodynamics', 'medium');
add('Aerodynamics|FlapsShift', '襟翼偏移�?, '襟翼偏转带来的迎�?力矩偏移表�?, '偏移量变化会改变放襟翼后的配平需求，影响起降手感�?, 'aerodynamics', 'medium');
add('Aerodynamics|NoFlaps', '无襟翼状�?, '襟翼收起状态下的气动配置块�?, '属结构配置，子项变化会改变干净构型的气动参数�?, 'aerodynamics', 'medium');
add('Aerodynamics|SweepAxisByMachAuto', '自动后掠�?, '按马赫数自动调整后掠轴的配置表�?, '表值变化会影响高速时的机翼后掠与配平，具体表现取决于机型�?, 'aerodynamics', 'medium');
add('Aerodynamics|chutePos', '减速伞位置', '减速伞作用点或挂点位置�?, '属位置配置，改动会影响减速伞的力矩与表现，不直接改变伞阻力�?, 'aerodynamics', 'medium');

/* ---------- Gear / Instructor / Mass / Passport ---------- */
add('Gear|SpringCoeff', '起落架弹簧系�?, '起落架支柱弹簧的刚度系数�?, '刚度变化会影响落地缓冲与地面姿态，具体表现取决于机重与支柱行程�?, 'mobility', 'high');
add('Gear|SpringHeight', '起落架弹簧高�?, '起落架支柱弹簧的压缩高度设定�?, '高度变化会影响机身离地与缓冲行程，进而影响起降表现�?, 'mobility', 'medium');
add('Gear|BreakTresholdMult', '起落架断裂阈�?, '起落架断裂判定的阈值倍率�?, '倍率变化会改变起落架可承受的冲击范围，属结构耐久设定�?, 'mobility', 'medium');
add('Gear|StrutL', '左起落架支柱', '左侧起落架支柱的完整参数块�?, '属结构配置，子项增删会改变该支柱的缓冲与承载特性�?, 'structure', 'medium');
add('Gear|Pitch', '起落架俯仰角', '起落架安装或接地时的俯仰角设定�?, '角度变化会影响地面姿态与起飞抬头，具体表现取决于机体重心�?, 'mobility', 'medium');
add('Gear|CenterGearType', '中置起落架类�?, '中置起落架的类型（如固定式）�?, '类型切换会改变起落架逻辑分支，属配置归类�?, 'structure', 'medium');
add('Instructor|allowedRollRateCoeff[]', '允许滚转率系�?, '鼠标瞄准辅助允许的滚转率分段系数�?, '系数变化会改变辅助限制下的滚转幅度，影响鼠标操控手感�?, 'mobility', 'medium');
add('Instructor|dirXZToRollRateLim[]', '方向转滚转限�?, '水平方向输入映射到滚转率限制的分段表�?, '表值变化会改变转向时的滚转分配，影响协调转向手感�?, 'mobility', 'medium');
add('Instructor|forceAdvanced', '强制高级模式', '是否强制启用高级鼠标瞄准辅助模式�?, '开关变化会切换辅助逻辑，属操控配置而非机体性能�?, 'mobility', 'low');
add('Instructor|rollandPullUpWishDirMin', '滚转拉升方向阈�?, '滚转与拉升意图方向判定的最小阈值�?, '阈值变化会影响辅助系统识别玩家意图的灵敏度�?, 'mobility', 'low');
add('Instructor|critMult', '辅助临界倍率', '鼠标瞄准辅助在临界状态下的修正倍率表�?, '倍率变化会影响接近失速时辅助介入的强弱，实际手感取决于调参�?, 'mobility', 'medium');
add('Instructor|Instructor', '鼠标瞄准辅助', '鼠标瞄准辅助系统的总配置块�?, '属控制结构配置，子项增删会改变辅助逻辑，不代表机体性能变化�?, 'structure', 'medium');
add('Instructor|rollRateLimToDirXZFactorMax', '滚转限制方向系数', '滚转率限制换算到水平方向的最大系数�?, '系数变化会影响转向时滚转与方向的配比，属操控调校�?, 'mobility', 'medium');
add('Mass|tank5_priority', '油箱供油优先�?, '第五号油箱在供油顺序中的优先级�?, '优先级变化会改变燃油消耗顺序，进而影响重心变化过程�?, 'mobility', 'medium');
add('Mass|tank6_capacity', '油箱容量', '第六号油箱的可用容量�?, '容量变化会改变总油量与续航，也会影响满油重心；实际取决于油箱布局�?, 'mobility', 'high');
add('Mass|tank1_capacity', '一号油箱容�?, '第一号油箱的可用容量�?, '容量变化会改变总油量与续航，也会影响满油重心；实际取决于油箱布局�?, 'mobility', 'high');
add('Mass|tank9_external', '外部油箱标记', '第九号油箱是否作为外部可抛弃油箱�?, '标记变化会改变该油箱的抛弃与供油逻辑，属于配置归类�?, 'structure', 'medium');
add('Mass|tank10_external', '外挂油箱标记', '第十号油箱是否作为外部可抛弃油箱�?, '标记变化会改变该油箱的抛弃与供油逻辑，属于配置归类�?, 'structure', 'medium');
add('Mass|tank12_external', '外部油箱标记', '第十二号油箱是否作为外部可抛弃油箱�?, '标记变化会改变该油箱的抛弃与供油逻辑，属于配置归类�?, 'structure', 'medium');
add('Mass|tank1_priority', '一号油箱优先级', '第一号油箱在供油顺序中的优先级�?, '优先级变化会改变燃油消耗顺序，进而影响重心变化过程�?, 'mobility', 'medium');
add('Mass|tank1_system', '油箱系统编号', '第一号油箱所属的供油系统编号�?, '编号变化会改变油箱分组与供油路径，属配置归类�?, 'structure', 'medium');
add('Mass|tank4_system', '油箱系统编号', '第四号油箱所属的供油系统编号�?, '编号变化会改变油箱分组与供油路径，属配置归类�?, 'structure', 'medium');
add('Mass|fuelDumpingRate', '放油速率', '燃油排放系统每秒可排出的油量�?, '速率变化会影响减重速度与放油耗时，具体表现取决于载油量�?, 'mobility', 'high');
add('Mass|FuelAccumulatorFlowRate', '蓄压器燃油流�?, '燃油蓄压器的流量设定�?, '流量变化会影响供油稳定性，进而影响大机动或倒飞时的供油�?, 'mobility', 'medium');
add('Mass|FlapsDestructionIndSpeedP', '襟翼解体速度', '襟翼允许的指示空速上限表�?, '限速变化会影响可放襟翼的速度范围，超出后可能触发结构损坏�?, 'aerodynamics', 'medium');
add('Mass|FlapsDestructionIndSpeedP3[]', '襟翼解体速度�?, '第三组襟翼档位的解体指示空速表�?, '表值变化会调整各档襟翼的可用速度区间，属结构限制设定�?, 'aerodynamics', 'medium');
add('Mass|SeparateFuelTanks', '独立油箱', '是否将各油箱作为互相独立的供油单元�?, '开关变化会改变供油与耗尽顺序，影响重心与续航表现�?, 'structure', 'medium');
add('Passport|maxSpeedSpeedType', '极速速度类型', '资料卡极速采用的速度类型（如真空速或指示空速）�?, '只改变资料卡与统计的换算口径，不改变实际飞行性能�?, 'progression', 'medium');
add('Passport|maxClimbRateNom', '标称爬升�?, '资料卡中的标称爬升率数值表�?, '属展示与统计字段，变化会更新资料卡数据，不直接改变飞行模型�?, 'progression', 'high');
add('Passport|maxRollRateLeft', '左滚转率', '资料卡中的左滚转率数值�?, '属展示与统计字段，改动会更新资料卡，不直接改变机体滚转性能�?, 'progression', 'high');
add('Passport|speedMax1', '极速标定�?, '资料卡中某一高度档的极速标定数值�?, '属展示与统计字段，变化会更新资料卡数据，不直接改变飞行模型�?, 'progression', 'medium');
add('Passport|speedWEP1', '加力极速标定�?, '资料卡中加力状态极速的标定数值�?, '属展示与统计字段，变化会更新资料卡数据，不直接改变飞行模型�?, 'progression', 'medium');

/* ---------- flight model singles ---------- */
add('AirbrakeLimMaxByMach[]', '减速板马赫限制', '减速板可用范围随马赫数变化的限制表�?, '表值变化会改变高速时减速板的允许开度，属结构与气动限制�?, 'aerodynamics', 'high');
add('AileronAngles[]', '副翼角度', '副翼在各操纵档位下的偏转角度表�?, '角度变化会改变副翼权限，影响滚转响应；实际还取决于速度与气动�?, 'aerodynamics', 'high');
add('ElevatorsEffectiveSpeed[]', '升降舵有效速度', '升降舵效率随速度变化的分段表�?, '表值变化会改变不同速度下的俯仰权限，影响高速操控与配平�?, 'aerodynamics', 'high');
add('MaxSpeedNearGround', '近地极�?, '近地高度下的参考极速数值�?, '多用于统计与 AI 参考，改动不直接改变飞行模型；实际极速仍由推力与阻力决定�?, 'progression', 'medium');
add('FinHeight', '垂尾高度', '垂直尾翼的高度尺寸�?, '尺寸变化会影响航向稳定性与侧风响应，具体表现取决于整机气动�?, 'aerodynamics', 'high');
add('AileronEffectiveSpeed', '副翼有效速度', '副翼效率达到稳定值的参考速度�?, '数值变化会改变副翼权限随速度建立的快慢，影响滚转手感�?, 'aerodynamics', 'medium');
add('ArcadeMaxRollCoeff', '街机滚转系数', '街机模式下滚转速度的缩放系数�?, '系数变化会改变街机模式的滚转快慢，不影响真实模式飞行模型�?, 'mobility', 'medium');
add('ElevatorAngles', '升降舵角�?, '升降舵全偏转角度设定�?, '角度变化会改变俯仰权限，影响拉升与配平；实际还取决于速度与气动�?, 'aerodynamics', 'high');
add('SlatsRelAoa', '缝翼相对迎角', '缝翼开始偏转所对应的相对迎角表�?, '表值变化会移动缝翼介入时机，影响大迎角升力与失速特性�?, 'aerodynamics', 'medium');
add('Vne', '极限速度', '机体允许的极限速度（VNE）�?, '限值变化会移动结构风险边界，影响高速俯冲的可用范围�?, 'aerodynamics', 'high');
add('WingWaveMassRel', '机翼颤振质量�?, '机翼颤振与质量相关的比例参数�?, '比例变化会影响高速颤振边界，具体表现取决于机翼结构与挂载�?, 'aerodynamics', 'medium');
add('AllowModsToChangeLongidutialBalance', '允许改装改平�?, '是否允许改装件改变飞机纵向平衡�?, '开关变化会改变改装对重心的影响方式，属配置规则而非气动数值�?, 'structure', 'medium');
add('CockpitDoorBlockSpeed', '座舱盖限�?, '座舱盖可开启的允许速度上限�?, '限值变化会影响开盖操作的可用范围，属表现与结构限制�?, 'aerodynamics', 'medium');
add('Transmission0|PropellerReductor0', '螺旋桨减速比', '第一组螺旋桨减速器的传动比�?, '减速比变化会改变桨尖转速与扭矩传递，影响推力与效率�?, 'mobility', 'high');
add('Transmission0|MidAxisPitch1', '中轴桨距', '中轴传动第二档的桨距设定�?, '桨距变化会改变该工况下的推力与转速匹配，影响加速表现�?, 'mobility', 'medium');
add('FlyByWire|AileronsMode', '电传副翼模式', '电传飞控中副翼的控制模式（速率或角度）�?, '模式切换会改变副翼指令的解释方式，影响滚转手感，属控制逻辑配置�?, 'mobility', 'medium');

/* ---------- Areas / Focus / AvailableControls ---------- */
add('Areas|Keel', '龙骨参考面�?, '机体龙骨方向的参考面积�?, '面积变化会影响侧向力与阻力计算，具体表现取决于整机气动�?, 'aerodynamics', 'high');
add('Areas|WingRightIn', '右内翼面�?, '右内侧机翼的参考面积�?, '面积变化会影响升力与滚转配平，实际取决于机翼布局�?, 'aerodynamics', 'high');
add('Areas|WingRightCut', '右内翼切除面�?, '右内侧机翼被切除部分的面积�?, '切除面积变化会影响受损后的升力与滚转，属结构损伤相关设定�?, 'aerodynamics', 'medium');
add('Focus|AlphaShift', '焦点迎角偏移', '气动焦点对应的迎角偏移量�?, '偏移会改变焦点与重心的相对位置，影响纵向稳定性与配平�?, 'aerodynamics', 'medium');
add('Focus|Keel', '龙骨焦点', '龙骨方向气动焦点的位置参数�?, '位置变化会影响侧向稳定性，具体表现取决于整机布局�?, 'aerodynamics', 'medium');
add('Focus|VertStab', '垂尾焦点', '垂直尾翼气动焦点的位置参数�?, '位置变化会影响航向稳定性与侧滑响应，实际取决于整机气动�?, 'aerodynamics', 'medium');
add('Focus|WingVWingFocusMultiplier', 'V 翼焦点倍率', 'V 形翼焦点位置的修正倍率�?, '倍率变化会影响滚转与偏航的耦合，属气动焦点调校�?, 'aerodynamics', 'medium');
add('AvailableControls|mechRangeOnGround[]', '地面机械行程', '地面状态下机械操纵面的可用行程表�?, '行程变化会影响地面操控权限，属控制范围配置�?, 'structure', 'medium');
add('AvailableControls|hasCombatFlapsPosition', '战斗襟翼档位', '是否提供战斗襟翼档位�?, '开关变化会改变可用襟翼档位，影响空战中的升力与阻力选择�?, 'structure', 'medium');
add('AvailableControls|Auto', '自动后掠模式', '后掠控制是否提供自动模式�?, '开关变化会改变机翼后掠的操作方式，属控制配置�?, 'structure', 'medium');
add('AvailableControls|HasSweepControlMode', '后掠控制模式', '后掠翼控制模式的配置块�?, '属控制结构配置，子项变化会改变后掠的操作逻辑�?, 'structure', 'medium');
add('AvailableControls|secondaryMechRange', '次级机械行程', '次级机械操纵面的行程范围表�?, '范围变化会影响辅助操纵面的权限，属控制范围配置�?, 'structure', 'medium');
add('AvailableControls|airbrakeLimits', '减速板限制', '减速板开度与速度限制的配置块�?, '属限制配置，变化会影响减速板可用范围与保护逻辑�?, 'structure', 'medium');
add('AvailableControls|hasWheelBrakeControl', '机轮刹车控制', '是否提供机轮刹车控制�?, '开关变化会改变地面刹车可用性，影响起降滑跑�?, 'structure', 'medium');

/* ---------- PropellerType0 / 1 ---------- */
add('PropellerType0|FlapCompensatorEfficiency[]', '襟翼补偿效率', '襟翼对螺旋桨补偿效率的分段表�?, '表值变化会改变放襟翼时的桨距补偿，影响进近与低速推力�?, 'mobility', 'medium');
add('PropellerType0|PitchCoaxialDiffAngles[]', '共轴桨距差角', '共轴螺旋桨前后桨距差角的取值表�?, '差角变化会影响共轴桨的效率与振动，具体表现取决于桨叶设计�?, 'mobility', 'medium');
add('PropellerType0|PitchCoaxialDiffAngles', '共轴桨距差配�?, '共轴螺旋桨桨距差的配置表�?, '属结构配置，表值变化会改变前后桨的载荷分配�?, 'mobility', 'medium');
add('PropellerType0|alphaCritLow', '低迎角临界角', '螺旋桨桨叶低迎角侧的临界迎角�?, '改动会移动桨叶失速边界，影响大侧滑或大迎角下的拉力�?, 'aerodynamics', 'medium');
add('PropellerType0|ArcadeTangAirFlowMin', '街机切向气流下限', '街机模式下切向气流速度的下限�?, '下限变化会影响街机模式的螺旋桨表现，不影响真实模式�?, 'mobility', 'low');
add('PropellerType0|CdMin', '最小阻力系�?, '桨叶极曲线的最小阻力系数�?, '系数变化会影响螺旋桨效率与风车阻力，具体表现取决于飞行状态�?, 'aerodynamics', 'high');
add('PropellerType0|GovernorMaxParam', '调速器最大参�?, '螺旋桨调速器的最大目标参数�?, '上限变化会改变可达到的最大桨距或转速，影响高功率段推力�?, 'mobility', 'medium');
add('PropellerType0|AlwaysEnableTorqueAndGyro', '常开扭矩陀螺效�?, '是否始终启用螺旋桨扭矩与陀螺效应�?, '开关变化会改变螺旋桨反扭与陀螺力矩的表现，属物理开关�?, 'mobility', 'medium');
add('PropellerType0|Damage', '螺旋桨损伤配�?, '螺旋桨损伤判定与受损表现的配置块�?, '属结构配置，子项变化会影响桨叶受损后的表现与判定�?, 'structure', 'medium');
add('PropellerType0|FlyBarToCylicAxes', '飞杆周期变距�?, '飞杆输入映射到周期变距的轴配置�?, '属控制配置，变化会改变周期变距的响应方向�?, 'mobility', 'low');
add('PropellerType0|HasCyclicPitchControl', '周期变距控制', '是否具备周期变距（cyclic pitch）控制�?, '开关变化会改变旋翼/桨叶的控制方式，属配置归类�?, 'mobility', 'medium');
add('PropellerType0|RollDamping', '滚转阻尼配置', '螺旋桨滚转阻尼的配置表�?, '属气动阻尼配置，变化会影响滚转收敛速度�?, 'aerodynamics', 'medium');
add('PropellerType0|RollDamping[]', '滚转阻尼�?, '螺旋桨滚转阻尼的分段取值表�?, '表值变化会影响不同状态下滚转阻尼的强弱，属调校参数�?, 'aerodynamics', 'medium');
add('PropellerType1|NonAxialFlowShakeRange[]', '非轴向气流抖振范�?, '非轴向气流引发抖振的范围表�?, '范围变化会影响侧滑或大迎角下的抖振表现，属气动与表现参数�?, 'aerodynamics', 'medium');
add('PropellerType1|PitchCyclicRollAngles[]', '周期变距滚转�?, '周期变距在滚转方向上的角度表�?, '表值变化会改变周期变距产生的滚转力矩，影响操控响应�?, 'mobility', 'medium');
add('PropellerType1|AfterCritDeclineCoeff', '临界后拉力衰�?, '桨叶超过临界迎角后拉力下降的系数�?, '系数变化会影响大迎角下的拉力衰减，具体表现取决于桨叶与气流�?, 'aerodynamics', 'medium');
add('PropellerType1|VortexRingVFlowMult[]', '涡环流速度倍率', '涡环状态下气流速度的修正倍率表�?, '倍率变化会影响涡环状态下的拉力损失，属气动调校�?, 'aerodynamics', 'medium');
add('PropellerType1|Aoa0', '基准迎角', '桨叶基准迎角设定�?, '基准变化会平移桨叶迎角工作范围，影响效率与失速边界�?, 'aerodynamics', 'medium');
add('PropellerType1|Coaxial', '共轴标志', '该螺旋桨是否为共轴结构�?, '标志切换会改变桨叶组合与效率计算，属结构归类�?, 'structure', 'high');
add('PropellerType1|DamagedFrictionAccel', '受损摩擦加速度', '桨叶受损后附加摩擦对应的减速度�?, '数值变化会影响受损后螺旋桨的拖拽与转速衰减，属损伤表现参数�?, 'mobility', 'medium');
add('PropellerType1|FlyBarToCylicAxes', '飞杆周期变距�?, '飞杆输入映射到周期变距的轴配置�?, '属控制配置，变化会改变周期变距的响应方向�?, 'mobility', 'low');
add('PropellerType1|GovernorMinParam', '调速器最小参�?, '螺旋桨调速器的最小目标参数�?, '下限变化会改变可达到的最小桨距或转速，影响减速与下降性能�?, 'mobility', 'medium');
add('PropellerType1|HasManualPitchControl', '手动桨距控制', '是否允许手动调节桨距�?, '开关变化会改变可用操作，进而影响不同工况下的桨距选择�?, 'mobility', 'medium');
add('PropellerType1|OswaldsEfficiencyNumber', '奥斯瓦尔德效�?, '描述桨叶诱导损失随拉力变化的效率系数�?, '系数变化会影响诱导损失与效率，具体手感取决于整副螺旋桨与气流�?, 'aerodynamics', 'high');
add('PropellerType1|PitchMin', '最小桨距角', '螺旋桨允许的最小桨距角�?, '下限变化会限制高转速低桨距工况，影响加速与减速表现�?, 'mobility', 'medium');
add('PropellerType1|ScreenEffectThrustMultMax', '遮蔽效应推力倍率', '机体对螺旋桨气流的遮蔽效应最大推力倍率�?, '倍率变化会影响低速大功率时的推力损失，属气动干扰设定�?, 'aerodynamics', 'medium');

/* ---------- Propeller0 / 1 ---------- */
add('Propeller0|AxisDirection[]', '桨轴方向', '螺旋桨旋转轴方向向量的分量�?, '属安装方向配置，改动会改变旋转轴指向，不直接改变拉力大小�?, 'structure', 'medium');
add('Propeller0|AxisDirection', '桨轴方向配置', '螺旋桨旋转轴方向的配置表�?, '属结构配置，变化会改变旋转平面与拉力方向�?, 'structure', 'medium');
add('Propeller0|ClAfterCritHigh', '高迎角临界后升力', '桨叶高迎角侧超过临界后的升力系数�?, '系数变化会影响大迎角下的桨叶升力与失速表现，属极曲线设定�?, 'aerodynamics', 'medium');
add('Propeller0|Type', '螺旋桨类�?, '螺旋桨的类型编号�?, '类型切换会改变螺旋桨逻辑分支，属配置归类�?, 'structure', 'medium');
add('Propeller0|BladeToShaftTorqueMult', '桨叶轴扭矩系�?, '桨叶传递到轴的扭矩缩放系数�?, '系数变化会影响螺旋桨吸收的扭矩与转速匹配，进而影响推力�?, 'mobility', 'medium');
add('Propeller0|Cl0', '零升力系�?, '螺旋桨桨叶的零升力系数�?, '系数变化会平移桨叶升力曲线，影响小迎角效率；实际取决于桨叶设计�?, 'aerodynamics', 'medium');
add('Propeller0|CriticalIas', '螺旋桨临界空�?, '螺旋桨受损判定对应的临界指示空速�?, '限值变化会影响高速时螺旋桨受损的判定范围，属结构限制�?, 'mobility', 'medium');
add('Propeller0|Diameter', '螺旋桨直�?, '螺旋桨的直径尺寸�?, '直径变化会影响桨尖速度与拉力效率，具体表现取决于发动机转速�?, 'mobility', 'high');
add('Propeller0|Governor', '调速器配置', '螺旋桨调速器的完整参数块�?, '属结构配置，子项增删会改变桨距与转速的调节方式�?, 'structure', 'medium');
add('Propeller0|GovernorType', '调速器类型', '螺旋桨调速器的类型编号�?, '类型切换会改变调速逻辑分支，属配置归类�?, 'structure', 'medium');
add('Propeller0|InertiaMomentCoeff', '转动惯量系数', '螺旋桨转动惯量的修正系数�?, '系数变化会改变加减速响应与风车特性，影响油门跟随�?, 'mobility', 'medium');
add('Propeller0|PitchCyclicPitchAngles', '周期变距�?, '周期变距在俯仰方向上的角度表�?, '表值变化会改变周期变距产生的俯仰力矩，影响操控响应�?, 'mobility', 'medium');
add('Propeller0|Pos', '螺旋桨位�?, '螺旋桨安装位置坐标�?, '属安装位置配置，改动会影响拉力作用点与外观�?, 'structure', 'medium');
add('Propeller0|ScreenEffectThrustMultMax', '遮蔽效应推力倍率', '机体遮蔽对螺旋桨推力的最大影响倍率�?, '倍率变化会影响低速大功率时的推力损失，属气动干扰设定�?, 'aerodynamics', 'medium');
add('Propeller1|ClAfterCritLow', '低迎角临界后升力', '桨叶低迎角侧超过临界后的升力系数�?, '系数变化会影响负迎角下的桨叶升力与失速，属极曲线设定�?, 'aerodynamics', 'medium');
add('Propeller1|VortexRingVFlowMult[]', '涡环流速度倍率', '涡环状态下气流速度的修正倍率表�?, '倍率变化会影响涡环状态下的拉力损失，属气动调校�?, 'aerodynamics', 'medium');
add('Propeller1|AlwaysEnableForce', '常开作用�?, '是否始终启用该螺旋桨的作用力�?, '开关变化会改变螺旋桨是否参与受力计算，属物理开关�?, 'mobility', 'medium');
add('Propeller1|ClCritLow', '低迎角临界升�?, '桨叶低迎角侧的临界升力系数�?, '数值变化会移动桨叶失速边界，影响大侧滑或负迎角下的拉力�?, 'aerodynamics', 'medium');
add('Propeller1|CyclicPitchAxisDirectionPitch[]', '周期变距俯仰方向', '周期变距在俯仰轴上的方向向量�?, '属方向配置，变化会改变周期变距的作用方向�?, 'structure', 'medium');
add('Propeller1|FlyBarStabilizationMult', '飞杆稳定倍率', '飞杆稳定作用的缩放倍率�?, '倍率变化会影响旋�?桨叶的稳定增益，属控制调校�?, 'mobility', 'low');
add('Propeller1|GovernorMinParam', '调速器最小参�?, '螺旋桨调速器的最小目标参数�?, '下限变化会改变可达到的最小桨距或转速，影响减速与下降性能�?, 'mobility', 'medium');
add('Propeller1|HasManualPitchControl', '手动桨距控制', '是否允许手动调节桨距�?, '开关变化会改变可用操作，进而影响不同工况下的桨距选择�?, 'mobility', 'medium');
add('Propeller1|PitchCoaxialDiffAngles', '共轴桨距差配�?, '共轴螺旋桨桨距差的配置表�?, '属结构配置，表值变化会改变前后桨的载荷分配�?, 'mobility', 'medium');
add('Propeller1|Polar', '桨叶极曲�?, '桨叶极曲线的完整参数块�?, '属结构配置，子项增删会改变桨叶升阻特性�?, 'structure', 'medium');
add('Propeller1|ScreenEffectVelMult', '遮蔽效应速度倍率', '机体遮蔽对螺旋桨来流速度的影响倍率�?, '倍率变化会影响低速时的有效来流，进而影响拉力�?, 'aerodynamics', 'medium');

/* ---------- weapons / ammo ---------- */
add('commonWeapons|[]', '武器条目', '武器列表中的一个武器条目，包含该武器的炮塔、弹药与射击限制参数�?, '条目增删或结构调整会改变该武器的挂载与射击参数；实际表现还取决于载具与武器类型�?, 'firepower', 'high');
add('commonWeapons|head', '炮塔基座', '炮塔基座（head）所引用的模型骨骼名�?, '属模型挂接引用，变化通常意味着炮塔结构或骨骼重命名�?, 'reference', 'medium');
add('commonWeapons|trigger', '射手绑定', '该武器由哪个射手位置（gunner 编号）控制�?, '绑定变化会改变武器归属的射手，影响可用视角与射击方式�?, 'firepower', 'medium');
add('commonWeapons|stopForFire', '停车开�?, '是否要求载具停稳后才能开火�?, '开关变化会改变射击条件，影响行进间射击的可用性�?, 'firepower', 'medium');
add('commonWeapons|barrelDP', '炮管损伤部件', '炮管对应的损伤模型部件引用�?, '属损伤模型引用，变化会影响炮管受损判定；不直接改变穿深或射速�?, 'reference', 'medium');
add('commonWeapons|hatchAnimVar', '舱盖动画变量', '舱盖开合动画所使用的变量名�?, '属动画引用，变化只影响舱盖动画的播放方式�?, 'visual', 'medium');
add('commonWeapons|recoilOffset', '炮管后坐偏移', '开火时炮管后坐的位移偏移量�?, '属表现层位移，变化影响开火观感与炮管位置，不改变弹道�?, 'visual', 'medium');
add('commonWeapons|triggerGroup', '扳机分组', '武器所属的扳机分组（如主武器组）�?, '分组变化会改变武器与开火键的对应关系，影响操作方式�?, 'firepower', 'medium');
add('commonWeapons|AttackMaxDistance', '最大攻击距�?, '武器或火控允许攻击的最大距离�?, '限值变化会影响可攻击范围与 AI 行为；不代表弹药实际有效射程�?, 'firepower', 'high');
add('commonWeapons|forceEnabled', '强制启用稳定�?, '是否强制启用该武器的稳定器�?, '开关变化会改变稳定器是否生效，影响行进间瞄准稳定性�?, 'firepower', 'medium');
add('commonWeapons|linkedAnimPart', '关联动画部件', '与武器联动的动画部件定义�?, '属动画结构引用，变化会影响联动动画的挂接方式�?, 'visual', 'medium');
add('commonWeapons|targetPriority', '目标优先�?, '该武器选择目标时的优先级列表�?, '表项变化会影响自动武器的目标选择顺序，属火控配置�?, 'sensor', 'medium');
add('WeaponSlots|emitter', '挂载发射�?, '武器挂载所使用的发射点或挂架特效名�?, '属表现与挂接引用，变化会影响发射特效与挂点外观�?, 'visual', 'medium');
add('WeaponSlots|mass', '挂载重量', '该挂载物的重量�?, '重量变化会影响载具总重与重心，进而影响加速、爬升与配平�?, 'mobility', 'high');
add('WeaponSlots|loadFactorLimit', '挂载过载限制', '该挂载物允许承受的过载上限�?, '限制变化会影响高过载机动时的挂载脱落判定，属结构限制�?, 'structure', 'medium');
add('WeaponSlots|Weapon', '挂载武器定义', '武器挂槽中的一个具体武器定义条目�?, '条目增删会改变该挂槽可用的武器与参数；实际表现取决于武器类型�?, 'firepower', 'high');
add('WeaponSlots|sensors', '挂载传感�?, '挂槽附带的传感器配置�?, '配置变化会改变该挂载提供的探测或观瞄能力；具体还取决于传感器类型�?, 'sensor', 'medium');
add('ammoStowages|ammoStowages', '弹药存放', '弹药架与弹药存放位置的配置块�?, '存放布局变化会影响弹药布置与殉爆判定，属损伤模型相关配置�?, 'firepower', 'high');
add('ammoStowages|ammo_body_28_dm', '车体弹药架部�?, '车体弹药架对应的损伤模型部件参数�?, '属弹药架损伤配置，变化会影响该处弹药被命中后的处理方式�?, 'firepower', 'medium');
add('ammoStowages|ammo_turret_28_dm', '炮塔弹药架部�?, '炮塔弹药架对应的损伤模型部件参数�?, '属弹药架损伤配置，变化会影响炮塔内弹药被命中后的处理方式�?, 'firepower', 'medium');
add('ammoStowages|fireEvent', '弹药起火事件', '弹药架起火时触发的事件名�?, '属事件引用，变化只影响起火时触发的效果或逻辑�?, 'reference', 'medium');
add('weapon_presets|preset', '武器预设结构', '武器预设的数据结构（对象或数组）�?, '结构变化属于配置格式调整，会影响预设的解析方式而非性能数值�?, 'structure', 'medium');

/* ---------- modifications ---------- */
add('modifications|[]', '改装效果条目', '某个改装�?effects 下的条目数组，用于向载具注入武器、传感器或损伤部件配置�?, '条目增删会改变该改装件启用后生效的配置；具体效果取决于挂载的载具与改装内容�?, 'structure', 'medium');
add('modifications|bullets', '弹链携弹�?, '改装后弹链或携弹数量的设定�?, '数量变化会改变持续射击能力，具体表现还取决于射速与弹药类型�?, 'firepower', 'high');
add('modifications|head', '炮塔基座骨骼', '改装件注入的炮塔基座骨骼引用�?, '属模型挂接引用，变化通常意味着炮塔结构或骨骼重命名�?, 'reference', 'medium');
add('modifications|emitter', '炮口特效挂点', '改装件注入的炮口特效发射点�?, '属表现层引用，变化会改变开火特效的外观�?, 'visual', 'medium');
add('modifications|nightVisionDmPart', '夜视损伤部件', '改装件注入的夜视设备损伤部件�?, '属损伤模型挂接变化，会影响夜视设备受损判定�?, 'armor', 'medium');
add('modifications|staticElevation', '固定仰角', '改装后的固定仰角设定�?, '角度变化会改变武器默认指向，影响可瞄准范围；不改变弹道性能�?, 'firepower', 'medium');
add('modifications|shootingDmPart', '射击损伤部件', '改装件注入的射击相关损伤部件引用�?, '属损伤模型引用，变化会影响开火机构的受损判定�?, 'armor', 'medium');
add('modifications|AttackMaxDistance', '最大攻击距�?, '改装后武器或火控允许的最大攻击距离�?, '限值变化会影响可攻击范围与 AI 行为；不代表弹药实际有效射程�?, 'firepower', 'high');
add('modifications|emitterGenFmt', '特效生成格式', '按序号批量生成特效名的格式字符串�?, '属表现层命名规则，变化会影响特效资源的匹配方式�?, 'visual', 'medium');
add('modifications|errTargetting', '瞄准误差', '改装后瞄准解算的误差量�?, '误差变化会影响命中精度，具体表现还取决于火控与距离�?, 'firepower', 'medium');
add('modifications|parkInDeadzone', '停放死区', '字段名含义不明确，可能与炮塔停放或死区判定有关�?, '含义未确认，改动可能影响炮塔行为；建议按原始配置保留�?, 'unknown', 'low');
add('modifications|shellCasingMesh', '弹壳模型', '抛壳时使用的弹壳模型资源名�?, '属表现层资源引用，只影响抛壳外观�?, 'visual', 'high');
add('modifications|aimingFromBoneGun', '骨骼瞄准', '是否从炮管骨骼位置进行瞄准解算�?, '开关变化会改变瞄准起点，影响近距离射击的准心表现�?, 'firepower', 'medium');
add('modifications|changeBulletTypeForSet', '弹种切换', '是否允许该改装切换弹种�?, '开关变化会改变可用弹种与装填逻辑，属配置规则�?, 'structure', 'medium');
add('modifications|elevatorBooster', '升降舵助�?, '改装后升降舵助力（效率）的增量�?, '增量变化会改变俯仰操纵权限，具体手感还取决于速度与气动�?, 'mobility', 'medium');
add('modifications|linkedAnimPart', '关联动画部件', '改装件注入的联动动画部件定义�?, '属动画结构引用，变化会影响联动动画的挂接方式�?, 'visual', 'medium');
add('modifications|shellCasingExtractSound', '抛壳音效', '抛壳动作触发的音效资源名�?, '属表现层资源引用，只影响抛壳音效�?, 'visual', 'high');
add('modifications|cn_type_500_ls_6', '五百千克制导炸弹', '名为 Type 500 LS-6 的中国制导炸弹改装件定义�?, '属改装件条目，增删会改变可挂载的弹药；实际效果取决于挂载与制导方式�?, 'progression', 'medium');
add('modifications|countermeasures_belt_pack', '对抗弹链�?, '对抗措施弹链/干扰弹包的改装件定义�?, '属改装件条目，变化会影响干扰弹配置与数量�?, 'progression', 'medium');
add('modifications|cn_glide_bomb', '滑翔炸弹改装', '中国滑翔炸弹类改装件的定义�?, '属改装件条目，增删会改变可用的对地弹药�?, 'progression', 'medium');
add('modifications|cn_ls_laser', '激光制导炸�?, '激光制导炸弹类改装件的定义�?, '属改装件条目，变化会影响可挂载的激光制导武器�?, 'progression', 'medium');
add('modifications|cn_kab_laser', '激光制导套�?, '激光制导炸弹套件改装件的定义�?, '属改装件条目，增删会改变可用的制导炸弹�?, 'progression', 'medium');
add('modifications|j_7_pl5b', '歼七导弹改装', '�?7 挂载霹雳-5B 空空导弹的改装件定义�?, '属改装件条目，变化会影响该机可用的空空武器�?, 'progression', 'medium');
add('modifications|105mm_china_APDS_FS_ammo_pack', '穿甲弹弹药包', '105 毫米中国尾翼稳定脱壳穿甲弹弹药包的改装件定义�?, '属弹药改装条目，变化会影响可用弹种与弹药数量�?, 'progression', 'medium');
add('modifications|cn_pl11', '霹雳十一导弹', '霹雳-11 空空导弹挂载改装件的定义�?, '属改装件条目，变化会影响该机可用的中距空空武器�?, 'progression', 'medium');
add('modifications|heli_night_vision_system', '夜视系统改装', '直升机夜视系统改装件的定义�?, '属改装件条目，增删会改变夜视设备可用性，属能力配置�?, 'progression', 'medium');
add('modifications|mig_29_r_27r1', '米格二十九导�?, '米格-29 挂载 R-27R1 空空导弹的改装件定义�?, '属改装件条目，变化会影响该机可用的中距空空武器�?, 'progression', 'medium');
add('modifications|tank_support_ucav', '无人机支援改�?, '坦克支援无人机改装件的定义�?, '属改装件条目，增删会改变可呼叫的支援能力�?, 'progression', 'medium');
add('modifications|us_1000lb_mk83', '千磅航空炸弹', '1000 磅级 Mk83 航空炸弹挂载改装件的定义�?, '属改装件条目，变化会影响可挂载的常规炸弹�?, 'progression', 'medium');
add('modifications|us_gbu_12', '制导炸弹改装', 'GBU-12 激光制导炸弹挂载改装件的定义�?, '属改装件条目，变化会影响可用的精确制导弹药�?, 'progression', 'medium');

/* ---------- DamageParts specials / maps ---------- */
add('DamageParts|hp', '部件耐久', '该损伤部件在被摧毁前可承受的伤害值�?, '耐久变化会改变部件被击毁所需伤害，实际效果还取决于命中位置、弹药与相邻部件�?, 'armor', 'high');
add('DamageParts|cumulativeArmorQuality', '累积装甲质量', '复合或累积装甲的等效质量系数�?, '系数变化会影响该处装甲的等效防护，实际效果还取决于倾角、层数与命中弹种�?, 'armor', 'high');
add('DamageParts|createSecondaryShatters', '二次破片开�?, '该部件被击穿时是否产生二次破片�?, '开关变化会影响击穿后的破片扩散，实际效果还取决于弹种与舱内布局�?, 'armor', 'medium');
add('DamageParts|cumulativeEffectiveThicknessMax', '累积厚度上限', '累积装甲可提供的最大有效厚度�?, '上限变化会影响该处对高穿深弹药的防护，实际效果还取决于入射角与弹种�?, 'armor', 'high');
add('DamageParts|protected_controls', '防护操纵�?, '带有额外防护的操纵部件分组�?, '分组增删会改变操纵件受损判定，属损伤模型结构变化�?, 'armor', 'medium');
add('DamageParts|body_side_screens', '车体侧屏', '车体侧面屏蔽或侧裙的损伤部件分组�?, '分组变化会影响侧面命中判定，实际防护还取决于厚度与倾角�?, 'armor', 'medium');
add('DamageParts|grille', '发动机格�?, '发动机舱格栅的损伤部件分组�?, '属损伤模型结构条目，变化会影响顶部命中判定，不代表装甲数值变化�?, 'armor', 'medium');
add('DamageParts|wood', '木质装甲分组', '以木材为材料的装甲分组及其部件集合�?, '分组增删会改变木质部件的损伤判定；实际防护很低，还取决于命中方式�?, 'armor', 'medium');
add('DamageParts|steel_tank_m', '钢制坦克材料', '钢制坦克车体所使用的材料分组�?, '属材料分组配置，变化会影响该材料下部件的损伤计算方式�?, 'armor', 'medium');
add('DamageParts|hull_turret_cha', '车体炮塔装甲�?, '车体与炮塔连接区域的装甲分组�?, '属损伤模型分组，变化会影响该区域的命中划分，不代表防护数值提升�?, 'armor', 'low');
add('DamageParts|turret_composite_armor', '炮塔复合装甲�?, '炮塔复合装甲的分组及其部件集合�?, '分组增删会改变复合装甲的部件构成，实际防护还取决于层数与倾角�?, 'armor', 'medium');
add('DamageEffects|fire', '击杀起火效果', '部件被摧毁时触发起火效果的强度或概率�?, '属表现层损伤特效参数，变化会影响起火观感，不作为性能强弱依据�?, 'visual', 'medium');
add('damagePartsToCollisionPointsMapBlk', '碰撞点映射表', '损伤部件到碰撞点的映射表文件引用�?, '属配置引用变化，只影响部件与碰撞体的对应关系，不代表装甲数值变化�?, 'reference', 'high');
add('damagePartsToHudPartsMapBlk', 'HUD 部件映射�?, '损伤部件�?HUD 显示部件的映射表文件引用�?, '属配置引用变化，只影�?HUD 损伤显示，不影响实际损伤模型�?, 'reference', 'high');
add('explosion_dmBlk', '爆炸损伤模型', '通用爆炸损伤模型文件的引用路径�?, '属文件引用变化，通常只是路径或大小写调整，不代表爆炸威力改变�?, 'reference', 'high');
add('xray_viewer_data|dmPart', '透视装甲部件', 'X 射线装甲查看器中该层所引用的损伤部件名�?, '属查看器显示引用，变化只影响透视界面展示，不改变实际装甲�?, 'visual', 'medium');
add('thisIsFakeDM', '伪损伤模型标�?, '标记该载具使用简化或占位损伤模型�?, '标志切换属于配置归类，可能影响损伤计算方式；具体行为需结合载具确认�?, 'structure', 'low');

/* ---------- misc / visual / reference ---------- */
add('supportPlane|supportPlaneClass', '支援机类�?, '支援飞机（无人机等）所使用的载具类名�?, '类名变化会切换到另一套载具配置，属引用替换，不代表性能强弱�?, 'reference', 'medium');
add('specialSpeechLanguage', '特殊语音语言', '该载具特殊语音所使用的语言标识�?, '属表现层语音配置，只影响播报语言，不影响性能�?, 'visual', 'medium');
add('customClassIco', '自定义图�?, '载具在界面中使用的自定义类别图标资源�?, '属界面资源引用，只影响图标显示�?, 'visual', 'high');
add('antiAirComplexMenu', '防空复杂菜单', '防空载具复杂菜单的界面配置块�?, '属界面结构配置，变化会调整菜单项，不影响载具性能�?, 'visual', 'medium');
add('countermeasure', '对抗措施配置', '干扰弹、箔条等对抗措施的配置块�?, '配置变化会影响对抗手段的种类与数量；实际效果取决于对方制导方式�?, 'sensor', 'medium');
add('viewDistKInSight', '瞄准镜视距系�?, '瞄准镜内视野距离的缩放系数�?, '系数变化会影响瞄准镜的观察范围，属观瞄显示配置�?, 'sensor', 'medium');
add('gunnerOpticFps|TV1', '炮手光学视角一', '炮手光学第一视角（TV1）的镜头配置块�?, '属视角配置，变化会影响观瞄画面，不代表探测能力变化�?, 'visual', 'medium');
add('gunnerOpticFps|TV3', '炮手光学视角�?, '炮手光学第三视角（TV3）的镜头配置块�?, '属视角配置，变化会影响观瞄画面，不代表探测能力变化�?, 'visual', 'medium');
add('helmetDesignatorZone1', '头盔指示�?, '头盔瞄准具可指示区域的定义�?, '区域变化会影响头瞄的指示范围，属观瞄配置�?, 'sensor', 'medium');
add('ils31', '仪表着陆系�?, '是否配备 31 号仪表着陆系统（ILS）�?, '开关变化会改变进近引导的可用性，属航电配置�?, 'sensor', 'medium');
add('ilsJf17', '枭龙着陆系�?, 'JF-17 仪表着陆系统的启用标志�?, '开关变化会改变进近引导的可用性，属航电配置�?, 'sensor', 'medium');
add('hmdF16c', '头显系统', 'F-16C 头盔显示系统的启用标志�?, '开关变化会改变头显可用性，属航电与显示配置�?, 'sensor', 'medium');
add('mfdCamTads', '光电吊舱画面', '多功能显示器上的 TADS 光电吊舱画面配置�?, '属显示配置，变化会影响吊舱画面呈现，不代表探测距离变化�?, 'sensor', 'medium');
add('wingVapors|[]', '翼尖涡流蒸汽', '机翼涡流蒸汽（翼尖拉烟）效果的一个配置条目�?, '属表现层特效参数，变化只影响拉烟的观感与触发条件�?, 'visual', 'high');
add('AfterBurner0|radiusMult', '加力火焰半径', '加力尾焰体积效果的半径倍率�?, '属表现层特效参数，只影响尾焰大小，不改变推力�?, 'visual', 'high');
add('AfterBurner0|tailHeightFadeMax', '尾焰高度衰减', '加力尾焰沿高度方向的最大衰减距离�?, '属特效表现参数，只影响尾焰形态�?, 'visual', 'high');
add('AfterBurner0|headHeightFadeMin', '焰头高度淡出', '加力尾焰焰头在高度方向开始淡出的位置�?, '属特效表现参数，只影响尾焰观感�?, 'visual', 'high');
add('AfterBurner0|uvNoiseMaskScale', '尾焰噪声缩放', '加力尾焰噪声遮罩的缩放�?, '属特效表现参数，只影响尾焰纹理细节�?, 'visual', 'high');
add('AfterBurner0|colorOverDepthMult', '尾焰深度颜色', '尾焰颜色随深度变化的倍率�?, '属特效表现参数，只影响尾焰颜色呈现�?, 'visual', 'high');
add('AfterBurner0|minRingOffset', '尾焰环偏�?, '尾焰环状结构的最小偏移量�?, '属特效表现参数，只影响尾焰形态�?, 'visual', 'high');
add('cutting|emtr_break_tail_to', '尾翼断裂特效', '尾翼断裂时触发的特效发射点�?, '属表现层引用，变化只影响断裂特效的外观�?, 'visual', 'medium');
add('cutting|emtr_break_wing0_r_to', '右翼断裂特效', '右翼断裂时触发的特效发射点�?, '属表现层引用，变化只影响断裂特效的外观�?, 'visual', 'medium');
add('cutting|_emtr_break_wing0_r_to', '右翼断裂特效备用', '右翼断裂特效的备用发射点引用�?, '属表现层引用，变化只影响断裂特效的匹配�?, 'visual', 'low');

/* ---------- VehiclePhys ---------- */
add('VehiclePhys|Empty', '空载重量', '载具在无油无弹状态下的空重�?, '空重变化会直接改变推重比与加速、爬升表现；实际手感还取决于挂载与油量�?, 'mobility', 'high');
add('VehiclePhys|AdvancedMass', '高级质量模型', '是否启用逐部件的进阶质量分布计算�?, '开关变化会改变质量分布的计算方式，影响重心与惯量，属物理模型配置�?, 'mobility', 'medium');
add('VehiclePhys|wheel_l_drive', '左驱动轮', '左侧驱动轮的位置或驱动参数�?, '参数变化会影响履�?车轮驱动与转向，具体表现取决于悬挂布局�?, 'mobility', 'medium');
add('VehiclePhys|manufacturer', '制造商', '载具制造商标识�?, '属资料与分类字段，只影响展示，不影响物理性能�?, 'reference', 'high');
add('VehiclePhys|trackConnector', '履带连接�?, '是否启用履带连接件的物理表现�?, '开关变化会影响履带形态与接地表现，属物理结构配置�?, 'mobility', 'medium');
add('VehiclePhys|wheel_l_04', '左四号轮损伤权重', '左侧第四号负重轮在损伤计算中的权重�?, '权重变化会影响该轮受击后的影响程度，属损伤分布调校�?, 'mobility', 'medium');

/* ================= rule engine ================= */

const PART_TOKENS = new Map(Object.entries({
  wing: '机翼', wing1: '内侧机翼', wing2: '外侧机翼', wingcontrol: '机翼操纵�?,
  aileron: '副翼', aileron1: '内侧副翼', flap: '襟翼', flap3: '第三襟翼', flaperon: '襟副�?,
  elevator: '升降�?, elevator1: '内侧升降�?, elevon: '升降副翼', rudder: '方向�?,
  fin: '垂尾', stab: '水平安定�?, spar: '翼梁', cover: '蒙皮', tail: '尾翼',
  engine: '发动�?, engine_shaft: '发动机轴', propeller_shaft: '螺旋桨轴', shaft: '�?,
  oil: '滑油系统', water: '冷却系统', tank: '油箱', fuel: '燃油系统',
  gun: '机炮', gun_barrel: '炮管', gun_mask: '炮盾', mgun: '机枪', cannon: '机炮',
  ammo_body: '车体弹药�?, ammo_turret: '炮塔弹药�?, airbrake: '减速板',
  radar: '雷达', optic: '光学瞄具', optic_turret: '炮塔瞄具', electronic: '电子设备', electronic_block: '电子设备',
  turret: '炮塔', hull: '车体', body: '车体', gunner: '射手', pilot: '飞行�?, armor: '装甲�?,
  protected_controls: '防护操纵�?, body_side_screens: '车体侧屏', grille: '格栅',
  turret_commander: '车长�?, fuse: '引信', weapon: '武器', composite_armor: '复合装甲',
  ex_armor: '附加装甲', ex_decor: '外部装饰', ex_era: '反应装甲', ex_skirt: '侧裙'
}));
const DIR_TOKENS = new Map([['l', '�?], ['r', '�?], ['front', '前部'], ['back', '后部'], ['top', '顶部'], ['side', '侧面'], ['bottom', '底部'], ['in', '内侧'], ['out', '外侧']]);

function partName(key) {
  const base = key.replace(/\[\]$/, '').replace(/_dm$/, '');
  const tokens = base.split('_').filter(Boolean);
  const merged = [];
  for (let i = 0; i < tokens.length; i++) {
    const a = tokens[i], b = i + 1 < tokens.length ? tokens[i + 1] : null;
    if (b) {
      const two = a + '_' + b, twoBase = a + '_' + b.replace(/\d+$/, '');
      if (PART_TOKENS.has(two)) { merged.push(two); i++; continue; }
      if (PART_TOKENS.has(twoBase)) { merged.push(twoBase); i++; continue; }
    }
    merged.push(a);
  }
  const words = [];
  const dirs = [];
  for (const t of merged) {
    if (/^\d+$/.test(t)) continue;
    if (PART_TOKENS.has(t)) { words.push(PART_TOKENS.get(t)); continue; }
    const m = t.match(/^([a-z]+)(\d+)$/);
    if (m) {
      if (PART_TOKENS.has(m[1])) { words.push(PART_TOKENS.get(m[1])); continue; }
      if (DIR_TOKENS.has(m[1])) { dirs.push(DIR_TOKENS.get(m[1])); continue; }
      continue;
    }
    if (DIR_TOKENS.has(t)) { dirs.push(DIR_TOKENS.get(t)); continue; }
  }
  if (words.length === 0) return null;
  const uniq = [...new Set(words)];
  return dirs.join('') + uniq.join('');
}

const PART_EFFECTS = {
  armor: [
    (n) => `改动会影�?{n}在损伤模型中的划分与命中判定；实际防护仍取决于厚度、倾角与弹种。`,
    (n) => `属于${n}的损伤模型条目变化，通常只调整部件划分或挂接，不等于装甲数值提升。`,
    (n) => `${n}的部件归属变化会改变被命中时的判定路径，具体效果还取决于碰撞体与入射角。`
  ],
  mobility: [
    (n) => `重量分配变化会影�?{n}所在部位的质量与惯量，进而影响机动与配平。`,
    (n) => `${n}的质量条目变化会牵动整机重心，实际手感还取决于油量与挂载。`,
    (n) => `�?{n}的质量配置调整，通常只在小范围内改变配平与响应。`
  ],
  power: [
    (n) => `${n}的部件条目变化会影响该系统的受损判定，不直接等于推力或油量变化。`,
    (n) => `�?{n}的损伤模型调整，会改变被命中后的功能损失方式。`,
    (n) => `${n}的挂接或参数变化会影响损伤传递，具体表现取决于命中位置。`
  ]
};
function pick(list, id) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return list[h % list.length];
}

const RULES = [];

/* engine thrust/torque coefficient tables */
RULES.push((id, root, key) => {
  const m = key.match(/^(ThrAftMaxCoeff|ThrustMaxCoeff|TorqueMaxCoeff|TrqAftMaxCoeff)_(\d+)_(\d+)$/);
  if (!m) return null;
  const a = Number(m[2]) + 1, b = Number(m[3]) + 1;
  const defs = {
    ThrAftMaxCoeff: ['加力推力系数', '加力推力表中�?A 速度档、第 B 高度档对应的推力系数�?, '改动会改变该速度与高度区间的加力推力，影响加速与爬升；实际还取决于机体、油门与高度�?, 'mobility'],
    ThrustMaxCoeff: ['最大推力系�?, '最大推力表中第 A 速度档、第 B 高度档对应的推力系数�?, '改动会改变该速度与高度区间的推力，影响加速与爬升；实际还取决于机体与飞行状态�?, 'mobility'],
    TorqueMaxCoeff: ['最大扭矩系�?, '最大扭矩表中第 A 速度档、第 B 高度档对应的扭矩系数�?, '改动会改变该区间的扭矩输出，影响螺旋桨推力与加速；实际还取决于转速匹配�?, 'mobility'],
    TrqAftMaxCoeff: ['加力扭矩系数', '加力扭矩表中�?A 速度档、第 B 高度档对应的扭矩系数�?, '改动会改变加力状态下的扭矩输出，影响加速与爬升；实际还取决于整机与油门�?, 'mobility']
  };
  const [label, plain, effect, kind] = defs[m[1]];
  return {
    label: `${label}${a}-${b}`,
    plain: plain.replace('A', String(a)).replace('B', String(b)),
    effect,
    impactKind: kind,
    confidence: 'high'
  };
});

/* thrust table velocity / altitude nodes */
RULES.push((id, root, key) => {
  const m = key.match(/^(Velocity|Altitude)_(\d+)$/);
  if (!m) return null;
  const n = Number(m[2]) + 1;
  if (m[1] === 'Velocity') {
    return {
      label: `推力速度�?{n}`,
      plain: `最大推力表中第 ${n} 个速度档对应的速度值。`,
      effect: '调整分档速度会移动推力插值节点，影响对应速度段的推力；不单独决定极速�?,
      impactKind: 'mobility',
      confidence: 'medium'
    };
  }
  return {
    label: `推力高度�?{n}`,
    plain: `最大推力表中第 ${n} 个高度档对应的高度值。`,
    effect: '调整分档高度会移动推力插值节点，影响该高度附近的推力保持�?,
    impactKind: 'mobility',
    confidence: 'medium'
  };
});

/* indexed polar / geometry parameters */
const INDEXED = {
  MachCrit: ['临界马赫�?, '极曲线第 N 段的临界马赫数�?, '移动该段临界点会影响跨声速阻力与升力；实际还取决于整机气动�?, 'aerodynamics'],
  MachMax: ['马赫上限', '极曲线第 N 段的马赫数上界�?, '改动会改变该段可用马赫范围，影响高速升阻特性�?, 'aerodynamics'],
  MultMachMax: ['马赫上限倍率', '�?N 段马赫上限的缩放倍率�?, '倍率变化会改变该段马赫包线的宽窄，属极曲线调校�?, 'aerodynamics'],
  MultLineCoeff: ['升力线倍率', '�?N 段升力线斜率的修正倍率�?, '倍率变化会改变该段升力随迎角的增长，影响盘旋与拉升�?, 'aerodynamics'],
  MultLimit: ['极曲线限制倍率', '�?N 段极曲线限制值的缩放倍率�?, '倍率变化会改变该段极曲线的可用范围，属气动调校�?, 'aerodynamics'],
  AirFlow: ['气流速度�?, '螺旋桨第 N 个气流速度档的取值�?, '档位变化会移动螺旋桨效率曲线的节点，影响不同速度下的拉力�?, 'mobility'],
  BladeWidth: ['桨叶宽度', '�?N 段桨叶的宽度�?, '宽度变化会影响桨叶效率与阻力，实际取决于整副螺旋桨�?, 'mobility'],
  BladePitch: ['桨叶安装�?, '�?N 段桨叶的安装角�?, '角度变化会改变桨叶工作迎角，影响拉力与效率�?, 'mobility'],
  PropWidth: ['桨叶宽度', '�?N 段桨叶的宽度�?, '宽度变化会影响桨叶效率与阻力，实际取决于整副螺旋桨�?, 'mobility'],
  SensitivityMultiplier: ['敏感度倍率', '�?N 段操纵敏感度的缩放倍率�?, '倍率变化会改变该速度段的舵面响应，影响操控手感�?, 'aerodynamics'],
  AoaShiftAdd: ['迎角偏移', '�?N 段附加的迎角偏移量�?, '偏移变化会平移该段升力曲线，影响配平与失速边界�?, 'aerodynamics'],
  ClToCmByMach: ['俯仰力矩�?, '�?N 段升力到俯仰力矩的换算数据�?, '表值变化会改变升力带来的俯仰趋势，影响配平与稳定性�?, 'aerodynamics']
};
RULES.push((id, root, key) => {
  const m = key.match(/^(MachCrit|MachMax|MultMachMax|MultLineCoeff|MultLimit|AirFlow|BladeWidth|BladePitch|PropWidth|SensitivityMultiplier|AoaShiftAdd|ClToCmByMach)(\d+)(\[\])?$/);
  if (!m) return null;
  const [label, plain, effect, kind] = INDEXED[m[1]];
  const n = Number(m[2]) + 1;
  return {
    label: `${label}${n}`,
    plain: plain.replace('N', String(n)),
    effect,
    impactKind: kind,
    confidence: 'medium'
  };
});

/* elevator/aileron angle multiplier tables such as AnglesMultiplierPitch2D04 */
RULES.push((id, root, key) => {
  const m = key.match(/^AnglesMultiplier(Pitch|Yaw|Roll)(\d+D\d+|\d+)?(\[\])?$/);
  if (!m) return null;
  const axis = { Pitch: '俯仰', Yaw: '偏航', Roll: '滚转' }[m[1]];
  const suffix = m[2] ? m[2].replace('D', 'D') : '';
  return {
    label: `${axis}角度倍率${suffix}`,
    plain: `${axis}舵面�?${suffix || '一'} 组角度指令的倍率表。`,
    effect: `倍率变化会改变同样杆量下�?{axis}权限，影响操控灵敏度；实际还取决于速度与气动。`,
    impactKind: 'aerodynamics',
    confidence: 'medium'
  };
});

/* damage-model part entries (DamageParts / Mass / SelfSealingTanks / attachables) */
RULES.push((id, root, key) => {
  if (!root || !key.endsWith('_dm')) return null;
  if (CURATED.has(id)) return null;
  const name = partName(key);
  if (!name) return null;
  const isAttachable = root === 'attachables';
  if (isAttachable) {
    const visualDecor = key.startsWith('ex_decor');
    return {
      label: `${name}挂点`,
      plain: `外部挂接配置中的${name}条目，用于启用对应的附加部件。`,
      effect: visualDecor
        ? '属表现层挂接开关，变化只影响外观装饰的显示�?
        : `开关或挂接变化会影�?{name}是否生效；实际防护还取决于厚度、覆盖与命中角度。`,
      impactKind: visualDecor ? 'visual' : 'armor',
      confidence: 'medium'
    };
  }
  if (root === 'Mass') {
    const effect = pick(PART_EFFECTS.mobility, id)(name);
    return { label: `${name}质量`, plain: `${name}在质量分布中的重量条目。`, effect, impactKind: 'mobility', confidence: 'high' };
  }
  if (root === 'SelfSealingTanks') {
    return {
      label: `${name}自封`,
      plain: `标记${name}是否具备自封能力，可抑制中弹后的漏油。`,
      effect: '开关会改变该油箱中弹后的漏油与起火倾向；实际效果还取决于油箱布局与损伤模型�?,
      impactKind: 'armor',
      confidence: 'high'
    };
  }
  if (root === 'ammoStowages') {
    return {
      label: `${name}部件`,
      plain: `弹药存放处的${name}损伤部件参数。`,
      effect: '属弹药架损伤配置，变化会影响该处弹药被命中后的处理方式�?,
      impactKind: 'firepower',
      confidence: 'medium'
    };
  }
  const power = /engine|oil|water|fuel|tank|propeller_shaft/.test(key);
  const cat = power ? 'power' : 'armor';
  const effect = pick(PART_EFFECTS[cat], id)(name);
  return {
    label: `${name}损伤部件`,
    plain: `损伤模型中的${name}部件条目，记录该部件的挂接与几何参数。`,
    effect,
    impactKind: 'armor',
    confidence: 'high'
  };
});

/* material / composite armour groups */
RULES.push((id, root, key) => {
  if (root !== 'DamageParts') return null;
  let m = key.match(/^(c_)?dural(\d+)$/);
  if (m) {
    return {
      label: '硬铝装甲分组',
      plain: `以硬铝为主的材料分组（dural 系列），包含该材料下各装甲部件。`,
      effect: '分组增删会改变该材料装甲的部件集合；实际防护取决于具体厚度与结构，不能仅凭分组判断�?,
      impactKind: 'armor',
      confidence: 'medium'
    };
  }
  m = key.match(/^armor(\d+)$/);
  if (m) {
    return {
      label: '装甲材料分组',
      plain: '按材料或厚度档划分的装甲分组，包含该组下的各部件条目�?,
      effect: '分组变化会改变装甲部件的归属与计算方式；实际防护仍取决于厚度、倾角与弹种�?,
      impactKind: 'armor',
      confidence: 'medium'
    };
  }
  return null;
});

function buildEntry(field) {
  const { id, root, key } = field;
  if (CURATED.has(id)) return { id, ...CURATED.get(id) };
  for (const rule of RULES) {
    const r = rule(id, root, key);
    if (r) return { id, ...r };
  }
  return { id, missing: true };
}

const out = fields.map(buildEntry);
const missing = out.filter((e) => e.missing).map((e) => e.id);
if (process.argv.includes('--report')) {
  console.log('missing:', missing.length);
  for (const m of missing) console.log(m);
  process.exit(0);
}
if (missing.length) {
  console.error('MISSING ' + missing.length + ' entries:');
  for (const m of missing) console.error(m);
  process.exit(1);
}

/* label collision disambiguation (keeps Chinese label readable) */
const seen = new Map();
for (const e of out) {
  const n = (seen.get(e.label) || 0) + 1;
  seen.set(e.label, n);
  if (n > 1) e.label = `${e.label}${n}`;
}

const doc = { chunk: 2, entries: out.map(({ id, label, plain, effect, impactKind, confidence }) => ({ id, label, plain, effect, impactKind, confidence })) };
fs.mkdirSync('data/history/field-glossary/output', { recursive: true });
fs.writeFileSync(OUTPUT, JSON.stringify(doc, null, 2) + '\n');
console.log('wrote', doc.entries.length, 'entries');

/* ---------------- validation ---------------- */
const raw = fs.readFileSync(OUTPUT, 'utf8');
const parsed = JSON.parse(raw);
const errs = [];
if (parsed.chunk !== 2) errs.push('chunk != 2');
if (!Array.isArray(parsed.entries)) errs.push('entries not array');
if (parsed.entries.length !== fields.length) errs.push(`length ${parsed.entries.length} != ${fields.length}`);
const ids = parsed.entries.map((e) => e.id);
const inputIds = fields.map((f) => f.id);
if (new Set(ids).size !== ids.length) errs.push('duplicate ids');
if (ids.length !== inputIds.length) errs.push('id count mismatch');
for (let i = 0; i < inputIds.length; i++) if (ids[i] !== inputIds[i]) { errs.push(`order mismatch at ${i}: ${ids[i]} != ${inputIds[i]}`); break; }
const idSet = new Set(inputIds);
for (const id of ids) if (!idSet.has(id)) errs.push('unknown id ' + id);
const cjk = (s) => (s.match(/[\u4e00-\u9fff]/g) || []).length;
for (const e of parsed.entries) {
  for (const f of ['id', 'label', 'plain', 'effect', 'impactKind', 'confidence']) {
    if (typeof e[f] !== 'string' || e[f].trim() === '') errs.push(`empty ${f} for ${e.id}`);
  }
  if (!KINDS.has(e.impactKind)) errs.push(`bad impactKind ${e.impactKind} for ${e.id}`);
  if (!CONFS.has(e.confidence)) errs.push(`bad confidence ${e.confidence} for ${e.id}`);
  const c = cjk(e.label || '');
  if (c < 4 || c > 12) errs.push(`label CJK ${c} for ${e.id}: ${e.label}`);
  if (cjk(e.plain || '') < 4) errs.push(`plain too short for ${e.id}`);
  if (cjk(e.effect || '') < 4) errs.push(`effect too short for ${e.id}`);
  if (/—|=>|对象（|数组�?.test(e.plain + e.effect)) errs.push(`raw value marker in ${e.id}`);
}
const counts = {};
for (const e of parsed.entries) counts[e.impactKind] = (counts[e.impactKind] || 0) + 1;
console.log('validation:', errs.length ? 'FAIL' : 'PASS');
if (errs.length) for (const e of errs.slice(0, 40)) console.log(' -', e);
console.log('impactKind counts:', JSON.stringify(counts));
console.log('total entries:', parsed.entries.length);

