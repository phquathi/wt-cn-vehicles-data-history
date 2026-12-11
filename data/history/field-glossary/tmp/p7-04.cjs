// chunk-04 manual entries added after first coverage pass
module.exports = {
"Aerodynamics|alphaCritLow": ["低临界迎角","气动面在负偏转或低侧状态下的临界迎角。","改动会影响该侧的失速与升力转折，具体表现取决于翼面布局。","aerodynamics","medium"],
"Aerodynamics|AnglesMultiplierPitch[]": ["俯仰角倍率表","操纵面俯仰偏转角随状态变化的倍率表。","改动会影响俯仰操纵量到气动偏转的映射，手感取决于控制配置。","aerodynamics","medium"],
"Aerodynamics|ClockWiseAOA": ["顺时针迎角","旋转部件或螺旋桨迎角方向的标记。","改动会改变旋转方向相关的气动响应，具体表现取决于旋翼配置。","aerodynamics","medium"],
"EngineType0|Altitude0": ["增压器高度0","增压器第 0 个高度采样点。","改动会移动增压器的工作高度区间，具体表现取决于动力配置。","mobility","medium"],
"FlyByWire|Mode": ["电传模式","电传飞控预设的模式类型。","改动会改变该预设的控制律组合，具体表现取决于机型。","mobility","medium"],
"Mass|tank7_capacity": ["油箱7容量","第 7 个油箱的容量。","改动会影响载油量与航程，具体表现取决于油耗与任务。","mobility","high"],
"ConvertAoaAI|ConvertAoaAI": ["AI迎角转换","是否把迎角转换为 AI 控制量的开关。","开关变化会影响 AI 飞行控制，通常不影响玩家操控。","structure","low"]
};
