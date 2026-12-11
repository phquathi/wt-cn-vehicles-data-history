const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const IN = path.join(ROOT, 'input', 'chunk-06.json');
const OUT = path.join(ROOT, 'output', 'chunk-06.json');

const input = JSON.parse(fs.readFileSync(IN, 'utf8'));
const fields = input.fields;

// ---------------------------------------------------------------------------
// Hand-authored entries: id -> [label, plain, effect, impactKind, confidence]
// ---------------------------------------------------------------------------
const manual = {
  'sensors|node': ['传感器节点', '传感器（光学、雷达等）在节点引用中使用的名称。', '属于引用与结构配置变化，通常不作为性能强弱依据。', 'reference', 'high'],
  'cockpit|zoomOutFov': ['座舱远视视场', '座舱视角拉远时的视场角大小。', '数值变化会改变座舱观察的视野范围与缩放感受，不影响载具性能。', 'visual', 'high'],
  'commanderView|zoomInFov': ['车长镜视场', '车长观瞄视角放大后的视场角。', '会改变车长镜的视野与放大感受，实际观察效果还取决于瞄具倍率设置。', 'sensor', 'high'],
  'nightVision|index': ['夜视通道索引', '热成像或夜视瞄具在传感器列表中的通道序号。', '属于索引引用变化，用于选择对应夜视图像通道，不直接代表探测性能。', 'sensor', 'medium'],
  'cockpit|lightRadius1': ['座舱灯光半径', '座舱内某盏仪表灯或泛光灯的照明半径。', '属于表现层参数，变化只影响座舱灯光观感，不影响飞行性能。', 'visual', 'high'],
  'cockpit|rpm1': ['座舱转速表', '座舱转速表对应的仪表设备条目，含量程与接线定义。', '属于座舱仪表结构变化，可能影响仪表显示，不改变发动机实际输出。', 'structure', 'medium'],
  'sensors|turretIndex': ['传感器炮塔索引', '传感器所跟随或挂载的炮塔编号。', '属于挂载关系变化，决定传感器与哪个炮塔联动，不直接表示探测性能。', 'reference', 'medium'],
  'cockpit|canCopy': ['屏显页面可复制', '多功能显示器页面是否允许被复制到其他屏幕。', '属于界面交互配置，变化只影响屏显页面的操作方式。', 'structure', 'high'],
  'cockpit|fuel_pressure': ['燃油压力表', '座舱燃油压力表的设备条目。', '属于仪表结构变化，影响仪表显示内容而非供油本身。', 'structure', 'medium'],
  'cockpit|mach2': ['座舱马赫表', '座舱马赫数指示表的设备条目。', '属于仪表结构变化，只影响座舱读数显示。', 'structure', 'medium'],
  'cockpit|prop_pitch_hour': ['桨距小时表', '座舱螺旋桨桨距累计小时表的设备条目。', '属于仪表结构变化，用于仪表读数展示，不影响螺旋桨工作。', 'structure', 'medium'],
  'cockpit|rpm1_min': ['转速表起始刻度', '转速表的最小量程或起始刻度配置。', '属于仪表刻度配置，变化只影响显示刻度范围。', 'structure', 'medium'],
  'cockpit|textToShowInCockpit': ['座舱提示文本', '座舱内显示的提示文本资源引用。', '属于文本与引用变化，只影响座舱提示内容。', 'reference', 'high'],
  'commanderView|aimModeAvailable': ['车长瞄准模式', '车长视角是否允许使用瞄准模式。', '属于可用功能开关，变化会影响车长观瞄的操作方式，不直接改变火力数据。', 'sensor', 'medium'],
  'gunConvergence|updateFromRangefinder': ['测距交汇更新', '是否用测距结果自动更新机炮交汇距离。', '属于辅助功能开关，影响交汇距离的自动装订，实际弹道还取决于武器参数。', 'firepower', 'medium'],
  'radarAnimVar|radarAnimVar': ['雷达动画变量', '雷达天线旋转或扫描动画使用的变量名。', '属于动画引用变化，只影响雷达动画表现。', 'visual', 'high'],
  'sensors|sensor': ['传感器条目集合', '传感器集合及其条目的整体结构定义。', '属于结构容器变化，通常表示传感器条目被整体替换或重排。', 'structure', 'high'],

  'Autopilot|Kp': ['自动驾驶比例增益', '增稳或自动驾驶回路中比例项的增益系数。', '数值变化会改变舵面修正力度与回中快慢，具体手感还取决于同回路的积分与微分项。', 'mobility', 'high'],
  'Passport|maxSpeedNom[][]': ['标称最大速度', '资料卡中按高度与模式给出的标称最大速度表。', '属于资料卡展示数据，改动会影响卡片读数，实际极速仍由气动与动力决定。', 'structure', 'high'],
  'Aerodynamics|ClAfterCritLow': ['临界后低段升力', '超过临界迎角后低迎角一侧的升力系数取值。', '变化会影响失速后升力的保持程度，实际表现还取决于临界迎角与整条极曲线。', 'aerodynamics', 'high'],
  'Passport|maxRollRateRight[][]': ['标称右滚转率', '资料卡中按条件给出的右滚转率标称值。', '属于展示数据，改动只改变卡片读数，实际滚转快慢由副翼与气动决定。', 'structure', 'high'],
  'Engine0|WaterTemperature': ['水温设定', '该发动机水温负载节点下的温度取值。', '属于热管理配置，变化会影响过热判定与功率保持，具体表现取决于散热设置。', 'mobility', 'medium'],
  'EngineType0|RecoverTime': ['温度恢复时间', '发动机温度负载由过热状态恢复所需的时间。', '数值变化会改变过热后恢复的节奏，实际影响取决于散热与负载曲线。', 'mobility', 'high'],
  'Aerodynamics|AnglesMultiplierYaw[]': ['偏航角倍率', '方向舵偏航角度的倍率表。', '变化会调整方向舵响应幅度，具体手感还取决于同组倍率与气动阻尼。', 'aerodynamics', 'medium'],
  'Aerodynamics|AnglesPitch[]': ['俯仰角倍率', '升降舵俯仰角度的倍率表。', '改动会改变俯仰操纵量，实际表现取决于整组倍率与重心位置。', 'aerodynamics', 'medium'],
  'EngineType0|fromRPM': ['增压切入转速', '该增压级开始介入时的发动机转速阈值。', '变化会移动增压级切换点，影响不同转速下的进气与功率，具体表现取决于增压级配置。', 'mobility', 'medium'],
  'Aerodynamics|Main': ['主翼参考面积', '机翼主翼段的参考面积。', '面积变化会影响升力与阻力水平，具体手感还取决于翼型、展弦比与重量。', 'aerodynamics', 'high'],
  'Aerodynamics|ClToCmByMach': ['升力力矩映射', '升力系数到俯仰力矩系数随马赫变化的映射表。', '影响俯仰力矩随速度的配平趋势，具体表现取决于整条映射与重心位置。', 'aerodynamics', 'medium'],
  'Autopilot|RateMax[]': ['滚转角速度上限', '自动驾驶滚转通道的最大角速度限制表。', '会限制增稳状态下的滚转速率，具体表现取决于同组增稳参数。', 'mobility', 'medium'],
  'Passport|optClimbSpeedNom[]': ['标称最佳爬升速度', '资料卡给出的最佳爬升速度标称值表。', '属于展示数据，改动只影响卡片读数，实际爬升仍由动力与气动决定。', 'structure', 'high'],
  'Engine0|Throttle': ['散热油门位', '散热模式对应的油门或功率档位设定。', '属于热管理配置，变化会影响该模式下的散热与功率平衡。', 'mobility', 'medium'],
  'Autopilot|ThrottleToYawRateMult[]': ['油门偏航耦合', '油门变化到偏航角速度的耦合倍率表。', '改动会调整动力变化引起的偏航补偿量，具体表现取决于增稳回路。', 'mobility', 'medium'],
  'Instructor|constPitchDerrCoeffMultByClLinearRatio[]': ['俯仰误差增益', '按升力线性比缩放的俯仰误差系数表，用于鼠标瞄准增稳。', '会改变鼠标瞄准时俯仰修正的力度，实际手感取决于同组增稳系数。', 'mobility', 'medium'],
  'Engine0|maxTime': ['档位最长时间', '该发动机档位允许持续工作的最长时间。', '属于限制配置，变化会影响超限工作的容忍时长，具体表现取决于温度模型。', 'mobility', 'medium'],
  'EngineType0|toSuperchargerRPM': ['增压级上限转速', '该增压级切换结束时的发动机转速上限。', '会影响增压级覆盖的转速区间，具体功率变化取决于增压级与进气设置。', 'mobility', 'medium'],
  'EngineType0|ShaftRPMMin': ['轴系最低转速', '发动机轴系允许的最低稳定转速。', '变化会影响怠速与低转速稳定性，具体表现取决于调速器与负载。', 'mobility', 'high'],
  'Aerodynamics|Stab': ['安定面配置', '水平安定面或襟翼对应安定面的气动配置节点。', '属于气动结构变化，会影响俯仰稳定性，具体表现取决于面积与安装角。', 'aerodynamics', 'medium'],
  'Engine0|WorkTime': ['档位工作时间', '该温度负载档位允许的连续工作时间。', '属于热管理限制，变化会影响过热累积节奏，具体表现取决于散热条件。', 'mobility', 'medium'],
  'Autopilot|RateMax4[]': ['滚转速率档4', '自动驾驶滚转通道第 4 档的最大角速度限制。', '会限制该档位下的滚转速率，具体表现取决于增稳设置与气动。', 'mobility', 'medium'],
  'EngineType0|RPMMaxAllowed': ['最大允许转速', '发动机允许的最高转速限制。', '变化会影响可用功率上限与超转保护，具体表现取决于螺旋桨与调速器。', 'mobility', 'high'],
  'Gear|SteerType': ['起落架转向类型', '起落架转向机构的类型，例如前轮转向或自转向。', '属于结构配置，变化会改变地面转向方式，不直接代表机动性能。', 'mobility', 'medium'],
  'Mass|FuelAccumulatorFlowRate0': ['燃油蓄压流量', '燃油蓄压器或集油装置的供油流量参数。', '会影响供油稳定性与加速响应，具体表现取决于油路与发动机需求。', 'mobility', 'medium'],
  'Autopilot|RateMax1[]': ['滚转速率档1', '自动驾驶滚转通道第 1 档的最大角速度限制。', '会限制该档位下的滚转速率，具体表现取决于增稳设置与气动。', 'mobility', 'medium'],
  'PropellerType0|PitchDamping[]': ['桨距阻尼', '螺旋桨变距机构的桨距阻尼表。', '会改变桨距调节的响应速度与超调，具体表现取决于调速器。', 'mobility', 'medium'],
  'Autopilot|RateMax2[]': ['滚转速率档2', '自动驾驶滚转通道第 2 档的最大角速度限制。', '会限制该档位下的滚转速率，具体表现取决于增稳设置与气动。', 'mobility', 'medium'],
  'EngineType0|DegradationTime_10_5[]': ['功率衰减时间', '在指定温度与负载条件下功率衰减所需的时间表。', '属于热管理参数，变化会改变持续大功率下的掉功率节奏。', 'mobility', 'medium'],
  'Gear|RightBrake': ['右轮刹车', '右侧起落架是否具备刹车功能。', '属于结构开关，变化会影响地面制动配置，不直接代表制动距离。', 'mobility', 'medium'],
  'Mass|FlapsDestructionIndSpeedP1[]': ['襟翼破坏速度P1', '襟翼可用速度破坏阈值的第 1 组参数。', '会影响放下襟翼时的速度限制判定，具体表现取决于整组阈值。', 'mobility', 'medium'],
  'Aerodynamics|SweepAxisByMachAuto[]': ['自动后掠轴', '按马赫数自动调整后掠轴的参数表。', '会影响可变后掠翼随速度的自动偏转，具体表现取决于后掠控制逻辑。', 'aerodynamics', 'medium'],
  'Engine0|ElevatorToThrust[]': ['升降舵推力耦合', '升降舵偏转对推力方向或大小的耦合表。', '会改变俯仰操作与推力的联动，具体表现取决于喷口与飞控设置。', 'mobility', 'medium'],
  'Focus|VertStab[]': ['垂尾焦点', '垂尾气动焦点位置的参数组。', '会影响航向稳定性与配平，具体表现取决于全机焦点分布。', 'aerodynamics', 'medium'],
  'Aerodynamics|Elevator': ['升降舵配置', '升降舵的气动配置条目。', '属于气动结构变化，会影响俯仰操纵效率，具体表现取决于面积与偏角。', 'aerodynamics', 'medium'],
  'Autopilot|AngleLim': ['俯仰角限制', '自动驾驶俯仰通道的俯仰角或迎角限制。', '会限制增稳可用的俯仰范围，具体表现取决于增稳设置。', 'mobility', 'medium'],
  'Engine0|Direction': ['发动机安装方向', '发动机推力轴在机体坐标中的方向。', '属于结构配置，变化会改变推力作用方向，实际影响取决于安装角。', 'mobility', 'medium'],
  'EngineType0|Power0': ['增压器功率档0', '增压器第 0 档的功率或驱动参数。', '会影响增压器在各高度的增压能力，具体表现取决于档位切换。', 'mobility', 'medium'],
  'Mass|FlapsDestructionIndSpeedP[]': ['襟翼破坏速度参数', '襟翼破坏速度阈值的参数组。', '会影响襟翼速度限制判定，具体表现取决于机型与整组阈值。', 'mobility', 'medium'],
  'Mass|tank4_capacity': ['4号油箱容量', '第 4 号油箱的可用容量。', '容量变化会影响航程与重心分布，具体表现取决于油量管理与挂载。', 'mobility', 'medium'],
  'Aerodynamics|AirbrakesShift[]': ['减速板偏移', '减速板引起的气动焦点或极曲线偏移参数表。', '会影响打开减速板时的气动变化，具体表现取决于减速板面积与位置。', 'aerodynamics', 'medium'],
  'Autopilot|AoAAntiHangRateDecline': ['迎角防挂速率', '迎角过大时抑制滞空挂阻的角速度衰减参数。', '会改变大迎角下的自动回中力度，具体表现取决于增稳逻辑。', 'mobility', 'medium'],
  'EngineType0|ConsumptionOmegaMax': ['最大耗油率', '发动机在最大工况下的燃油消耗系数。', '会影响续航与油耗，具体表现取决于油门使用与油箱容量。', 'mobility', 'high'],
  'EngineType0|Mode3': ['温度模式3', '发动机第 3 组温度与功率模式配置。', '属于模式结构项，变化会改变该模式下的温度与功率设定。', 'mobility', 'medium'],
  'PropellerType0|PitchMax': ['桨距上限', '螺旋桨调速器允许的最大桨距角。', '会影响大功率状态下的桨叶迎角与拉力上限，具体表现取决于调速器与飞行状态。', 'mobility', 'high'],
  'Aerodynamics|LeftIn': ['左内翼面积', '左内侧翼段的参考面积。', '分段面积变化会影响升力分布与滚转力矩，具体表现取决于全翼布局。', 'aerodynamics', 'high'],
  'Aerodynamics|TaperRatio': ['机翼收缩比', '机翼根弦与梢弦之比，即收缩比。', '变化会影响诱导阻力与失速特性，具体手感取决于翼型与展弦比。', 'aerodynamics', 'high'],
  'Autopilot|AoaLimitsMult': ['迎角限制倍率', '自动驾驶迎角限制的倍率表。', '会缩放增稳可用的迎角范围，具体表现取决于限制逻辑。', 'mobility', 'medium'],
  'Autopilot|RollLim': ['滚转限制', '自动驾驶滚转通道的角度或速率限制。', '会限制增稳下的滚转幅度，实际表现取决于操纵输入与气动。', 'mobility', 'medium'],
  'ElevatorAngles[]|ElevatorAngles[]': ['升降舵偏角表', '升降舵允许偏角的角度表。', '会改变俯仰操纵的可用偏度，具体表现取决于舵面效率。', 'aerodynamics', 'high'],
  'Engine0|DegradationTime_10_5[]': ['功率衰减时间表', '该发动机在指定温度与负载下的功率衰减时间表。', '属于热管理参数，变化会改变持续大功率时的掉功率节奏。', 'mobility', 'medium'],
  'Engine0|Reverse': ['反推分量', '喷口反向推力在水平轴上的权重分量。', '会影响反推或反向喷流的强度，具体表现取决于喷口与飞控。', 'mobility', 'medium'],
  'Engine0|ThrottleRPMAuto0[]': ['自动油门转速0', '自动油门第 0 段的转速与油门对应表。', '会改变自动油门对转速的调节曲线，具体表现取决于调速器。', 'mobility', 'medium'],
  'Engine0|VtolToThrust[]': ['垂直推力耦合', '垂直起降操控量到推力的耦合表。', '会影响垂直起降状态下的推力分配，具体表现取决于喷口控制。', 'mobility', 'medium'],
  'Engine1|ElevatorToThrustDeflection[]': ['升降舵喷口偏转', '1 号发动机升降舵输入对喷口偏转的耦合表。', '会改变俯仰输入引起的推力矢量偏转，具体表现取决于喷口范围。', 'mobility', 'medium'],
  'Mass|FlapsDestructionIndSpeedP0[]': ['襟翼破坏速度P0', '襟翼破坏速度阈值的第 0 组参数。', '会影响襟翼速度限制判定，具体表现取决于整组阈值。', 'mobility', 'medium'],
  'Mass|tank7_priority': ['7号油箱优先级', '第 7 号油箱在供油顺序中的优先级。', '属于供油管理配置，变化会影响重心变化顺序，不直接代表载油量。', 'mobility', 'medium'],
  'Passport|minTurnTimeWep[]': ['标称最小盘旋时间', '资料卡按条件给出的最小盘旋时间标称值。', '属于展示数据，改动只影响卡片读数，实际盘旋由推重比与气动决定。', 'structure', 'high'],
  'Aerodynamics|Aileron': ['副翼面积', '副翼的参考面积。', '面积变化会影响滚转操纵效率，具体表现取决于翼展与滚转惯量。', 'aerodynamics', 'high'],
  'Aerodynamics|Flaps0': ['襟翼配置0', '第 0 组襟翼的气动配置节点。', '属于气动结构项，会影响放襟翼后的升力与阻力，具体表现取决于偏角与速度。', 'aerodynamics', 'medium'],
  'Aerodynamics|RightMid': ['右中翼面积', '右中段机翼的参考面积。', '会影响升力分布与滚转力矩，具体表现取决于整翼布局。', 'aerodynamics', 'high'],
  'Autopilot|AoaLimiterPushBackRateMult': ['迎角限制回推倍率', '迎角限制器回推速率的倍率表。', '会改变超过限制后回推的力度，具体表现取决于增稳逻辑。', 'mobility', 'medium'],
  'Autopilot|LateralLoadFactorTimeMult': ['横向过载时间倍率', '横向过载随时间变化的倍率系数。', '会影响侧向机动的过载限制，具体表现取决于飞控设置。', 'mobility', 'medium'],
  'Autopilot|Trim': ['配平配置', '自动驾驶配平通道的配置条目。', '属于配平结构项，变化会影响自动配平行为，不直接代表操纵性能。', 'mobility', 'medium'],
  'Engine0|ConsumptionOmegaMax': ['最大耗油率', '该发动机最大工况的燃油消耗系数。', '会影响续航与油耗，具体表现取决于油门使用与油箱容量。', 'mobility', 'high'],
  'Engine0|Mode2': ['温度模式2', '该发动机第 2 组温度与功率模式配置。', '属于模式结构项，变化会改变该模式下的温度与功率设定。', 'mobility', 'medium'],
  'EngineType0|ContorllerKi': ['自动油门积分增益', '自动油门控制器的积分项增益。', '会改变转速调节的收敛速度与超调，具体表现取决于比例与微分项。', 'mobility', 'medium'],
  'EngineType0|FuelConsumptionOnWEP': ['加力耗油率', '加力或最大功率状态下的燃油消耗系数。', '会影响加力可用时长与航程，具体表现取决于油箱容量与油门使用。', 'mobility', 'high'],
  'EngineType0|OilBoilingTemperature': ['滑油沸腾温度', '滑油的沸腾温度阈值。', '属于热管理参数，会影响高温下的润滑与过热判定，具体表现取决于散热。', 'mobility', 'medium'],
  'Gear|HasGear': ['是否装有起落架', '该载具是否配置起落架。', '属于结构开关，变化会影响起降与地面滑行能力，不直接代表机动性能。', 'mobility', 'medium'],
  'Instructor|overloadTimeRange': ['过载时间范围', '增稳系统处理过载的时间范围参数。', '会影响过载限制的响应节奏，具体表现取决于增稳设置。', 'mobility', 'medium'],
  'Mass|cover1_dm': ['盖板1质量', '1 号盖板损伤体对应的质量。', '质量变化会影响重心与惯量，实际表现取决于整机配重。', 'mobility', 'medium'],
  'Mass|oil1_dm': ['油路1质量', '1 号油路损伤体对应的质量。', '质量变化会影响重心与惯量，实际表现取决于整机配重。', 'mobility', 'medium'],
  'Mass|tank8_capacity': ['8号油箱容量', '第 8 号油箱的可用容量。', '容量变化会影响航程与重心分布，具体表现取决于油量管理。', 'mobility', 'medium'],
  'PropellerType0|Mass': ['螺旋桨质量', '螺旋桨的质量与转动惯量参数组。', '会影响转动惯量与加减速响应，具体表现取决于直径与转速。', 'mobility', 'medium'],
  'SweepWingActuatorSpeed|SweepWingActuatorSpeed': ['变后掠翼作动速度', '变后掠翼作动机构的偏转速度。', '会改变后掠角变化的快慢，具体表现取决于飞控与气动。', 'mobility', 'medium'],
  'Autopilot|RollRateMax': ['最大滚转角速度', '自动驾驶滚转通道的最大角速度。', '会限制增稳下的最大滚转速率，具体表现取决于气动与惯量。', 'mobility', 'medium'],
  'CockpitDoorSpeedOpen[]|CockpitDoorSpeedOpen[]': ['座舱盖开启速度', '座舱盖或舱门开启动作的速度参数。', '属于动画与结构参数，变化只影响开合快慢，不影响飞行性能。', 'visual', 'medium'],
  'Engine0|ThrottleRPMAuto2[]': ['自动油门转速2', '自动油门第 2 段的转速与油门对应表。', '会改变自动油门在该段的调节曲线，具体表现取决于调速器。', 'mobility', 'medium'],
  'Engine1|ReverseToThrustDeflection[]': ['反推喷口偏转', '1 号发动机反推状态对喷口偏转的耦合表。', '会影响反推时的喷流方向与减速效果，具体表现取决于喷口机构。', 'mobility', 'medium'],
  'EngineType0|ManifoldPressure': ['进气歧管压力', '该温度模式下的进气歧管压力设定。', '会影响进气密度与功率输出，具体表现取决于增压与高度。', 'mobility', 'medium'],
  'EngineType0|TurboChargerRPMMin': ['涡轮增压最低转速', '涡轮增压器开始起效的最低转速。', '会影响低转速段的增压响应，具体表现取决于增压器配置。', 'mobility', 'medium'],
  'Mass|aileron_l_dm': ['左副翼质量', '左副翼损伤体对应的质量。', '质量变化会影响滚转惯量，实际表现取决于整机配重。', 'mobility', 'medium'],
  'Mass|flap_l_dm': ['左襟翼质量', '左襟翼损伤体对应的质量。', '质量变化会影响重心与惯量，实际表现取决于整机配重。', 'mobility', 'medium'],
  'Mass|gear_r_dm': ['右起落架质量', '右起落架损伤体对应的质量。', '质量变化会影响重心与惯量，实际表现取决于整机配重。', 'mobility', 'medium'],
  'Mass|spar1_l_dm': ['左翼梁1质量', '左侧 1 号翼梁损伤体对应的质量。', '质量变化会影响翼面惯量与结构配重，实际表现取决于整机配重。', 'mobility', 'medium'],
  'Mass|tank8_system': ['8号油箱系统质量', '第 8 号油箱及其系统的质量。', '质量变化会影响重心与总重，实际表现取决于油量与挂载。', 'mobility', 'medium'],
  'Passport|maxClimbRateNom[]': ['标称最大爬升率', '资料卡给出的最大爬升率标称值。', '属于展示数据，改动只影响卡片读数，实际爬升由动力与气动决定。', 'structure', 'high'],
  'Propeller0|NonAxialFlowShakeRange[]': ['非轴向抖动范围', '螺旋桨非轴向气流引起抖振的角度范围表。', '属于气动与表现参数，变化会影响抖振出现的区间，不直接代表性能。', 'visual', 'medium'],
  'Propeller1|RollDamping[]': ['滚转阻尼', '螺旋桨对滚转通道的阻尼表。', '会影响滚转响应的衰减快慢，具体表现取决于气动与惯量。', 'mobility', 'medium'],
  'PropellerType0|ForceToBladeAngle': ['力到桨叶角', '桨叶受力到桨距角变化的转换系数。', '会影响桨距随载荷自动变化的幅度，具体表现取决于调速器。', 'mobility', 'medium'],
  'PropellerType1|DampingMultByFlow[]': ['气流阻尼倍率', '按气流条件缩放的桨距阻尼倍率表。', '会改变不同速度下的桨距调节阻尼，具体表现取决于调速器。', 'mobility', 'medium'],
  'SelfSealingTanks|tank14_dm': ['14号自封油箱', '14 号油箱是否纳入自封保护。', '属于损伤模型开关，会影响该油箱被击中后的泄漏表现，具体效果取决于损伤模型。', 'armor', 'medium'],
  'Aerodynamics|FlapsPolar0': ['襟翼极曲线0', '第 0 组襟翼的极曲线配置节点。', '属于气动结构项，会影响放襟翼后的升阻特性，具体表现取决于整条极曲线。', 'aerodynamics', 'medium'],
  'Aerodynamics|GearShift': ['起落架气动偏移', '起落架放下时引起的气动偏移参数。', '会影响放起落架后的阻力与配平，具体表现取决于机翼布局。', 'aerodynamics', 'medium'],
  'Aerodynamics|StabFlowInertia': ['安定面气流惯性', '安定面气流惯性的时间常数。', '会影响俯仰响应的滞后，具体表现取决于气动阻尼。', 'aerodynamics', 'medium'],
  'Aerodynamics|WingPlane': ['机翼平面配置', '机翼平面形状与气动参数的配置节点。', '属于气动结构容器，变化通常表示整组机翼参数被重设。', 'aerodynamics', 'high'],
  'AirbrakeLimMinByMach|AirbrakeLimMinByMach': ['减速板马赫限制', '减速板按马赫数给出的最小限制表。', '会影响高速下减速板的允许开度，具体表现取决于限制逻辑。', 'aerodynamics', 'medium'],
  'Areas|Areas': ['翼面面积集合', '各翼段参考面积的集合容器。', '属于结构容器，变化通常表示整组翼面面积被替换。', 'aerodynamics', 'high'],
  'Areas|WingLeftMid': ['左中翼面积', '左中段机翼的参考面积。', '分段面积变化会影响升力分布，具体表现取决于整翼布局。', 'aerodynamics', 'high'],
  'Autopilot|AoaDiffSpeedMax': ['迎角差速度上限', '迎角偏差随速度变化的上限参数。', '会影响高速段的迎角限制，具体表现取决于增稳逻辑。', 'mobility', 'medium'],
  'Autopilot|AosPidMult': ['侧滑角PID倍率', '侧滑角回路的 PID 倍率配置组。', '会改变侧滑抑制的力度，具体表现取决于各轴增稳参数。', 'mobility', 'medium'],
  'Autopilot|ClimbAngleToLoadFactor': ['爬升角过载转换', '爬升角到过载需求的转换系数。', '会影响按爬升角给出的过载指令，具体表现取决于飞控设置。', 'mobility', 'medium'],
  'Autopilot|MaxAoaFactorMult': ['最大迎角倍率', '最大迎角限制的倍率系数。', '会缩放允许迎角上限，具体表现取决于限制器与气动。', 'mobility', 'medium'],
  'Autopilot|UseClimbMinLimByRAltitude': ['按高度爬升限制', '是否按无线电高度调整爬升最小限制。', '属于逻辑开关，变化会影响低空爬升限制的启用方式。', 'mobility', 'medium'],
  'AvailableControls|hasLightsControl': ['灯光控制可用', '座舱是否提供灯光控制。', '属于可用控制项，变化只影响操作界面与座舱功能。', 'structure', 'high'],
  'AvailableControls|secondaryMech': ['次级机构类型', '次级机构（例如减速板限制）对应的机构类型。', '属于控制映射配置，变化会影响该按键绑定的机构，不直接代表性能。', 'structure', 'medium'],
  'ConvertAoa|ConvertAoa': ['迎角换算开关', '是否对迎角数值进行换算。', '属于逻辑开关，变化会影响迎角的计算口径，不直接代表气动性能。', 'structure', 'medium'],
  'Engine0|AfterburnerBoost': ['加力助推倍率', '加力燃烧带来的推力助推倍率。', '会影响加力状态下的推力增幅，具体表现取决于喷口与耗油。', 'mobility', 'high'],
  'Engine0|AirbrakeToThrust': ['减速板推力耦合', '减速板状态对推力的耦合表。', '会改变开减速板时推力受影响的幅度，具体表现取决于喷口逻辑。', 'mobility', 'medium'],
  'Engine0|CarbueretorType': ['化油器类型', '发动机化油器类型编号。', '属于结构配置，变化会影响进气与燃油供给方式，具体表现取决于动力模型。', 'mobility', 'medium'],
  'Engine0|Controls': ['发动机控制配置', '发动机控制项集合，例如散热器与变距开关。', '属于结构容器，变化通常表示整组控制能力被重设。', 'structure', 'high'],
  'Engine0|EngineInertiaMoment': ['发动机转动惯量', '发动机转子或轴系的转动惯量。', '会影响加减速响应，具体表现取决于螺旋桨惯量与调速器。', 'mobility', 'high'],
  'Engine0|FuelConsumptionOnWEP': ['最大功率耗油率', '该发动机最大功率状态的燃油消耗系数。', '会影响加力可用时长与航程，具体表现取决于油箱容量。', 'mobility', 'high'],
  'Engine0|hasRadiatorControl': ['散热器控制', '是否提供散热器调节控制。', '属于控制能力开关，变化会影响手动散热操作，不直接代表散热效率。', 'structure', 'medium'],
  'Engine0|Load1': ['温度负载1', '该发动机第 1 组温度负载配置。', '属于模式结构项，变化会改变该负载下的温度与时长设定。', 'mobility', 'medium'],
  'Engine0|Mixer': ['混气配置', '燃油混合比调节配置。', '属于结构项，变化会影响混合比控制，具体表现取决于动力模型。', 'mobility', 'medium'],
  'Engine0|NozzleAnglesAxesWeights': ['喷口轴向权重', '喷口偏转在各轴上的权重配置。', '会影响推力矢量的偏转分配，具体表现取决于喷口结构。', 'mobility', 'medium'],
  'Engine0|OilMinRadiatorThermalConductionCoeff': ['滑油散热导热系数', '滑油散热器在最小开度下的导热系数。', '会影响滑油散热效率与过热节奏，具体表现取决于散热设置。', 'mobility', 'medium'],
  'Engine0|OilThermostatInertia': ['滑油节温器惯性', '滑油节温器响应的惯性参数。', '会影响滑油温度调节的滞后，具体表现取决于散热与负载。', 'mobility', 'medium'],
  'Engine0|PowerConstRPMCurvature0': ['恒转速功率曲率', '恒转速工况下功率曲线的曲率参数。', '会改变转速与功率曲线的弯曲程度，具体表现取决于增压与调速器。', 'mobility', 'medium'],
  'Engine0|RPMAmplitude0': ['转速波动幅度', '转速波动或指示的幅度参数。', '属于动力特性参数，变化会影响转速波动表现，具体影响取决于发动机设置。', 'mobility', 'medium'],
  'Engine0|RudderToThrustDeflection': ['方向舵喷口偏转', '方向舵输入对喷口偏转的耦合表。', '会改变航向输入引起的推力矢量偏转，具体表现取决于喷口范围。', 'mobility', 'medium'],
  'Engine0|Stage5': ['增压级5', '第 5 增压级的配置条目。', '属于增压级结构项，变化会影响该级覆盖的转速或高度区间。', 'mobility', 'medium'],
  'Engine0|Thrust': ['基础推力', '该发动机的基础推力取值。', '会影响静推力水平，具体表现取决于喷口与整机重量。', 'mobility', 'high'],
  'Engine0|TurbineTimeConstant': ['涡轮时间常数', '涡轮响应的时间常数。', '会影响油门到推力的响应快慢，具体表现取决于控制系统。', 'mobility', 'high'],
  'Engine0|VtolToThrustDeflection': ['垂直推力偏转', '垂直起降操控量到喷口偏转的耦合表。', '会影响垂直起降时的推力方向，具体表现取决于喷口控制。', 'mobility', 'medium'],
  'EngineType0|AllowDamageAfterPropeller': ['桨后损伤允许', '螺旋桨之后是否允许继续判定机体损伤。', '属于损伤逻辑开关，变化会影响命中判定范围，不直接代表防护。', 'armor', 'medium'],
  'EngineType0|Compressor': ['增压器配置', '增压器整体配置容器。', '属于结构容器，变化通常表示整组增压参数被重设。', 'mobility', 'high'],
  'EngineType0|EngineType0': ['发动机类型定义', '发动机类型定义的整体条目。', '属于结构容器变化，表示整台发动机参数被整体替换或重排。', 'structure', 'high'],
  'EngineType0|HasContorller': ['自动油门控制器', '是否具备自动油门控制器。', '属于控制能力开关，变化会影响自动油门是否生效。', 'structure', 'medium'],
  'EngineType0|hasVtolControl': ['垂直起降控制', '是否具备垂直起降控制能力。', '属于控制能力开关，变化会影响垂直起降操作是否可用。', 'mobility', 'medium'],
  'EngineType0|Load2': ['温度负载2', '发动机第 2 组温度负载配置。', '属于模式结构项，变化会改变该负载下的温度与时长设定。', 'mobility', 'medium'],
  'EngineType0|Mode6': ['温度模式6', '发动机第 6 组温度与功率模式配置。', '属于模式结构项，变化会改变该模式下的温度与功率设定。', 'mobility', 'medium'],
  'EngineType0|OilMinRadiatorThermalConductionCoeff': ['滑油散热最小导热', '发动机类型定义中滑油散热器最小开度的导热系数。', '影响滑油散热效率，具体表现取决于散热器与负载。', 'mobility', 'medium'],
  'EngineType0|requireGearContactForReverseThrust': ['反推需接地', '反推是否要求起落架接地才能启用。', '属于逻辑条件，变化会影响反推触发条件，不直接代表推力。', 'mobility', 'medium'],
  'EngineType0|Stage2': ['增压级2', '第 2 增压级的配置条目。', '属于增压级结构项，变化会影响该级覆盖的转速或高度区间。', 'mobility', 'medium'],
  'EngineType0|vtolToThrottleLim': ['垂直推力油门限制', '垂直起降模式下油门或推力限制的参数组。', '会影响垂直起降可用推力，具体表现取决于喷口与整机重量。', 'mobility', 'medium'],
  'FlapsToSlats|FlapsToSlats': ['襟翼缝翼联动', '襟翼与前缘缝翼联动关系的参数表。', '会影响放襟翼时缝翼的联动偏转，具体表现取决于机翼构型。', 'aerodynamics', 'medium'],
  'Focus|Fuselage': ['机身焦点', '机身气动焦点位置参数组。', '会影响全机焦点与静稳定裕度，具体表现取决于机翼焦点分布。', 'aerodynamics', 'medium'],
  'Focus|SineAOSMultiplier': ['侧滑正弦倍率', '侧滑角正弦项的焦点修正倍率。', '会影响侧滑时的焦点移动，具体表现取决于垂尾与机身布局。', 'aerodynamics', 'medium'],
  'Focus|WingV': ['机翼焦点偏移', '机翼焦点位置的纵向偏移参数。', '会影响静稳定裕度与配平，具体表现取决于重心位置。', 'aerodynamics', 'medium'],
  'Gear|LeftWheelRadius': ['左轮半径', '左侧起落架机轮的半径。', '属于结构尺寸，变化会影响地面姿态与滚动，具体表现取决于起落架布局。', 'mobility', 'medium'],
  'Instructor|allowedRollRateCoeff': ['允许滚转率系数', '鼠标瞄准增稳允许滚转率的系数表。', '会改变增稳允许的滚转幅度，具体表现取决于输入方式。', 'mobility', 'medium'],
  'Instructor|dirXZFactorYawMin': ['偏航方向系数下限', '鼠标瞄准中偏航方向系数的最小值。', '会影响低速或小输入时的偏航响应，具体表现取决于增稳曲线。', 'mobility', 'medium'],
  'Instructor|rollAndPullUpWishDirYMin': ['拉起方向系数下限', '滚转并拉起时期望方向纵向系数的最小值。', '会影响该机动下的俯仰辅助力度，具体表现取决于增稳逻辑。', 'mobility', 'medium'],
  'Mass|engine2_dm': ['2号发动机质量', '2 号发动机损伤体对应的质量。', '质量变化会影响重心与惯量，实际表现取决于整机配重。', 'mobility', 'medium'],
  'Mass|OilMass': ['滑油质量', '全机滑油的质量。', '质量变化会影响总重与重心，实际表现取决于加注量设置。', 'mobility', 'medium'],
  'MaxSpeedAtAltitude|MaxSpeedAtAltitude': ['高度最大速度', '按高度给出的最大速度参考值。', '属于性能参考数据，改动会影响该表读数，实际极速由动力与气动决定。', 'structure', 'medium'],
  'Passport|stallSpeed[]': ['标称失速速度', '资料卡给出的失速速度标称值。', '属于展示数据，改动只影响卡片读数，实际失速由翼载与气动决定。', 'structure', 'high'],
  'Propeller0|PitchCyclicRollAngles[]': ['周期变距滚转角', '周期变距在滚转通道上的角度表。', '会影响周期变距产生的滚转力矩，具体表现取决于桨叶或旋翼配置。', 'mobility', 'medium'],
  'PropellerType0|AfterCritDeclineCoeff': ['临界后效率衰减', '桨叶超过临界状态后效率下降的系数。', '会影响高前进比下的拉力衰减，具体表现取决于整条极曲线。', 'mobility', 'medium'],
  'PropellerType0|Diameter': ['螺旋桨直径', '螺旋桨的直径。', '会影响桨盘面积与拉力效率，具体表现取决于转速与安装位置。', 'mobility', 'high'],
  'PropellerType1|PitchCoaxialDiffAngles[]': ['共轴桨距差角', '共轴螺旋桨前后桨的桨距差角度表。', '会影响共轴桨的载荷分配与效率，具体表现取决于调速器。', 'mobility', 'medium'],
  'SelfSealingTanks|tank6_dm': ['6号自封油箱', '6 号油箱是否纳入自封保护。', '属于损伤模型开关，会影响该油箱被击中后的泄漏表现，具体效果取决于损伤模型。', 'armor', 'medium'],
  'Test|Test': ['测试字段', '字段名不足以确定具体用途，按原始配置保留。', '可能是遗留或调试用配置，变化通常不代表玩法数值调整。', 'unknown', 'low'],
  'WingSpringDampJointMult|WingSpringDampJointMult': ['机翼弹簧阻尼', '机翼弹性连接或弹簧阻尼的倍率参数组。', '属于结构与气动耦合参数，变化会影响机翼受力表现，具体效果取决于机体模型。', 'aerodynamics', 'medium'],
  'Areas|Fuselage': ['机身参考面积', '机身的参考面积。', '会影响阻力与侧力计算，具体表现取决于机身形状。', 'aerodynamics', 'high'],
  'Autopilot|AngleLimByRaltitude': ['按高度俯仰限制', '按无线电高度调整的俯仰角限制表。', '会影响不同高度下的俯仰限制，具体表现取决于飞控逻辑。', 'mobility', 'medium'],
  'Autopilot|HeadingDeadZone[]': ['航向死区', '航向通道的死区宽度表。', '会改变航向保持的敏感度，具体表现取决于增稳设置。', 'mobility', 'medium'],
  'Autopilot|PitchRatePID': ['俯仰角速度PID', '俯仰角速度回路的 PID 参数组。', '会影响俯仰增稳的响应与阻尼，具体表现取决于各轴协调。', 'mobility', 'medium'],
  'Autopilot|RateMax2': ['速率上限档2', '自动驾驶第 2 档的最大角速度限制。', '会限制该档位的操纵速率，具体表现取决于增稳设置。', 'mobility', 'medium'],
  'Autopilot|SpeedMult': ['速度倍率', '自动驾驶速度通道的倍率表。', '会影响速度保持或油门调节的力度，具体表现取决于飞控逻辑。', 'mobility', 'medium'],
  'Autopilot|Throttle': ['油门通道配置', '自动驾驶油门通道的配置容器。', '属于结构容器，变化通常表示整组油门控制参数被重设。', 'structure', 'medium'],
  'Autopilot|YawHeadingToYawRateMultByReqRoll': ['航向偏航耦合', '按需求滚转量缩放的航向到偏航角速度倍率表。', '会影响转弯时航向与滚转的协调，具体表现取决于增稳设置。', 'mobility', 'medium'],
  'AvailableControls|hasRudderTrimGroundControl': ['地面方向舵配平', '地面是否可用方向舵配平控制。', '属于控制能力开关，变化会影响地面滑行操作。', 'structure', 'medium'],
  'CriticalSpeed|CriticalSpeed': ['临界速度', '载具的临界速度参考值。', '属于性能参考，变化可能影响速度限制相关判定，实际表现取决于气动与结构。', 'mobility', 'medium'],
  'Engine0|alphaCritLow': ['临界迎角低值', '螺旋桨低迎角侧的临界迎角。', '会影响低迎角段的桨叶失速特性，具体表现取决于极曲线。', 'mobility', 'medium'],
  'Engine0|Automatic': ['自动灭火', '灭火系统是否自动触发。', '属于功能开关，变化会影响灭火触发方式，不直接代表生存性。', 'structure', 'medium'],
  'Engine0|CombinedCl': ['组合升力', '是否使用组合升力系数的计算方式。', '属于计算开关，变化会影响桨叶升力合成方式，具体表现取决于气动模型。', 'mobility', 'medium'],
  'Engine0|ExternalPressureLimit': ['外部压力限制', '增压器外部压力限制开关或数值。', '属于限制配置，变化会影响高高度下的增压行为。', 'mobility', 'medium'],
  'Engine0|GovernorType': ['调速器类型', '螺旋桨调速器类型编号。', '属于结构配置，变化会影响变距控制方式，不直接代表效率。', 'mobility', 'medium'],
  'Engine0|Num': ['灭火瓶数量', '灭火系统的瓶数或可用次数。', '属于配置数量，变化会影响可用灭火次数，不直接代表生存性。', 'structure', 'medium'],
  'Engine0|PhiMin': ['最小安装角', '螺旋桨桨叶的最小安装角限制。', '会影响低桨距端的可用范围，具体表现取决于调速器。', 'mobility', 'medium'],
  'Engine0|PropPhi3': ['桨叶安装角3', '螺旋桨第 3 号桨叶或第 3 段安装角设定。', '会影响该桨叶的迎角与出力，具体表现取决于整组桨距。', 'mobility', 'medium'],
  'Engine0|Reductor': ['减速器传动比', '发动机到螺旋桨的减速器传动比。', '会影响螺旋桨转速与扭矩匹配，具体表现取决于发动机转速。', 'mobility', 'high'],
  'Engine1|AirbrakeToThrust': ['减速板推力耦合', '1 号发动机减速板状态对推力的耦合表。', '会改变开减速板时推力受影响的幅度，具体表现取决于喷口逻辑。', 'mobility', 'medium'],
  'Engine1|ElevatorToThrustDeflection': ['升降舵喷口偏转', '1 号发动机升降舵输入对喷口偏转的耦合表。', '会改变俯仰输入引起的推力矢量偏转，具体表现取决于喷口范围。', 'mobility', 'medium'],
  'Engine1|Main': ['发动机主配置', '1 号发动机主配置容器。', '属于结构容器，变化通常表示该发动机的主参数被重设。', 'structure', 'medium'],
  'Engine1|Rudder': ['喷口方向舵权重', '1 号发动机喷口在方向舵通道上的偏转权重。', '会影响方向舵输入对应的推力矢量偏转，具体表现取决于喷口结构。', 'mobility', 'medium'],
  'Engine1|ThrustRatio': ['推力分配比例', '1 号发动机的推力分配比例。', '会影响多发动机之间的推力分配，具体表现取决于整机动力布局。', 'mobility', 'medium'],
  'Engine1|VtolToThrust': ['垂直推力耦合', '1 号发动机垂直起降操控量到推力的耦合表。', '会影响垂直起降状态下的推力分配，具体表现取决于喷口控制。', 'mobility', 'medium'],
  'EngineType0|Load6': ['温度负载6', '发动机第 6 组温度负载配置。', '属于模式结构项，变化会改变该负载下的温度与时长设定。', 'mobility', 'medium'],
  'FlyByWire|ModePreset1': ['电传模式预设1', '电传飞控第 1 组模式预设的参数组。', '属于控制律预设，变化会改变该模式下的操纵限制与响应，具体表现取决于整套电传设置。', 'mobility', 'medium'],
  'Mass|armor2_dm': ['2号装甲质量', '2 号装甲损伤体对应的质量。', '质量变化会影响重心与惯量，实际表现取决于整机配重。', 'mobility', 'medium'],
  'Mass|propeller_shaft1_dm': ['1号桨轴质量', '1 号螺旋桨轴损伤体对应的质量。', '质量变化会影响转动惯量，实际表现取决于整机配重。', 'mobility', 'medium'],
  'Mass|tank6_external': ['6号外挂油箱', '第 6 号油箱是否为外挂油箱。', '属于油箱配置开关，变化会影响投放与供油，具体表现取决于挂载。', 'mobility', 'medium'],
  'Passport|climbSpeedIAS': ['爬升速度表类型', '爬升速度是否按指示空速表示。', '属于资料卡口径配置，变化只影响展示方式，不直接改变性能。', 'structure', 'medium'],
  'Aerodynamics|AfterCritMaxDistanceAngle': ['临界后最大距离角', '超过临界迎角后升力衰减所覆盖的最大角度范围。', '会改变失速后升力衰减的角度跨度，具体表现取决于极曲线与临界迎角。', 'aerodynamics', 'high'],
  'Aerodynamics|ArcadeSensitivityMultiplier': ['街机灵敏度倍率', '街机模式下的气动操纵灵敏度倍率。', '会改变街机手感下的舵面响应幅度，真实与模拟模式不受影响。', 'aerodynamics', 'medium'],
  'Mass|tailcontrol_dm': ['尾翼操纵面质量', '尾翼操纵面损伤体对应的质量。', '质量变化会影响尾部惯量，实际表现取决于整机配重。', 'mobility', 'medium'],
  'EngineType0|ThrottleRPMAuto3': ['自动油门转速3', '自动油门第 3 段的转速与油门对应表。', '会改变自动油门在该段的调节曲线，具体表现取决于调速器。', 'mobility', 'medium'],
  'Engine0|MachCrit3': ['桨叶临界马赫3', '该发动机螺旋桨极曲线第 3 段的临界马赫数。', '会改变该段开始出现压缩性损失的时机，具体表现取决于整条极曲线。', 'mobility', 'medium'],
  'Engine0|MachMax2': ['桨叶马赫上限2', '该发动机螺旋桨极曲线第 2 段的马赫数上限。', '会移动该段的高马赫端边界，影响高转速下的拉力效率。', 'mobility', 'medium'],
  'Engine0|MultLimit1': ['桨叶倍率上限1', '该发动机螺旋桨极曲线第 1 段的倍率限制值。', '会限制该段的效率倍率，具体表现取决于相邻分段。', 'mobility', 'medium'],
  'Engine0|MultLineCoeff1': ['桨叶线性系数1', '该发动机螺旋桨极曲线第 1 段线性区的斜率系数。', '会改变该段效率随前进比变化的斜率，具体表现取决于整条曲线。', 'mobility', 'medium'],
  'Engine0|MultMachMax1': ['桨叶马赫倍率1', '该发动机螺旋桨极曲线第 1 段马赫上限处的倍率。', '会改变该段末端的效率倍率，实际影响取决于高转速工况。', 'mobility', 'medium'],
  'Propeller0|ForceToBladeAngle': ['力到桨叶角', '该螺旋桨桨叶受力到桨距角变化的转换系数。', '会影响桨距随载荷自动变化的幅度，具体表现取决于调速器。', 'mobility', 'medium'],
  'Propeller1|Mass': ['螺旋桨质量', '该螺旋桨的质量与转动惯量参数组。', '会影响转动惯量与加减速响应，具体表现取决于直径与转速。', 'mobility', 'medium'],
  'PropellerType0|AirFlowSolver': ['气流解算开关', '是否启用螺旋桨气流解算模型。', '属于计算方式开关，变化会影响桨叶入流计算结果，不直接代表性能。', 'mobility', 'medium'],
  'PropellerType0|BladeToShaftTorqueMult': ['桨叶轴扭矩倍率', '桨叶扭矩到轴系扭矩的转换倍率。', '会影响轴系载荷与减速器受力，具体表现取决于螺旋桨配置。', 'mobility', 'medium'],
  'PropellerType0|CriticalIas': ['螺旋桨临界空速', '螺旋桨结构允许的临界指示空速。', '会影响超速损坏判定，具体表现取决于结构与飞行状态。', 'mobility', 'medium'],
  'PropellerType0|FlyBarAngleMax': ['摆杆角上限', '桨叶摆杆或挥舞铰允许的最大角度。', '会影响桨叶挥舞范围，具体表现取决于桨叶结构。', 'mobility', 'medium'],
  'PropellerType0|GovernorType': ['调速器类型', '该螺旋桨调速器的类型编号。', '属于结构配置，变化会影响变距控制方式，不直接代表效率。', 'mobility', 'medium'],
  'PropellerType0|InertiaMomentCoeff': ['转动惯量系数', '螺旋桨转动惯量的缩放系数。', '会影响加减速响应，具体表现取决于桨叶质量与直径。', 'mobility', 'medium'],
  'PropellerType0|NonAxialFlowShakeRange': ['非轴向抖动范围', '非轴向气流引起抖振的角度范围表。', '属于气动表现参数，变化会影响抖振区间，不直接代表性能。', 'visual', 'medium'],
  'PropellerType0|Polar': ['螺旋桨极曲线', '螺旋桨气动极曲线的整体配置容器。', '属于结构容器，变化通常表示整条桨叶极曲线被重设。', 'mobility', 'high'],
  'PropellerType0|VortexRingVFlowMult': ['涡环流倍率', '涡环状态对气流速度的倍率修正表。', '会影响垂直下降等涡环状态下的拉力损失，具体表现取决于桨叶模型。', 'mobility', 'medium'],
  'PropellerType1|ForceToBladeAngle': ['力到桨叶角', '1 号桨型桨叶受力到桨距角变化的转换系数。', '会影响桨距随载荷自动变化的幅度，具体表现取决于调速器。', 'mobility', 'medium'],
  'Transmission0|EngineReductor0': ['发动机减速器0', '传动系统中 0 号发动机减速器的传动比参数。', '会影响发动机到螺旋桨的转速匹配，具体表现取决于传动配置。', 'mobility', 'medium'],
  'Autopilot|AoaLimitsManeuverabilityMult1': ['迎角机动倍率1', '机动状态下迎角限制的第 1 组倍率表。', '会缩放机动时可用的迎角范围，具体表现取决于限制器。', 'mobility', 'medium'],
  'AvailableControls|bHasBoosterSwitcher': ['增压器切换开关', '是否提供增压器或加力档位切换控制。', '属于控制能力开关，变化会影响该切换操作是否可用。', 'structure', 'medium'],
  'Engine0|ATA2': ['增压表ATA2', '字段名不足以确定具体用途，按原始配置保留。', '疑似增压或仪表相关配置，变化含义需结合上下文确认。', 'unknown', 'low'],
  'Engine0|ClAfterCritLow': ['临界后低段升力', '该发动机螺旋桨低迎角侧的临界后升力系数。', '会影响桨叶失速后的升力保持，具体表现取决于整条极曲线。', 'mobility', 'medium'],
  'Engine0|Mode6': ['温度模式6', '该发动机第 6 组温度与功率模式配置。', '属于模式结构项，变化会改变该模式下的温度与功率设定。', 'mobility', 'medium'],
  'Engine0|RadiatorMode0': ['散热模式0', '第 0 组散热模式配置。', '属于热管理结构项，变化会影响该模式下的散热与功率平衡。', 'mobility', 'medium'],
  'Engine0|ShaftRpmController': ['轴转速控制器', '是否启用轴转速闭环控制器。', '属于控制方式开关，变化会影响转速调节行为。', 'mobility', 'medium'],
  'Engine0|WaterRadiatorEffectPower': ['水散热功率', '水散热器的有效散热功率。', '会影响水温控制与过热节奏，具体表现取决于散热设置。', 'mobility', 'medium'],
  'Engine1|AltitudePressureToP0': ['高度压力换算', '1 号发动机进气压力随高度的换算系数。', '会影响不同高度下的进气与功率，具体表现取决于增压配置。', 'mobility', 'medium'],
  'Engine1|FireExtinguisher': ['灭火系统', '1 号发动机灭火系统的配置容器。', '属于结构容器，变化通常表示灭火次数与触发方式被重设。', 'structure', 'medium'],
  'Engine1|StandbyFriction': ['备用摩擦', '发动机备用摩擦或内阻参数。', '会影响停车或低功率时的转动阻力，具体表现取决于发动机模型。', 'mobility', 'medium'],
  'EngineType0|Altitude1': ['增压高度1', '增压器第 1 个高度设定点。', '会影响该高度附近的增压切换，具体表现取决于增压档位。', 'mobility', 'medium'],
  'EngineType0|CoolingEffectiveAirSpeed': ['有效冷却空速', '散热计算使用的有效冷却气流速度。', '会影响不同速度下的散热效率，具体表现取决于散热器与飞行状态。', 'mobility', 'medium'],
  'EngineType0|OilTemperatureNoFlow': ['无流滑油温度', '无冷却气流时的滑油温度基准。', '会影响静止或低速时的油温上升，具体表现取决于散热。', 'mobility', 'medium'],
  'EngineType0|RadiatorMode1': ['散热模式1', '第 1 组散热模式配置。', '属于热管理结构项，变化会影响该模式下的散热与功率平衡。', 'mobility', 'medium'],
  'EngineType0|WaterMinThermostatThermalConductionCoeff': ['水节温器最小导热', '水节温器在最小开度下的导热系数。', '会影响水温调节的响应，具体表现取决于节温器与散热。', 'mobility', 'medium'],
  'FlyByWire|ModePreset3': ['电传模式预设3', '电传飞控第 3 组模式预设的参数组。', '属于控制律预设，变化会改变该模式下的操纵限制与响应。', 'mobility', 'medium'],
  'IgnoreErrors|IgnoreErrors': ['忽略配置错误', '是否忽略配置解析错误继续加载。', '属于加载开关，变化会影响错误处理方式，不代表玩法数值。', 'structure', 'low'],
  'Mass|FlapsDestructionIndSpeedP3': ['襟翼破坏速度P3', '襟翼破坏速度阈值的第 3 组参数。', '会影响襟翼速度限制判定，具体表现取决于整组阈值。', 'mobility', 'medium'],
  'Mass|mgun1_dm': ['1号机枪质量', '1 号机枪损伤体对应的质量。', '质量变化会影响重心与惯量，实际表现取决于整机配重。', 'mobility', 'medium'],
  'Mass|radar1_dm': ['1号雷达质量', '1 号雷达损伤体对应的质量。', '质量变化会影响重心与惯量，实际表现取决于整机配重。', 'mobility', 'medium'],
  'Mass|tank11_system': ['11号油箱系统质量', '第 11 号油箱及其系统的质量。', '质量变化会影响重心与总重，实际表现取决于油量与挂载。', 'mobility', 'medium'],
  'Mass|tank3_system': ['3号油箱系统质量', '第 3 号油箱及其系统的质量。', '质量变化会影响重心与总重，实际表现取决于油量与挂载。', 'mobility', 'medium'],
  'Passport|alt2': ['资料卡高度2', '资料卡中第 2 个高度设定点。', '属于展示数据，变化只影响卡片读数口径。', 'structure', 'medium'],
  'Passport|optClimbSpeedNom': ['最佳爬升速度值', '资料卡最佳爬升速度的单个数值（非列表形式）。', '属于展示数据，改动只影响卡片读数，实际爬升由动力与气动决定。', 'structure', 'medium'],
  'Passport|speedType2': ['速度类型2', '资料卡第 2 项速度的表示类型，例如指示空速或真空速。', '属于资料卡口径配置，变化只影响展示方式，不改变性能。', 'structure', 'medium'],
  'Propeller0|AfterCritMaxDistanceAngle': ['临界后距离角', '该螺旋桨超过临界状态后效率衰减覆盖的最大角度。', '会影响大前进比下的效率衰减范围，具体表现取决于极曲线。', 'mobility', 'medium'],
  'Propeller0|AirFlowSolver': ['气流解算开关', '该螺旋桨是否启用气流解算模型。', '属于计算方式开关，变化会影响桨叶入流结果，不直接代表性能。', 'mobility', 'medium'],
  'Propeller0|ArcadeAxialAirFlowRange': ['街机轴向气流范围', '街机模式下轴向气流假设的角度范围表。', '属于街机简化模型参数，变化会影响街机手感，不直接代表真实气动。', 'mobility', 'medium'],
  'Propeller0|CombinedCl': ['组合升力开关', '该螺旋桨是否使用组合升力系数计算。', '属于计算开关，变化会影响桨叶升力合成方式，具体表现取决于模型。', 'mobility', 'medium'],
  'Propeller0|DamagedFrictionAccel': ['受损摩擦加速度', '螺旋桨受损后的摩擦减速度。', '会影响受损后的转动阻力与停车表现，具体表现取决于损伤状态。', 'mobility', 'medium'],
  'Propeller0|FlyBarToCylicAxes': ['摆杆到周期变距', '摆杆输入到周期变距的轴向映射系数。', '会影响周期变距的操纵响应，具体表现取决于旋翼结构。', 'mobility', 'medium'],
  'Propeller0|GovernorMinParam': ['调速器最小参数', '调速器允许的最小调节参数。', '会影响变距下限，具体表现取决于调速器类型。', 'mobility', 'medium'],
  'Propeller0|HasManualPitchControl': ['手动桨距控制', '是否提供手动桨距控制。', '属于控制能力开关，变化会影响桨距操作方式。', 'structure', 'medium'],
  'Propeller0|OswaldsEfficiencyNumber': ['奥斯瓦尔德效率', '描述诱导阻力随升力变化的效率系数。', '变化会影响诱导阻力与盘旋效率，具体手感取决于整机气动。', 'aerodynamics', 'high'],
  'Propeller0|PitchMin': ['桨距下限', '调速器允许的最小桨距角。', '会影响低桨距端的可用范围，具体表现取决于调速器。', 'mobility', 'medium'],
  'Propeller0|RotationDirection': ['旋转方向', '螺旋桨的旋转方向。', '属于结构配置，变化会影响扭矩与偏航趋势，具体表现取决于动力布局。', 'mobility', 'medium'],
  'Propeller1|AfterCritMaxDistanceAngle': ['临界后距离角', '该螺旋桨超过临界状态后效率衰减覆盖的最大角度。', '会影响大前进比下的效率衰减范围，具体表现取决于极曲线。', 'mobility', 'medium'],
  'Propeller1|alphaCritHigh': ['临界迎角高值', '该螺旋桨桨叶高迎角侧的临界迎角。', '会影响大迎角段的桨叶失速特性，具体表现取决于极曲线。', 'mobility', 'medium'],
  'Propeller1|AxisDirection[]': ['桨轴方向', '螺旋桨桨轴在机体坐标中的方向角。', '属于结构配置，变化会影响拉力方向，具体表现取决于安装角。', 'mobility', 'medium'],
  'Propeller1|BladeToShaftTorqueMult': ['桨叶轴扭矩倍率', '该螺旋桨桨叶扭矩到轴系扭矩的转换倍率。', '会影响轴系载荷与减速器受力，具体表现取决于螺旋桨配置。', 'mobility', 'medium'],
  'Propeller1|Cl0': ['零升力系数', '桨叶极曲线在零迎角附近的升力系数基准。', '会影响小迎角段的升力水平，具体表现取决于整条极曲线。', 'mobility', 'medium'],
  'Propeller1|CriticalIas': ['临界空速', '该螺旋桨结构允许的临界指示空速。', '会影响超速损坏判定，具体表现取决于结构与飞行状态。', 'mobility', 'medium'],
  'Propeller1|Diameter': ['螺旋桨直径', '该螺旋桨的直径。', '会影响桨盘面积与拉力效率，具体表现取决于转速与安装位置。', 'mobility', 'high'],
  'Propeller1|GovernorFast': ['快速调速', '调速器是否采用快速响应模式。', '属于控制方式开关，变化会影响变距响应速度，不直接代表效率。', 'structure', 'medium'],
  'Propeller1|HasCyclicPitchControl': ['周期变距控制', '是否提供周期变距操纵。', '属于控制能力开关，变化会影响周期变距是否可用。', 'structure', 'medium'],
  'Propeller1|NumBlades': ['桨叶数量', '螺旋桨的桨叶数量。', '会影响桨盘实度与拉力效率，具体表现取决于直径与转速。', 'mobility', 'high'],
  'Propeller1|PitchMax': ['桨距上限', '调速器允许的最大桨距角。', '会影响大功率状态下的桨叶迎角与拉力上限。', 'mobility', 'high'],
  'Propeller1|ScreenEffectThrustMult10Dist': ['遮挡推力衰减', '距离遮挡物一定距离时的推力衰减倍率。', '会影响靠近地面或障碍时的推力损失，具体表现取决于遮挡判定。', 'mobility', 'medium'],
  'PropellerType1|AlwaysEnableForce': ['持续启用作用力', '是否持续启用螺旋桨作用力计算。', '属于计算开关，变化会影响低转速下的作用力表现。', 'structure', 'medium'],
  'PropellerType1|ClCritHigh': ['临界高升力', '桨叶极曲线在临界高迎角处的升力系数。', '会影响临界迎角附近的升力上限，具体表现取决于极曲线。', 'mobility', 'medium'],
  'PropellerType1|CxAfterCoeff': ['临界后阻力系数', '桨叶超过临界状态后的阻力系数。', '会影响失速后的阻力增长，具体表现取决于极曲线。', 'mobility', 'medium'],
  'PropellerType1|FlyBarAngleMax': ['摆杆角上限', '1 号桨型桨叶摆杆或挥舞铰允许的最大角度。', '会影响桨叶挥舞范围，具体表现取决于桨叶结构。', 'mobility', 'medium'],
  'PropellerType1|GovernorFast': ['快速调速', '1 号桨型调速器是否采用快速响应模式。', '属于控制方式开关，变化会影响变距响应速度。', 'structure', 'medium'],
  'PropellerType1|HasCyclicPitchControl': ['周期变距控制', '1 号桨型是否提供周期变距操纵。', '属于控制能力开关，变化会影响周期变距是否可用。', 'structure', 'medium'],
  'PropellerType1|NonAxialFlowShakeRange': ['非轴向抖动范围', '非轴向气流引起抖振的角度范围表。', '属于气动表现参数，变化会影响抖振区间，不直接代表性能。', 'visual', 'medium'],
  'PropellerType1|PitchDamping': ['桨距阻尼', '变距机构的桨距阻尼表。', '会改变桨距调节的响应速度与超调，具体表现取决于调速器。', 'mobility', 'medium'],
  'PropellerType1|RollDamping': ['滚转阻尼', '螺旋桨对滚转通道的阻尼表。', '会影响滚转响应的衰减快慢，具体表现取决于气动与惯量。', 'mobility', 'medium'],
  'SelfSealingTanks|tank3_dm': ['3号自封油箱', '3 号油箱是否纳入自封保护。', '属于损伤模型开关，会影响该油箱被击中后的泄漏表现。', 'armor', 'medium'],
  'Transmission0|Engine0': ['传动发动机索引', '传动系统中 0 号发动机的索引编号。', '属于引用配置，变化会影响传动与发动机的对应关系。', 'reference', 'medium'],
  'Transmission0|Transmission0': ['传动系统', '传动系统的整体配置容器。', '属于结构容器，变化通常表示整组传动参数被重设。', 'structure', 'high'],
  'modifications|reqModification': ['前置改装件', '该改装件需要先解锁的前置改装件名称。', '属于改装树依赖关系，变化会影响解锁顺序，不直接改变载具性能。', 'progression', 'high'],
  'modifications|cn_q5_type_500': ['强5型500千克炸弹', '强-5 系列 500 千克炸弹挂载的改装件定义。', '属于改装件条目，变化会影响可用挂载与解锁，具体效果取决于武器数据。', 'progression', 'medium'],
  'modifications|cn_pl12': ['霹雳12导弹', '霹雳-12 空空导弹的改装件定义。', '属于改装件条目，变化会影响可用挂载与解锁顺序。', 'progression', 'medium'],
  'modifications|cn_q5_type_250': ['强5型250千克炸弹', '强-5 系列 250 千克炸弹挂载的改装件定义。', '属于改装件条目，变化会影响可用挂载与解锁顺序。', 'progression', 'medium'],
  'modifications|node': ['改装动画节点', '改装件效果中引用的骨骼或节点名称。', '属于表现层引用，变化通常只影响动画节点绑定。', 'reference', 'medium'],
  'modifications|commanderViewIr': ['车长红外视图', '夜视改装件中车长红外视图的配置条目。', '属于功能配置，变化会影响车长夜视显示方式，不直接代表探测距离。', 'sensor', 'medium'],
  'modifications|maxSpeedForFire': ['最大开火速度', '武器允许开火的最大速度限制。', '会影响高速下能否开火，具体表现取决于武器与挂载。', 'firepower', 'medium'],
  'modifications|shotFreq': ['射击频率', '武器每秒射击次数或射击间隔。', '会影响火力密度，具体表现取决于弹药与炮塔机构。', 'firepower', 'high'],
  'modifications|asm': ['反舰导弹改装', '反舰导弹类改装件的定义条目。', '属于改装件结构项，变化会影响可用挂载与解锁。', 'progression', 'medium'],
  'modifications|laser_rangefinder_lws': ['激光测距告警', '激光测距与激光告警系统的改装件定义。', '属于改装件条目，变化会影响测距与告警能力是否可用。', 'sensor', 'medium'],
  'modifications|accuracyGnd': ['对地射击精度', '武器对地射击的精度参数。', '会影响对地弹着散布，具体表现取决于武器与稳定器。', 'firepower', 'medium'],
  'modifications|ChainfireTime': ['连续射击时间', '武器连续射击的时间参数。', '会影响连发持续时长，具体表现取决于供弹与过热。', 'firepower', 'medium'],
  'modifications|driverIr': ['驾驶员红外视图', '夜视改装件中驾驶员红外视图的配置条目。', '属于功能配置，变化会影响驾驶员夜视显示方式。', 'sensor', 'medium'],
  'modifications|errMeasureVelDir': ['测速方向误差', '测速或测向的误差参数。', '会影响目标运动解算精度，具体表现取决于火控系统。', 'sensor', 'medium'],
  'modifications|hatchAnimVar': ['舱盖动画变量', '舱盖开合动画使用的变量名。', '属于动画引用变化，只影响舱盖表现。', 'visual', 'high'],
  'modifications|mig_27_x29t': ['米格27挂载X29T', '米格-27 挂载 X-29T 导弹的改装件定义。', '属于改装件条目，变化会影响可用挂载与解锁顺序。', 'progression', 'medium'],
  'modifications|shellCasingImpulse': ['抛壳冲量', '抛壳动作施加的冲量参数。', '属于表现与物理参数，变化会影响抛壳动画力度，不直接代表火力。', 'visual', 'medium'],
  'modifications|us_500lb_mk82_ls_6_250': ['美制500磅炸弹', '美制 500 磅 Mk82 系列炸弹挂载的改装件定义。', '属于改装件条目，变化会影响可用挂载与解锁顺序。', 'progression', 'medium'],
  'modifications|125mm_china_APDS_FS_ammo_pack': ['125毫米脱壳穿甲弹', '125 毫米中国尾翼稳定脱壳穿甲弹的弹药改装件。', '属于弹药改装件，变化会影响可用弹种与解锁。', 'progression', 'medium'],
  'modifications|brokenBarrelAllowShoot': ['炮管损坏可射击', '炮管损坏后是否仍允许射击。', '属于损伤逻辑开关，变化会影响损坏后的开火能力。', 'firepower', 'medium'],
  'modifications|cn_gb_laser_bomb': ['国产激光制导炸弹', '中国激光制导炸弹的改装件定义。', '属于改装件条目，变化会影响可用挂载与解锁顺序。', 'progression', 'medium'],
  'modifications|cn_yj_81k': ['鹰击81K反舰导弹', '鹰击-81K 反舰导弹的改装件定义。', '属于改装件条目，变化会影响可用挂载与解锁顺序。', 'progression', 'medium'],
  'modifications|forceEnabled': ['稳定器强制启用', '炮塔稳定器是否强制启用。', '属于功能开关，变化会影响稳定器可用状态，不直接代表命中率。', 'firepower', 'medium'],
  'modifications|lim4': ['限制表4', '武器限制表中第 4 组的角度或速度限制。', '会影响该组限制下的瞄准或射击范围，具体表现取决于限制表。', 'firepower', 'medium'],
  'modifications|mig_29_r_27er1': ['米格29挂载R27ER', '米格-29 挂载 R-27ER 导弹的改装件定义。', '属于改装件条目，变化会影响可用挂载与解锁顺序。', 'progression', 'medium'],
  'modifications|remotelyGuidedWeaponsMax': ['遥控武器上限', '遥控操纵武器数量的上限。', '会影响可同时操控的遥控武器数量，具体表现取决于武器站配置。', 'firepower', 'medium'],
  'modifications|su_r_27r1_r_27er1': ['苏27挂载R27系列', '苏-27 挂载 R-27R1 与 R-27ER1 导弹的改装件定义。', '属于改装件条目，变化会影响可用挂载与解锁顺序。', 'progression', 'medium'],
  'modifications|targetPriorityMin': ['目标优先级下限', '武器自动选择目标时的优先级下限。', '会影响目标选择倾向，具体表现取决于火控逻辑。', 'sensor', 'medium'],
  'modifications|us_aim_120a': ['AIM120A导弹', '美制 AIM-120A 空空导弹的改装件定义。', '属于改装件条目，变化会影响可用挂载与解锁顺序。', 'progression', 'medium'],
  'VehiclePhys|[]': ['载具物理条目', '载具物理配置中按索引给出的条目，例如履带与悬挂。', '属于物理结构项，变化通常表示某组履带或悬挂参数被替换。', 'mobility', 'medium'],
  'PhysSys|[]': ['物理系统组', '物理系统中按组索引给出的配置条目。', '属于物理结构项，变化会影响对应物理组的设置。', 'structure', 'medium'],
  'VehiclePhys|trackCount': ['履带节数', '履带链的节数。', '会影响履带与负重轮的运动表现，具体效果取决于悬挂与地面。', 'mobility', 'medium'],
  'VehiclePhys|cls_gun': ['炮管碰撞体', '火炮碰撞体使用的类型，例如凸包。', '属于碰撞结构配置，变化会影响碰撞判定，不直接代表装甲。', 'armor', 'medium'],
  'VehiclePhys|model': ['发动机模型引用', '发动机使用的物理或外观模型名称。', '属于引用变化，通常只影响模型绑定。', 'reference', 'medium'],
  'VehiclePhys|wheel_l_02': ['左2负重轮权重', '左侧第 2 号负重轮的损伤权重。', '会影响该轮受损概率与影响程度，具体表现取决于悬挂布局。', 'mobility', 'medium'],
  'VehiclePhys|wheel_r_04': ['右4负重轮权重', '右侧第 4 号负重轮的损伤权重。', '会影响该轮受损概率与影响程度，具体表现取决于悬挂布局。', 'mobility', 'medium'],
  'customImage|customImage': ['自定义图片', '载具自定义涂装或图标使用的图片引用。', '属于表现层资源，变化只影响外观显示。', 'visual', 'high'],
  'canReloadNonGuns|canReloadNonGuns': ['非火炮装填', '是否允许为非火炮武器装填弹药。', '属于功能开关，变化会影响装填对象，不直接代表射速。', 'firepower', 'medium'],
  'AfterBurner0|maxInnerCircleParamMult': ['加力内焰倍率', '加力尾焰内圈参数的最大倍率。', '属于视觉特效参数，变化只影响尾焰表现。', 'visual', 'high'],
  'cutting|emtr_break_fin_to': ['垂尾断裂特效', '垂尾断裂时使用的切割或破坏特效目标。', '属于表现层结构，变化只影响断裂特效。', 'visual', 'medium'],
  'onRadarAs|onRadarAs': ['雷达显示类型', '该单位在雷达上的显示类型。', '会影响雷达上的呈现方式，具体表现取决于雷达逻辑。', 'sensor', 'medium'],
  'AfterBurner0|rampTextureOffset': ['尾焰贴图偏移', '加力尾焰渐变贴图的偏移参数。', '属于视觉参数，变化只影响尾焰外观。', 'visual', 'high'],
  'gunnerOpticFps|head': ['炮手瞄具节点', '炮手光学瞄具使用的镜头节点名称。', '属于引用变化，会影响瞄具视角绑定。', 'sensor', 'medium'],
  'mfdCamTadsApache|mfdCamTadsApache': ['阿帕奇光电转塔', '阿帕奇多功能显示器光电转塔的启用配置。', '属于功能开关，变化会影响光电转塔是否可用。', 'sensor', 'medium'],
  'AfterBurner0|cylinderEasing': ['焰柱缓动', '尾焰柱形变使用的缓动参数。', '属于视觉参数，变化只影响尾焰形态。', 'visual', 'medium'],
  'AfterBurner0|shakeNoiseSpeed': ['尾焰抖动速度', '尾焰抖动噪声的变化速度。', '属于视觉参数，变化只影响尾焰抖动观感。', 'visual', 'medium'],
  'cutting|_emtr_break_wing0_l_to': ['左翼断裂特效', '左翼断裂时使用的切割或破坏特效目标。', '属于表现层结构，变化只影响断裂特效。', 'visual', 'medium'],
  'hasHelmetDesignator|hasHelmetDesignator': ['头盔指示器', '是否配备头盔瞄准指示器。', '属于功能开关，变化会影响头盔瞄准能力，不直接代表精度。', 'sensor', 'medium'],
  'hmdZ10|hmdZ10': ['直10头盔显示', '直-10 头盔显示器功能的启用配置。', '属于功能开关，变化会影响头盔显示是否可用。', 'sensor', 'medium'],
  'isMetricHmd|isMetricHmd': ['公制头盔显示', '头盔显示是否使用公制单位。', '属于显示口径配置，变化只影响读数单位。', 'sensor', 'medium'],
  'tpsCameraOffset|tpsCameraOffset': ['第三人称相机偏移', '第三人称视角相机的偏移量。', '属于表现参数，变化只影响视角位置。', 'visual', 'high'],
  'AfterBurner0|maxOuterCylinderRadius': ['焰柱外半径', '尾焰外柱体的最大半径。', '属于视觉参数，变化只影响尾焰体积观感。', 'visual', 'high'],
  'chainIK|point': ['链式IK节点', '链式反向运动学中的一个节点配置。', '属于动画结构配置，变化会影响挂件或炮管动画。', 'visual', 'medium'],
  'cutting|emtr_break_wing0_l_to': ['左翼断裂目标', '左翼断裂特效的切割目标条目。', '属于表现层结构，变化只影响断裂特效播放。', 'visual', 'medium'],
  'default_skin|set_tex': ['默认涂装贴图', '默认涂装中设置贴图的条目。', '属于表现层资源，变化只影响外观显示。', 'visual', 'high'],
  'gunnerOpticFps|TV': ['炮手电视通道', '炮手光学瞄具的电视通道配置。', '属于功能配置，变化会影响电视通道是否可用。', 'sensor', 'medium'],
  'hideSpecialGunInBulletSwitcher|hideSpecialGunInBulletSwitcher': ['隐藏特殊火炮', '是否在弹药切换器中隐藏特殊火炮。', '属于界面配置，变化只影响切换器显示。', 'structure', 'high'],
  'ilsElbit967|ilsElbit967': ['Elbit967仪表着陆', 'Elbit 967 仪表着陆系统功能的启用配置。', '属于功能开关，变化会影响仪表着陆能力是否可用。', 'sensor', 'medium'],
  'opticAnimVar|opticAnimVar': ['光学动画变量', '光学瞄具动画使用的变量名。', '属于动画引用变化，只影响瞄具动画表现。', 'visual', 'high'],
  'support_unit_tag|support_unit_tag': ['支援单位标签', '支援单位（例如炮兵支援）的标签标识。', '属于引用标签，变化会影响支援分类，不直接代表玩法数值。', 'reference', 'medium'],
  'WeaponSlots|[]': ['挂载槽条目', '挂载槽列表中按索引给出的武器槽条目。', '属于挂载结构项，变化通常表示某型挂载被增删。', 'firepower', 'medium'],
  'WeaponSlots|order': ['挂载槽顺序', '武器槽在挂载列表中的排序号。', '会影响挂载在界面与选择中的排列，不直接代表性能。', 'structure', 'medium'],
  'WeaponSlots|pylonEjectionVel': ['挂架投放速度', '挂架投放武器时赋予的初速度。', '会影响炸弹或副油箱投放后的分离轨迹，具体表现取决于挂架与飞行状态。', 'firepower', 'medium'],
  'WeaponSlots|tier': ['改装等级', '该挂载或改装件所属的等级层次。', '属于进度配置，变化会影响解锁顺序与研发位置。', 'progression', 'high'],
  'weapon_presets|blk': ['武器预设路径', '武器预设引用的配置文件路径。', '属于路径引用变化，通常只影响预设来源，不直接代表性能。', 'reference', 'high'],
  'WeaponSlots|notUseforDisbalanceCalculation': ['不计入不平衡', '该挂载是否不计入武器不平衡计算。', '属于平衡计算开关，变化会影响挂载评级，不直接改变武器数据。', 'structure', 'medium'],
  'commonWeapons|staticElevation': ['固定俯仰角', '武器固定安装时的俯仰角。', '会影响固定武器的射击角度，具体表现取决于安装位置。', 'firepower', 'medium'],
  'commonWeapons|horDriveDm': ['水平驱动损伤体', '炮塔水平驱动对应的损伤体条目。', '属于损伤模型配置，变化会影响水平驱动被命中后的表现。', 'armor', 'medium'],
  'WeaponSlots|maxloadMassRightConsoles': ['右控制台挂载上限', '右侧控制台允许的最大挂载质量。', '属于挂载限制，变化会影响可用挂载组合，不直接代表性能。', 'firepower', 'medium'],
  'commonWeapons|gunnerDm': ['炮手损伤体', '武器对应的炮手乘员损伤体名称。', '会影响该乘员部位的命中判定，具体效果取决于损伤模型。', 'armor', 'medium'],
  'commonWeapons|openHatchTime': ['开舱时间', '舱盖开启所需的时间。', '属于动作时间参数，变化只影响开合节奏，不直接代表防护。', 'visual', 'medium'],
  'commonWeapons|shellCasingLifeTime': ['弹壳残留时间', '抛出的弹壳在场景中保留的时间。', '属于表现参数，变化只影响弹壳消失快慢。', 'visual', 'high'],
  'WeaponSlots|showInWeaponMenu': ['显示于武器菜单', '该挂载是否显示在武器选择菜单中。', '属于界面与可用性配置，变化只影响菜单呈现。', 'structure', 'high'],
  'ammoStowages|ammo_body_26_dm': ['26号弹体损伤体', '26 号弹药弹体对应的损伤体条目。', '属于损伤模型配置，变化会影响该弹药架的命中判定。', 'armor', 'medium'],
  'ammoStowages|ammo_turret_26_dm': ['26号炮塔弹药损伤体', '26 号炮塔内弹药对应的损伤体条目。', '属于损伤模型配置，变化会影响炮塔弹药架的命中判定。', 'armor', 'medium'],
  'ammoStowages|fatalExplosion': ['弹药致命爆炸', '弹药架被击中时是否引发致命爆炸。', '属于损伤逻辑开关，会影响弹药殉爆后果，具体效果取决于损伤模型。', 'armor', 'medium'],
  'commonWeapons|aimingFromBoneGun': ['骨骼瞄准', '是否从骨骼位置进行瞄准。', '属于瞄准方式配置，变化会影响准星与实际炮口的一致性。', 'firepower', 'medium'],
  'commonWeapons|changeBulletTypeForSet': ['弹种联动切换', '切换挂载时是否同步切换弹种。', '属于界面与逻辑配置，变化会影响弹种选择行为。', 'firepower', 'medium'],
  'commonWeapons|lim4': ['武器限制表4', '武器限制表中第 4 组的角度或速度限制。', '会影响该组限制下的射击范围，具体表现取决于限制表。', 'firepower', 'medium'],
  'commonWeapons|shellCasingExtractSound': ['抛壳音效', '抛壳动作使用的音效引用。', '属于表现层引用，变化只影响声音。', 'visual', 'high'],
  'commonWeapons|Weapon': ['通用武器条目', '通用武器定义的整体条目。', '属于结构容器变化，表示该武器参数被整体替换或重排。', 'structure', 'high'],
  'WeaponSlots|HideNodes': ['隐藏节点列表', '挂载时隐藏的节点或部件列表。', '属于表现层配置，变化只影响外观显示。', 'visual', 'medium'],
  'damagePartsToAvionicsPartsMap|[]': ['损伤航电映射条目', '损伤部件到航电部件的映射表中按索引给出的条目。', '属于映射结构项，变化会改变损伤部件对应的航电判定，不直接代表装甲。', 'armor', 'medium'],
  'DamageEffects|onHit': ['命中特效组', '损伤部件被命中时触发的特效列表。', '属于表现层配置，变化只影响命中特效表现。', 'visual', 'medium'],
  'xray_viewer_data|[]': ['X光装甲数组条目', 'X 光查看器中装甲数组的条目数据。', '属于查看器展示数据，变化会影响装甲可视化，不直接代表实际防护。', 'armor', 'medium'],
  'DamageParts|variableThickness': ['可变厚度', '该装甲部件是否使用渐变厚度定义。', '属于装甲定义方式，变化会影响厚度分布计算，具体效果取决于模型。', 'armor', 'medium'],
  'damagePartsToAvionicsPartsMap|damagePartsToAvionicsPartsMap': ['损伤航电映射', '损伤部件到航电部件映射表的整体配置。', '属于映射结构容器，变化通常表示整组映射关系被替换。', 'armor', 'medium'],
  'DamageParts|gear_r_dm': ['右起落架损伤体', '损伤模型中右起落架命中体的定义条目。', '属于损伤模型结构变化，会影响该部位判定与防护表现，具体效果还取决于装甲与覆盖关系。', 'armor', 'high'],
  'DamageParts|hidableInViewer': ['查看器可隐藏', '该部件是否允许在 X 光查看器中隐藏。', '属于查看器展示开关，变化不影响实际装甲数据。', 'armor', 'medium'],
  'DamageParts|cumulativeProtectionEquivalent': ['累积防护等效', '该部件（例如反应装甲）的累积防护等效值。', '会影响命中时的防护折算，具体效果还受倾角、弹药类型与覆盖关系影响。', 'armor', 'high'],
  'DamageParts|tank8_dm': ['8号油箱损伤体', '损伤模型中 8 号油箱命中体的定义条目。', '属于损伤模型结构变化，会影响该油箱被命中后的表现。', 'armor', 'medium'],
  'DamageEffects|leak_water': ['漏水特效', '部件被摧毁时是否触发漏水效果。', '属于表现层配置，变化只影响击毁特效表现，不直接代表损伤程度。', 'visual', 'medium'],
  'DamageParts|airbrake_r_dm': ['右减速板损伤体', '损伤模型中右减速板命中体的定义条目。', '属于损伤模型结构变化，会影响该部位判定与结构表现。', 'armor', 'medium'],
  'DamageParts|airbrake1_l1_dm': ['左减速板1损伤体', '损伤模型中左侧 1 号减速板命中体的定义条目。', '属于损伤模型结构变化，会影响该部位判定与结构表现。', 'armor', 'medium'],
  'DamageParts|airbrake1_r2_dm': ['右减速板2损伤体', '损伤模型中右侧 2 号减速板命中体的定义条目。', '属于损伤模型结构变化，会影响该部位判定与结构表现。', 'armor', 'medium'],
  'DamageParts|bomb2_dm': ['2号炸弹损伤体', '损伤模型中 2 号炸弹命中体的定义条目。', '属于损伤模型结构变化，会影响该挂载被命中后的表现。', 'armor', 'medium'],
  'DamageParts|composite_armor_hull_02_dm': ['车体复合装甲02', '车体 2 号复合装甲部件的损伤体定义。', '属于装甲部件定义，变化会影响该部位防护，具体效果取决于厚度与覆盖。', 'armor', 'medium'],
  'DamageParts|cover14_dm': ['盖板14损伤体', '损伤模型中 14 号盖板命中体的定义条目。', '属于损伤模型结构变化，会影响该部位判定与结构表现。', 'armor', 'medium'],
  'DamageParts|cover5_dm': ['盖板5损伤体', '损伤模型中 5 号盖板命中体的定义条目。', '属于损伤模型结构变化，会影响该部位判定与结构表现。', 'armor', 'medium'],
  'DamageParts|engine1_dm': ['1号发动机损伤体', '损伤模型中 1 号发动机命中体的定义条目。', '属于损伤模型结构变化，会影响发动机舱的判定与失效表现。', 'armor', 'medium'],
  'DamageParts|flap2_l_dm': ['左襟翼2损伤体', '损伤模型中左侧 2 号襟翼命中体的定义条目。', '属于损伤模型结构变化，会影响翼面判定与气动表现。', 'armor', 'medium'],
  'DamageParts|gear_2c_dm': ['起落架2C损伤体', '损伤模型中起落架 2C 部件的定义条目。', '属于损伤模型结构变化，会影响该起落架判定与收放表现。', 'armor', 'medium'],
  'DamageParts|gunner6_dm': ['炮手6损伤体', '损伤模型中 6 号炮手乘员命中体的定义条目。', '属于损伤模型结构变化，会影响该乘员的命中判定。', 'armor', 'medium'],
  'DamageParts|mgun12_dm': ['机枪12损伤体', '损伤模型中 12 号机枪命中体的定义条目。', '属于损伤模型结构变化，会影响该武器被命中后的表现。', 'armor', 'medium'],
  'DamageParts|mgun5_dm': ['机枪5损伤体', '损伤模型中 5 号机枪命中体的定义条目。', '属于损伤模型结构变化，会影响该武器被命中后的表现。', 'armor', 'medium'],
  'DamageParts|pilot1_dm': ['飞行员1损伤体', '损伤模型中 1 号飞行员命中体的定义条目。', '属于损伤模型结构变化，会影响飞行员部位的命中判定。', 'armor', 'medium'],
  'DamageParts|radar3_dm': ['雷达3损伤体', '损伤模型中 3 号雷达命中体的定义条目。', '属于损伤模型结构变化，会影响雷达被命中后的失效表现。', 'armor', 'medium'],
  'DamageParts|spar1_l_dm': ['左翼梁1损伤体', '损伤模型中左侧 1 号翼梁命中体的定义条目。', '属于损伤模型结构变化，会影响翼面结构判定与气动表现。', 'armor', 'medium'],
  'DamageParts|tailcontrol_dm': ['尾翼操纵面损伤体', '损伤模型中尾翼操纵面命中体的定义条目。', '属于损伤模型结构变化，会影响俯仰操纵面判定。', 'armor', 'medium'],
  'DamageParts|turret_01_bottom_dm': ['炮塔01底板损伤体', '损伤模型中 01 号炮塔底板命中体的定义条目。', '属于损伤模型结构变化，会影响该部位判定与防护表现。', 'armor', 'medium'],
  'DamageParts|water1_dm': ['水箱1损伤体', '损伤模型中 1 号水箱命中体的定义条目。', '属于损伤模型结构变化，会影响该水箱被命中后的泄漏表现。', 'armor', 'medium'],
  'DamageParts|water7_dm': ['水箱7损伤体', '损伤模型中 7 号水箱命中体的定义条目。', '属于损伤模型结构变化，会影响该水箱被命中后的泄漏表现。', 'armor', 'medium'],
  'DamageParts|cannon4_dm': ['机炮4损伤体', '损伤模型中 4 号机炮命中体的定义条目。', '属于损伤模型结构变化，会影响该武器被命中后的表现。', 'armor', 'medium'],
  'DamageParts|steel_cooling_sys': ['钢制冷却系统', '冷却系统的钢制装甲部件定义。', '属于装甲部件定义，变化会影响该部位防护，具体效果取决于厚度与覆盖。', 'armor', 'medium'],
  'DamageParts|turret_03_back_dm': ['炮塔03后部损伤体', '损伤模型中 03 号炮塔后部命中体的定义条目。', '属于损伤模型结构变化，会影响该部位判定与防护表现。', 'armor', 'medium'],
  'DamageParts|turret_07_back_dm': ['炮塔07后部损伤体', '损伤模型中 07 号炮塔后部命中体的定义条目。', '属于损伤模型结构变化，会影响该部位判定与防护表现。', 'armor', 'medium'],
  'DamageParts|body_bottom_dm': ['车体底部损伤体', '损伤模型中车体底部命中体的定义条目。', '属于损伤模型结构变化，会影响底部判定与防护表现。', 'armor', 'medium'],
  'DamageParts|elevator_dm': ['升降舵损伤体', '损伤模型中升降舵命中体的定义条目。', '属于损伤模型结构变化，会影响俯仰操纵面判定。', 'armor', 'medium'],
  'DamageParts|explosionArmorQuality': ['爆炸装甲质量', '该部件对爆炸伤害的等效装甲质量。', '会影响爆炸与破片对该部位的穿透判定，具体效果取决于距离与装药。', 'armor', 'high'],
  'DamageParts|gun_mask_01_dm': ['炮盾01损伤体', '损伤模型中 01 号炮盾命中体的定义条目。', '属于损伤模型结构变化，会影响炮盾部位判定与防护表现。', 'armor', 'medium'],
  'DamageParts|hull_spall_liner': ['车体防崩落内衬', '车体防崩落内衬的装甲配置。', '会影响车体内部破片伤害，具体效果取决于内衬覆盖与命中位置。', 'armor', 'medium'],
  'DamageParts|stab_dm': ['安定面损伤体', '损伤模型中安定面命中体的定义条目。', '属于损伤模型结构变化，会影响俯仰安定面判定。', 'armor', 'medium'],
  'DamageParts|turret': ['炮塔装甲组', '炮塔装甲部件的集合。', '属于装甲结构容器，变化通常表示炮塔部件被整组重设。', 'armor', 'high'],
  'DamageParts|turret_04_side_dm': ['炮塔04侧面损伤体', '损伤模型中 04 号炮塔侧面命中体的定义条目。', '属于损伤模型结构变化，会影响该部位判定与防护表现。', 'armor', 'medium'],
  'DamageParts|turret_08_top_dm': ['炮塔08顶部损伤体', '损伤模型中 08 号炮塔顶部命中体的定义条目。', '属于损伤模型结构变化，会影响该部位判定与防护表现。', 'armor', 'medium'],
  'DamageParts|ufp_era': ['首上反应装甲', '车体首上爆炸反应装甲的部件配置。', '会影响首上部位对化学能弹的防护，具体效果取决于命中角度与弹药类型。', 'armor', 'medium'],
  'attachables|attachables': ['附加部件集合', '可附加装甲或装饰部件的集合容器。', '属于结构容器，变化通常表示附加部件列表被重设。', 'armor', 'medium'],
  'attachables|ex_armor_12_dm': ['附加装甲12启用', '12 号附加装甲部件的启用条目。', '属于附加装甲配置，变化会影响该部位防护，具体效果取决于厚度与覆盖。', 'armor', 'medium'],
  'attachables|ex_decor_05_dm': ['附加装饰05', '5 号附加装饰部件的启用条目。', '属于外观装饰配置，通常不作为防护依据。', 'visual', 'medium'],
  'DamageParts|aileron_l_dm': ['左副翼损伤体', '损伤模型中左副翼命中体的定义条目。', '属于损伤模型结构变化，会影响翼面判定与滚转操纵表现。', 'armor', 'medium'],
  'DamageParts|armor_engine': ['发动机装甲', '发动机部位的装甲部件配置。', '会影响发动机舱的防护，具体效果取决于厚度与命中角度。', 'armor', 'medium'],
  'DamageParts|body_screens': ['车体屏蔽', '车体侧面屏蔽或格栅装甲的配置。', '会影响侧面防护，具体效果取决于覆盖范围与弹药类型。', 'armor', 'medium'],
  'DamageParts|driver_controls_dm': ['驾驶员操纵装置损伤体', '损伤模型中驾驶员操纵装置的命中体定义。', '属于损伤模型结构变化，会影响驾驶操控部位的判定。', 'armor', 'medium'],
  'DamageParts|engine_shaft3_dm': ['发动机轴3损伤体', '损伤模型中 3 号发动机轴命中体的定义条目。', '属于损伤模型结构变化，会影响动力传动部位的判定。', 'armor', 'medium'],
  'DamageParts|ex_armor_12_dm': ['附加装甲12损伤体', '损伤模型中 12 号附加装甲命中体的定义条目。', '属于装甲部件定义，变化会影响该部位防护，具体效果取决于厚度与覆盖。', 'armor', 'medium'],
  'DamageParts|ex_armor_body_r_04_dm': ['附加装甲车体右04', '车体右侧 4 号附加装甲的损伤体定义。', '属于装甲部件定义，变化会影响该部位防护，具体效果取决于厚度与倾角。', 'armor', 'medium'],
  'DamageParts|ex_armor_l_08_dm': ['附加装甲左08', '左侧 8 号附加装甲的损伤体定义。', '属于装甲部件定义，变化会影响该部位防护，具体效果取决于厚度与倾角。', 'armor', 'medium'],
  'DamageParts|ex_armor_turret_07_dm': ['附加装甲炮塔07', '炮塔 7 号附加装甲的损伤体定义。', '属于装甲部件定义，变化会影响炮塔该部位防护。', 'armor', 'medium'],
  'DamageParts|ex_era_hull_73_dm': ['附加反应装甲73', '车体 73 号附加爆炸反应装甲的损伤体定义。', '会影响该部位对化学能弹的防护，具体效果取决于角度与弹药类型。', 'armor', 'medium'],
  'DamageParts|ex_skirt_composite_armor_01_dm': ['裙甲复合装甲01', '侧裙 1 号复合装甲的损伤体定义。', '属于装甲部件定义，变化会影响侧面防护，具体效果取决于覆盖与倾角。', 'armor', 'medium'],
  'DamageParts|fin_dm': ['垂尾损伤体', '损伤模型中垂尾命中体的定义条目。', '属于损伤模型结构变化，会影响航向安定面判定。', 'armor', 'medium'],
  'DamageParts|firewall_armor_01_dm': ['防火隔板装甲01', '01 号防火隔板装甲的损伤体定义。', '属于装甲部件定义，变化会影响该隔板部位防护，具体效果取决于厚度。', 'armor', 'medium'],
  'DamageParts|fuse3_dm': ['引信3损伤体', '损伤模型中 3 号引信命中体的定义条目。', '属于损伤模型结构变化，会影响弹药引信部位的判定。', 'armor', 'medium'],
  'DamageParts|gun_barrel_06_dm': ['炮管06损伤体', '损伤模型中 06 号炮管命中体的定义条目。', '属于损伤模型结构变化，会影响炮管被命中后的失效表现。', 'armor', 'medium'],
  'DamageParts|gun_trunnion_dm': ['炮耳轴损伤体', '损伤模型中炮耳轴命中体的定义条目。', '属于损伤模型结构变化，会影响火炮俯仰支撑部位的判定。', 'armor', 'medium'],
  'DamageParts|mgun17_dm': ['机枪17损伤体', '损伤模型中 17 号机枪命中体的定义条目。', '属于损伤模型结构变化，会影响该武器被命中后的表现。', 'armor', 'medium'],
  'DamageParts|oil5_dm': ['油路5损伤体', '损伤模型中 5 号油路命中体的定义条目。', '属于损伤模型结构变化，会影响该油路被命中后的泄漏表现。', 'armor', 'medium'],
  'DamageParts|optic_body_03_dm': ['光学镜体03损伤体', '损伤模型中 03 号光学镜体命中体的定义条目。', '属于损伤模型结构变化，会影响光学设备被命中后的失效表现。', 'armor', 'medium'],
  'DamageParts|propeller_shaft2_dm': ['桨轴2损伤体', '损伤模型中 2 号螺旋桨轴命中体的定义条目。', '属于损伤模型结构变化，会影响动力输出部位的判定。', 'armor', 'medium'],
  'DamageParts|rotor1_2_dm': ['旋翼1_2损伤体', '损伤模型中旋翼 1-2 号叶片命中体的定义条目。', '属于损伤模型结构变化，会影响旋翼叶片判定与升力表现。', 'armor', 'medium'],
  'DamageParts|slat_l_dm': ['左缝翼损伤体', '损伤模型中左缝翼命中体的定义条目。', '属于损伤模型结构变化，会影响翼面判定与升力表现。', 'armor', 'medium'],
  'DamageParts|tail_dm': ['尾翼损伤体', '损伤模型中尾翼命中体的定义条目。', '属于损伤模型结构变化，会影响尾部气动面判定。', 'armor', 'medium'],
  'DamageParts|transmission1_dm': ['传动1损伤体', '损伤模型中 1 号传动装置命中体的定义条目。', '属于损伤模型结构变化，会影响传动部位判定与机动表现。', 'armor', 'medium'],
  'DamageParts|turret_06_side_dm': ['炮塔06侧面损伤体', '损伤模型中 06 号炮塔侧面命中体的定义条目。', '属于损伤模型结构变化，会影响该部位判定与防护表现。', 'armor', 'medium'],
  'DamageParts|turret_09_top_dm': ['炮塔09顶部损伤体', '损伤模型中 09 号炮塔顶部命中体的定义条目。', '属于损伤模型结构变化，会影响该部位判定与防护表现。', 'armor', 'medium'],
  'DamageParts|wing1_l_dm': ['左翼1损伤体', '损伤模型中左侧 1 号机翼命中体的定义条目。', '属于损伤模型结构变化，会影响该翼段判定与升力表现。', 'armor', 'medium'],
  'damagePartsToAvionicsPartsMapBlk|damagePartsToAvionicsPartsMapBlk': ['航电映射路径', '损伤部件到航电部件映射的配置文件路径。', '属于路径引用变化，通常只影响映射来源，不直接代表装甲数据。', 'reference', 'high'],
  'xray_viewer_data|armorArrayHullSide': ['车体侧面装甲数组', 'X 光查看器中车体侧面装甲的数组数据。', '属于查看器展示数据，变化会影响装甲可视化，不直接代表实际防护。', 'armor', 'medium'],
  'xrayOverride|xrayOverride': ['X光覆盖配置', 'X 光查看器的覆盖显示配置。', '属于查看器展示配置，变化只影响可视化呈现。', 'armor', 'medium'],
// @@ROWS@@
};

// ---------------------------------------------------------------------------
// Parametric families (index tables). Every text below is derived from the
// field name itself; no concrete old/new values are used.
// ---------------------------------------------------------------------------
const rot = (arr, n) => arr[((n % arr.length) + arr.length) % arr.length];

const COEFF_FAMILY = {
  ThrustMaxCoeff: { lab: '推力系数单元', tbl: '最大推力系数表', dim: '推力' },
  TorqueMaxCoeff: { lab: '扭矩系数单元', tbl: '最大扭矩系数表', dim: '扭矩' },
  ThrAftMaxCoeff: { lab: '加力推力单元', tbl: '加力状态最大推力系数表', dim: '加力推力' },
  TrqAftMaxCoeff: { lab: '加力扭矩单元', tbl: '加力状态最大扭矩系数表', dim: '加力扭矩' },
};

function auto(id) {
  const bar = id.indexOf('|');
  const root = bar < 0 ? id : id.slice(0, bar);
  const key = bar < 0 ? '' : id.slice(bar + 1);
  let m;

  if ((m = /^(ThrustMaxCoeff|TorqueMaxCoeff|ThrAftMaxCoeff|TrqAftMaxCoeff)_(\d+)_(\d+)$/.exec(key))) {
    const spec = COEFF_FAMILY[m[1]];
    const a = m[2], b = m[3];
    const idx = Number(a) * 7 + Number(b);
    return {
      label: `${spec.lab}${a}-${b}`,
      plain: `${root === 'EngineType0' ? '发动机类型定义' : '该发动机实例'}的${spec.tbl}中，档位坐标为 ${a}-${b} 的${spec.dim}系数单元。`,
      effect: rot([
        `第 ${a}-${b} 档取值变化会移动该交叉工况的${spec.dim}，整机表现还取决于同表其他单元。`,
        `作为第 ${a}-${b} 档采样点，调整后会改变相邻工况的插值结果，实际手感需结合整表判断。`,
        `档位坐标 ${a}-${b} 的${spec.dim}权重随之变化，是否明显还要看飞行状态与动力设置。`,
        `该单元参与第 ${a}-${b} 档的二维插值，单独改动通常只影响局部工况的${spec.dim}。`,
        `取值调整只重定位第 ${a}-${b} 档附近的${spec.dim}曲线，整体效果取决于曲线形状。`,
      ], idx),
      impactKind: 'mobility',
      confidence: 'medium',
    };
  }

  if ((m = /^(Velocity|Altitude)_(\d+)$/.exec(key))) {
    const isVel = m[1] === 'Velocity';
    const n = m[2];
    return {
      label: isVel ? `推力表速度档${n}` : `推力表高度档${n}`,
      plain: isVel
        ? `${root === 'EngineType0' ? '发动机类型定义' : '该发动机实例'}推力表中第 ${n} 个速度采样点的取值，是推力查表的横轴刻度之一。`
        : `${root === 'EngineType0' ? '发动机类型定义' : '该发动机实例'}推力表中第 ${n} 个高度采样点的取值，是推力查表的纵轴刻度之一。`,
      effect: rot([
        `改动会移动第 ${n} 个${isVel ? '速度' : '高度'}刻度，使相邻区间的推力插值整体偏移。`,
        `作为第 ${n} 个${isVel ? '速度' : '高度'}轴节点，调整后该段工况的推力分布会改变，具体结果取决于系数单元。`,
        `第 ${n} 档刻度变化本身不直接给推力，需与系数表配合；实际影响取决于整张推力表。`,
      ], Number(n)),
      impactKind: 'mobility',
      confidence: 'medium',
    };
  }

  if (root === 'Aerodynamics') {
    if ((m = /^(MachMax|MachCrit|MultMachMax|MultLineCoeff|MultLimit)(\d+)$/.exec(key))) {
      const fam = m[1], n = m[2];
      const spec = {
        MachMax: { lab: '极曲线马赫上限', what: '马赫数上限节点', eff: '马赫上限位置' },
        MachCrit: { lab: '极曲线临界马赫', what: '临界马赫数', eff: '临界马赫位置' },
        MultMachMax: { lab: '极曲线马赫倍率', what: '马赫上限处的倍率', eff: '末端气动倍率' },
        MultLineCoeff: { lab: '极曲线线性系数', what: '线性段斜率系数', eff: '线性区斜率' },
        MultLimit: { lab: '极曲线倍率上限', what: '倍率限制值', eff: '倍率上限' },
      }[fam];
      return {
        label: `${spec.lab}${n}`,
        plain: `气动极曲线第 ${n} 段的${spec.what}，用于分段描述升阻特性。`,
        effect: rot([
          `改动会移动第 ${n} 段的${spec.eff}，影响对应马赫区间的升阻表现，实际手感取决于整条极曲线。`,
          `作为极曲线第 ${n} 段的分段参数，调整后会改变${spec.eff}，需与相邻分段一起看。`,
          `第 ${n} 段数值变化会改变${spec.eff}，是否明显还取决于机翼布局与飞行状态。`,
        ], Number(n)),
        impactKind: 'aerodynamics',
        confidence: 'medium',
      };
    }
    if ((m = /^(SensitivityMultiplier|ArcadeSensitivityMultiplier|AnglesMultiplierPitch2D|ClToCmByMach|AoaShiftAdd|FlapsPolarBlending)(\d{1,2})(\[\])?$/.exec(key))) {
      const fam = m[1], n = m[2], isArr = !!m[3];
      const spec = {
        SensitivityMultiplier: { lab: '操纵灵敏度倍率', plain: '操纵面对应通道的灵敏度倍率表节点。', eff: '会改变该段输入对应的舵面响应幅度' },
        ArcadeSensitivityMultiplier: { lab: '街机灵敏度倍率', plain: '街机模式下的操纵灵敏度倍率表节点。', eff: '会改变街机手感下的舵面响应' },
        AnglesMultiplierPitch2D: { lab: '俯仰角倍率', plain: '升降舵偏角二维倍率表中的节点组。', eff: '会改变该偏角区间内的俯仰操纵量' },
        ClToCmByMach: { lab: '俯仰力矩映射', plain: '升力系数到俯仰力矩系数随马赫变化的映射节点。', eff: '会改变该马赫段的俯仰力矩配平' },
        AoaShiftAdd: { lab: '迎角偏移附加', plain: '迎角偏移的附加修正表节点。', eff: '会改变该段迎角的修正量' },
        FlapsPolarBlending: { lab: '襟翼极曲线混合', plain: '襟翼极曲线与主机翼极曲线的混合权重节点。', eff: '会改变放下襟翼时极曲线的过渡比例' },
      }[fam];
      return {
        label: `${spec.lab}${n}`,
        plain: isArr ? `${spec.plain.replace(/。$/, '')}，以数组形式给出。` : spec.plain,
        effect: rot([
          `${spec.eff}，具体表现还取决于整张表与机体其他参数。`,
          `该节点取值${spec.eff}，是否明显需结合相邻节点判断。`,
          `该调整${spec.eff}，实际影响取决于整组曲线。`,
        ], Number(n)),
        impactKind: 'aerodynamics',
        confidence: 'medium',
      };
    }
  }

  if (/^Propeller(0|1|Type0|Type1)$/.test(root)) {
    if ((m = /^(MachMax|MachCrit|MultLimit|MultLineCoeff|MultMachMax)(\d+)$/.exec(key))) {
      const fam = m[1], n = m[2];
      const spec = {
        MachMax: { lab: '桨叶马赫上限', what: '马赫数上限节点', eff: '马赫上限位置' },
        MachCrit: { lab: '桨叶临界马赫', what: '临界马赫数', eff: '临界马赫位置' },
        MultLimit: { lab: '桨叶倍率上限', what: '倍率限制值', eff: '倍率上限' },
        MultLineCoeff: { lab: '桨叶线性系数', what: '线性段斜率系数', eff: '线性区斜率' },
        MultMachMax: { lab: '桨叶马赫倍率', what: '马赫上限处的倍率', eff: '末端效率倍率' },
      }[fam];
      const where = /^PropellerType/.test(root) ? '桨型定义中螺旋桨极曲线' : '该螺旋桨的极曲线';
      return {
        label: `${spec.lab}${n}`,
        plain: `${where}第 ${n} 段的${spec.what}，用于分段描述桨叶气动特性。`,
        effect: rot([
          `改动会移动第 ${n} 段的${spec.eff}，影响高转速或高前进比下的拉力效率，实际表现取决于整条极曲线。`,
          `作为桨叶极曲线第 ${n} 段的分段参数，变化会调整${spec.eff}，需与相邻分段一起评估。`,
          `第 ${n} 段数值调整会改变${spec.eff}，是否明显还取决于桨距与发动机转速。`,
        ], Number(n)),
        impactKind: 'mobility',
        confidence: 'medium',
      };
    }
    if ((m = /^(AirFlow|BladeWidth|BladePitch)(\d+)(\[\])?$/.exec(key))) {
      const fam = m[1], n = m[2], isArr = !!m[3];
      const spec = {
        AirFlow: { lab: '桨叶气流档', plain: '轴向气流分布参数', eff: '桨叶入流分布与拉力' },
        BladeWidth: { lab: '桨叶宽度档', plain: '桨叶弦宽取值', eff: '桨叶实度与拉力效率' },
        BladePitch: { lab: '桨叶安装角档', plain: '桨叶安装角（桨距）取值', eff: '桨叶迎风角度与出力' },
      }[fam];
      const where = /^PropellerType/.test(root) ? '桨型几何定义' : '该螺旋桨几何配置';
      return {
        label: `${spec.lab}${n}`,
        plain: `${where}中第 ${n} 组${spec.plain}${isArr ? '，以数组形式给出' : ''}。`,
        effect: rot([
          `会改变第 ${n} 组的${spec.eff}，具体表现取决于直径、转速与整组分布。`,
          `第 ${n} 组参数调整后，${spec.eff}随之变化，实际效果需结合同组其他档位。`,
          `会调整第 ${n} 组的${spec.eff}，是否明显还取决于飞行速度与发动机工况。`,
        ], Number(n)),
        impactKind: 'mobility',
        confidence: 'medium',
      };
    }
  }

  return null;
}

// ---------------------------------------------------------------------------
const KINDS = new Set(['armor', 'firepower', 'mobility', 'sensor', 'aerodynamics', 'structure', 'reference', 'visual', 'progression', 'unknown']);
const CONFS = new Set(['high', 'medium', 'low']);

const entries = [];
const missing = [];
const problems = [];

for (const f of fields) {
  const m = manual[f.id];
  let e = null;
  if (m) {
    e = { label: m[0], plain: m[1], effect: m[2], impactKind: m[3], confidence: m[4] };
  } else {
    e = auto(f.id);
  }
  if (!e) missing.push(f.id);
  entries.push({ id: f.id, ...(e || {}) });
}

if (missing.length) {
  console.error('MISSING ' + missing.length);
  for (const id of missing.slice(0, 400)) console.error('  ' + id);
  process.exit(1);
}

entries.forEach((e, i) => {
  if (e.id !== fields[i].id) problems.push(`${i}: id mismatch`);
  for (const k of ['label', 'plain', 'effect']) {
    if (typeof e[k] !== 'string' || !e[k].trim()) problems.push(`${e.id}: empty ${k}`);
  }
  if (!KINDS.has(e.impactKind)) problems.push(`${e.id}: bad impactKind ${e.impactKind}`);
  if (!CONFS.has(e.confidence)) problems.push(`${e.id}: bad confidence ${e.confidence}`);
  if (e.label && (e.label.length < 3 || e.label.length > 16)) problems.push(`${e.id}: label length ${e.label.length} (${e.label})`);
});

if (problems.length) {
  console.error('PROBLEMS ' + problems.length);
  for (const p of problems.slice(0, 200)) console.error('  ' + p);
  process.exit(1);
}

const out = { chunk: input.chunk, entries };
fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n', 'utf8');

const re = JSON.parse(fs.readFileSync(OUT, 'utf8'));
const okIds = re.entries.length === fields.length && re.entries.every((x, i) => x.id === fields[i].id);
const okSets = new Set(re.entries.map((x) => x.id)).size === fields.length;
console.log(JSON.stringify({
  wrote: OUT,
  entries: re.entries.length,
  inputIds: fields.length,
  idsInOrder: okIds,
  uniqueIds: okSets,
  manual: Object.keys(manual).length,
  auto: entries.filter((e) => !manual[e.id]).length,
  kinds: [...new Set(re.entries.map((x) => x.impactKind))].sort(),
  confs: [...new Set(re.entries.map((x) => x.confidence))].sort(),
}, null, 2));
