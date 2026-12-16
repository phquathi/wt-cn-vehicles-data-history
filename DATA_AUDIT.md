# DATA AUDIT — War Thunder 中系载具历史数据

## 游戏参数与导弹挂载的生产数据

`public/data/gameplay/` 为当前页面读取的数据。载具范围由发布索引的 84 台确定。采集从 `2.17.0.8` 开始，以 Datamine 主线的版本快照作为证据，开发线和正式线各自比较。导弹首见需要同一客户端快照的载具挂点、挂架或预设与导弹配置连通。覆盖起点已有的挂载只标记为当时已存在。导弹档案保留首次明确出现在正式线的证据。

- 装填优先采用同版本的载具覆盖，其次求主炮文件的基础值。仅对可辨识的单发装填周期用 `1 / shotFreq` 换算。独立弹匣装填字段按自身语义处理。
- 装甲以命名损伤部件的标称厚度为单位，缺失的部件厚度不给 `0 mm`。飞行模型的推力基准与可计算的海平面静止推力表值分别保留。后者使用可核实的零高度、零速度表项和 100% 油门倍率。
- 挂架文件、载具覆盖或武器定义变化只在对应历史快照里取值。导弹最大过载与制导指令的过载上限各有独立字段。缺少可以比较的前值或后值时，相关数值不进入调整记录。
- 飞机空重取飞行模型的 `Mass/EmptyMass`。最低阻力系数取 `Aerodynamics` 下各部件的 `CdMin`，机翼襟翼收起与全放分别比较。导弹飞行阻力系数取 `rocket` 段的 `CxK`。空重或阻力系数增加标为削弱，推力、燃烧时间或装药质量增加标为增强。这些标记说明单项配置变化。
- 导弹配置的 `endSpeed` 在本站标为「最大发射速度」，以 m/s 显示。载机挂载的 `Weapon/machLimit` 标为「挂载发射限速」，以马赫数显示，同一载具、同一挂载文件的限制可做时间线对比。作战距离取解包中明确存储的最大距离参数。每条记录保留原始字段和对应快照。
- 首见是已收录中系载具中可追溯的配置证据。独立的导弹文件、早于覆盖起点的历史，以及未收录载具的挂载均不足以确定本站发布时间。

### 2026-12-14 上游同步核对

| 仓库 | 截至本次检查的最新状态 | 与本站数据的关系 |
|---|---|---|
| `gszabi99/War-Thunder-Datamine` | `master` 头 `d1bd9152c86a232aad6b5ed360757cccff8f5e63`，`2.62.0.35`，提交时间 2026-12-11T14:27:20Z | 已是当前 gameplay 数据的上界；没有 12-12 至 12-14 的新版本提交 |
| `Sgambe33/WarThunder-Vehicles-API` | 仓库最新提交 `c5f4d53b000c`（2026-12-07）；API 当前版本 `2.61.0.21` | API 快照已覆盖到该版本；没有新的 2.62/2.63 正式版本快照 |

用上述 Datamine head 重新执行 `npm run data:gameplay`，得到 **84 台载具、107 枚导弹、0 个未解析 blob、0 个无历史引用**，生成内容与仓库现有数据一致；本轮没有可新增的历史参数快照。

最后三台 2.63 测试服载具的可见变化：

- **VN20**：页面已有 `2026-12-10 / 2.62.0.33` 的导弹参数事件；12-09 的 ERA 部件从 `ufp_era` 移到 `body_shields`，装甲厚度数值未变，因此当前按数值比较的参数层不产生新事件。
- **J-35**：页面已有 `2026-12-07 / 2.62.0.25` 的导弹/飞行参数事件；12-09 的 PL-12 挂架/挂点重组和 12-10 的损伤部件、HP 调整不属于当前选定的装填/装甲/机动/导弹数值指标，故没有伪造为数值变化。
- **J-15**：12-09 的 PL-12 改为 `cn_pl12_ejection` 挂载变体、座舱高度表量程和机翼断裂阈值变化；当前参数层没有可比较的选定数值项，因此页面中没有新的参数事件。

官网图片核对（2026-12-16 更新）：正式更新后，官方百科已提供 `j_35.png` 与 `j_15.png` 两张 512×256 透明渲染图，已下载并处理为 384×192 WebP，分别接入 J-35、J-15 档案；此前 J-35 曾短暂使用 12-14 开发日志渲染图，现已被正式透明图替换。图片覆盖达到 84 / 84。

复现生产数据时可以使用 Datamine 的部分克隆。示例末端提交对应 `2.62.0.35`，省略末端提交则使用本仓库旧归档的版本上界。

```bash
git clone --bare --filter=blob:none --single-branch --branch master --no-tags https://github.com/gszabi99/War-Thunder-Datamine.git ../wt-datamine
npm run data:gameplay -- ../wt-datamine d1bd9152c86a232aad6b5ed360757cccff8f5e63
npm run build
```

以下为原 `data/history/` 档案随仓库保留的采集审计。

生成时间：2026-12-11（Asia/Shanghai）。本文件只记录实际运行得到的结果；未完成项单独列出，不把采集失败或未处理的类别写成“无变化”。

## 1. 实际数据源

| 数据源 | 用途 | 实际读取/使用 |
|---|---|---|
| `gszabi99/War-Thunder-Datamine` | 底层客户端配置历史 | `master` 分支；4,173 commits、4,070 tags；按文件路径分页读取 commits，按 commit 读取原始 `.blkx` blob |
| `Sgambe33/WarThunder-Vehicles-API` | 结构化辅助数据 | `vehicle` + `vehicleold`；80 台中系载具、537 个客户端版本快照；只作为 API 层 |
| `Sgambe33/WT-Vehicle-Data-Extract` | 研究 API 提取逻辑 | `vehicle.py`、`sensors.py`、`weaponry.py`、`aerodynamics.py`、`presets.py`、`inserter.py`、`updater.py`、`updates.json`、`rerun_updates.py`；确认其 18 个重放检查点和 80 列投影限制 |
| Gaijin 官方 changelog / Wiki / 论坛 | 日期、版本名、发布/活动/开发服状态 | 使用项目既有 2.17–2.61 官方时间线与 2.63 开发服记录；不将客户端 commit 日期当发布日 |

API 的 `release_date`、`version`、`versions[]` 与 Datamine 的 commit/version 分开保存。API 不提供 commit SHA 和快照时间；本项目没有为它补造这些字段。

## 2. 版本与 Commit 覆盖

权威版本盘点来自 Datamine tags（tag 比 commit message 更可靠）：

- `master` 总 commit：**4,173**
- 总 tag：**4,070**
- 2.17–2.62 范围内 dated tags：**2,695**
- 2.17.0.8：**2022-06-15T12:04:03Z**
- 2.62.0.33：**2026-12-10T14:24:58Z**
- 最新正式线：**2.61.0.65**
- 最新开发线：**2.62.0.33**（对应 2.63 “Spectre 35” 开发服）
- tag 频道统计：release line **2,480**、dev line **215**、unknown **0**
- 3 个 tag 不在当前 master：`2.31.1.8`、`2.25.1.57`、`1.99.0.103`
- 108 个 master commit 没有 tag；5 个非 semver tag；2 个 tag 指向同一 commit

版本索引文件：

- `data/history/version-index-full.json`
- `data/history/commit-index-full.jsonl`
- `data/history/source/tags.json`
- `data/history/source/commits.json`

频道规则（不以 commit 日期冒充发布日）：

- **奇数 minor**（2.17、2.19……）为 release line；
- **偶数 minor**（2.18、2.20……）为 dev line；
- release line 中，官方大版本日期之前的 commit 归入该版本的 dev 准备线，之后归入 live；
- 2.62 是当前 dev 线，不是正式发布版本；
- 每条记录保留 `release_channel_evidence`。

## 3. 载具范围与直接配置覆盖

目标载具：**84 台**（现有时间线 84 条）。

| 项目 | 实际结果 |
|---|---|
| 映射到 Datamine 配置文件的载具 | **84 / 84** |
| 地面/直升机配置路径 | `units/tankmodels/<unit>.blkx` |
| 固定翼/直升机配置路径 | `flightmodels/<unit>.blkx` |
| 路径变更 commit 总数 | **3,118** |
| 成功处理 commit | **3,118**（0 not-cached） |
| 缺失 blob | **46**（文件在该 commit 不存在/路径边界，逐条记录） |
| 解析失败 | **0** |
| 格式迁移（`_new_format` 或 legacy→object） | **33** 次文件级迁移 |
| 3 台开发服载具 | J-35、J-15、VN20 已补到 `flightmodels/j_35.blkx`、`flightmodels/j_15.blkx`、`units/tankmodels/cn_vn_20.blkx`；对应 API 无记录 |

注意：46 个缺失 blob 是非零缺口，不是“该载具无变化”。

## 4. 原始历史层

原始输出：`data/history/raw/<vehicleId>.jsonl`

- 原始字段级变更：**72,318**
- 原始 commit：**3,118**
- 原始变更按频道：dev **43,730**、live **28,442**、unknown **146**
- 跨频道对比记录：**46,400**（每条带 `comparison_type: "cross-channel"` 和前后频道；不当作连续正式服调整）
- 同频道对比记录：**25,918**
- 未分类字段：**2,950**（保留原始字段路径与值，未丢弃）

原始记录字段包括：`change_id`、`vehicle_id`、`game_version`、`previous_game_version`、`commit_sha`、`parent_commit_sha`、`previous_commit_sha`、`commit_date`、`author_date`、`release_channel`、`previous_release_channel`、`channel_cycle`、`comparison_type`、`source_repository`、`source_path`、`previous_source_path`、`field_path`、`change_type`、`old_value`、`new_value`、`category`、`subcategory`、`dependency_type`、`dependency_path`、`affected_vehicles`、`source_url`、`previous_source_url`、`official_source_url`、`verification_status`、`classification_status`、`noise_flags`、`file_sha256`、`previous_file_sha256`。

原始类别（全部变更，含跨频道）：

| 类别 | 数量 |
|---|---:|
| 装甲与损伤模型 | 45,433 |
| 武器与弹药 | 14,489 |
| 传感器与火控 | 3,001 |
| 改装件与进度 | 2,708 |
| 视觉特效 | 2,747 |
| 未分类 | 2,954 |
| 机动与物理 | 709 |
| 外观 | 142 |
| 音效 | 102 |
| 格式迁移 | 33 |

## 5. 标准化展示层

标准化输出：`public/data/history/<vehicleId>.json` 和 `public/data/history/index.json`。

- 标准化载具：**84 / 84**
- 标准化 commit 组：**1,181**（直接配置）
- 标准化字段变化：**23,545**（直接配置）
- 共享飞行模型另补：**11,832** 条实质变化、**176** 个 commit 组、**38** 台载具
- 标准层只使用 **同频道连续变化**；跨频道变化单独汇总为 `transitions`，不混入连续调整。
- 对无同频道连续变化的载具（F-6C），使用明确标记 `fallbackCrossChannel` 的跨渠道基线差异，避免显示为 0。
- 类别分布（标准层）：

| 类别 | 数量 |
|---|---:|
| 装甲与损伤模型 | 15,345 |
| 武器与弹药 | 5,533 |
| 传感器与火控 | 869 |
| 未分类 | 874 |
| 改装件与进度 | 797 |
| 机动与物理 | 124 |

标准层抑制但原始层保留的记录：

| 抑制类别 | 数量 |
|---|---:|
| 2.17 之前的记录 | 299 |
| 格式迁移 | 783 |
| 数组重排 | 0 |
| 浮点精度 | 4 |
| 空容器表示 | 3,234 |
| 不进入默认展示的类别（特效/外观/音效） | 2,984 |

### 格式与比较策略

- 早期 BLKX 是递归的“单键对象数组”；解析器递归合并，重复键按数组保留（如 `skin`、`onHit`），空 map `[]` 与对象格式 `{}` 区分。
- 对象按键递归；数组使用内容哈希 + LCS + 唯一 identity（`name`/`index`/`blk`/`node`/`id`/`type`/`trigger`/`slot`）匹配，**不无条件排序**。
- 纯数组重排单列为 `array_reorder`，不进默认展示。
- 浮点容差 `1e-9`（标准层另有 `1e-6` 级精度判定策略说明）；原始数值保留。
- 不删除未知字段；未知字段进入 `unclassified`。
- 不跨 API/Datamine 比较；不把 API 字段映射成 Datamine 字段。

### AI 字段词表与解读

- 先将全部配置变化归一化为 **3,582 个字段身份**（`root|leaf`；`/0`、`[1]` 等下标归并为 `[]`），保证同一字段的 `[0]`/`[1]` 共用一份解释。
- 字段身份分 **6 批 × 597 个**，由 6 个批次任务各生成一次；每批输出完整 597 条，合并校验为 **3,582/3,582，缺失 0、重复 0、空字段 0**。
- 词表缓存：`data/history/field-glossary/glossary.json`，公开副本 `public/data/history/field-glossary.json`。每条包含 `label`、`plain`（是什么）、`effect`（通常影响）、`impactKind`、`confidence`。
- 套用结果：**36,991/36,991 条展示变化匹配词表，0 回退**；具体变化只生成“本次由 X 变为 Y、变化量”一句，字段含义和通用影响直接复用缓存。置信分布：高 **19,160**、中 **17,600**、低 **228**。
- 页面把解读拆成“是什么 / 本次变化 / 通常影响”三行，并显示字段标题、旧/新双栏、变化量、置信标记。未知/低置信字段明确保守描述，不编造具体性能影响。
- 这条流水线是**每个唯一字段一次**，不是每条变化一次；没有按 36,991 条逐条调用模型。

### 99A 装填时间专项核对

用户指出的 99A `7.1 → 7.0 → 6.7` 已核实，原数据确实没有直接展示，原因是它横跨两层文件：

| 层 | 文件 | 变化 | 生效值 |
|---|---|---|---|
| 共享武器文件 | `125mm_type_99a_user_cannon.blkx` | `shotFreq 0.1408 → 0.142857` | 7.102 s → 7.000 s |
| 车辆覆盖 | `cn_ztz_99a.blkx` | 2.53.0.39 新增 `shotFreq: 0.15` | 7.000 s → 6.667 s |

- 车辆覆盖那条原始记录被标为 `cross-channel`（前一快照 2.50.0.17 属 dev 线，2.53.0.39 属 live），标准层原先只收同频道，所以页面没有显示。
- 现在补为一条明确标注“派生对比 / 跨渠道对比”的 2.53.0.39 记录，包含两条独立变化、两条来源和“基础武器装填 → 车辆覆盖装填”的说明；不伪装成连续正式服数值序列。
- 结果：99A 标准层 34 个 commit、589 条变化；装填派生记录 2 条，装甲模型派生记录 1 条。
- 证据文件：`data/history/derived/2.17-ztz99a-reload.json`、`data/history/shared/weapons/125mm_type_99a_user_cannon/history.json`。

#### 2024-09-10 模型更新装甲专项

- 官方 2024-09-10 “ZTZ99A — 载具外观模型已更新…”附近，开发服 **2.38.0.21（2024-09-05）** 移除了两件炮塔防盾损伤体：
  - `gun_mask_01_dm`：`armorThickness 50 mm`
  - `gun_mask_03_dm`：`armorThickness 50 mm`
  - 合计 **100 mm**。
- 这两条原本已在 2.38.0.21 的原始/标准数据中，但对象移除只显示“对象（2 个键）”，可读性差；同时它们处于开发服快照，用户按 2024-09-10 官方时间线查看时容易错过。
- 现在补一条 **2.39.0.8 / 2024-09-10** 的“移除炮盾装甲合计”派生事件：`100 mm → 0 mm`，标“派生对比 / 跨渠道对比”，说明开发服移除、正式服外观更新时生效；保留原始两条移除记录。
- 证据：`data/history/derived/2.17-ztz99a-armor.json`。

#### 质量方向修正

- `VehiclePhys/Mass/*`、`/Mass/*` 及 `DamageParts` 下的 `mass` 改为**质量增加 = 削弱**；此前没有把整车质量增加列为增强，但覆盖不完整，现已补上路径级规则。
- `Weapon/mass`（弹药/挂弹质量）保持中性，避免把弹药质量增加误判为整车手感削弱。

## 6. 依赖关系

依赖引用扫描（从每个载具每个 commit 的解析后配置递归收集 `.blk/.blkx` 引用）：

- 引用记录：**2,328** 个解析后的唯一路径引用
- 当前 master 路径索引解析成功：**2,274**
- 未解析：**54**
- 反向索引：`data/history/dependencies/index.json`、`resolved-index.json`、`refs-by-vehicle.json`

已识别的依赖类型包括：

- 载具 → 飞行模型 (`fmFile`)
- 载具 → 默认武器预设 / 武器 `.blk`
- 载具 → 传感器、雷达、RWR、IRST
- 载具 → 损伤模型共享映射 (`flightmodels/dm/*`)
- 载具 → 武器容器、挂架、对抗措施
- 载具 → 烟雾/热诱弹等共享武器配置

**共享飞行模型补齐**：

- 42 个飞行模型路径、464 个 commit、506 个 blob 抓取（438 成功、68 个明确 404 缺失、0 网络失败）；
- 20,385 条原始变化；同频道 11,834 条、跨频道 8,509 条、首见 42 条；格式伪影 114 条、文件存在性 71 条；
- 页面接入 11,832 条实质字段变化（排除 2 条纯文件存在性记录）；归入 38 台载具、176 个 commit 组；单 commit 超过 200 项时页面截断并保留计数；完整数据保留在 `data/history/shared/flightmodels/changes/`；
- 归属依据是 `data/history/shared/flightmodels-paths.json` 的**当前配置引用映射**，不是历史归属证明；页面标“共享依赖”。
- 产物：`data/history/shared/flightmodels/summary.json`、`REPORT.md`、`changes/`、`cache/`、`commits/`。
- 其余共享依赖（武器/弹药、传感器、DM 映射）的逐 commit diff **尚未完成**；当前完成的是引用发现、路径解析和反向索引。

## 7. API 与 Datamine 的覆盖差异

| 项目 | API | Datamine |
|---|---|---|
| 载具覆盖 | 80 / 84 | 84 / 84 |
| 时间轴 | 18 个重放检查点 | 3,118 个按路径变更 commit |
| 版本 | 537 个客户端快照 | 2,695 个 dated tags（全局） |
| 2.17–2.25 | 无 | 有（依赖历史/格式） |
| 装甲/武器/传感器内部字段 | 投影为少量列/名称 | 完整递归字段 |
| 快照时间 | 无 | commit date（Git） |
| Commit SHA | 无 | 有 |
| 当前 BR/经济 | 有 | 载具文件本身通常不含 BR/经济 |

API 审计确认：`vehicleold` 只在 major.minor 增加时归档；同一 major.minor 内的小版本变化会覆盖当前行。API 的 80 列中 37 列为经济/BR，装甲仅 3 个整数，雷达仅名称/列表，弹药只保留部分字段。因此当前工作把 Datamine 作为主历史源，API 只作结构化辅助。

## 8. 共享武器文件专项

- **当前值**：从 84 台载具最新配置递归解析出 818 个共享武器引用，读取 818 个 master 文件（0 缺失、0 解析失败），去重/限流后得到 797 个文件记录、18,124 个重要字段；覆盖 84/84 台。
- **重要字段**：装填、射速、弹药数、口径、弹速、最大距离、导弹最大过载（`loadFactorMax`/`reqAccelMax`）、最大马赫、末速、推力、燃烧时间、战斗部质量、装药、制导、锁定距离等；不含纯贴图/音效/模型字段。
- **历史变化**：186 个主武器文件 + PL-12/PL-12A 专项，2,292 个路径-commit 行、2,478 个 blob（2,231 个 HTTP 200，247 个明确 404，0 网络失败）；共 167,890 条字段变化，其中高/中重要变化 36,596 条；接入时间线的是**同频道、非外观**的重要变化：485 个路径-commit 组、19,461 条，映射到 52 台载具。每条保留字段、旧/新值、版本、频道、Commit 和来源。跨频道比较 978 次全部单独标记，不当作连续正式服序列。
- **99A**：25 个共享武器历史 commit、925 条按载具展开的重要变化；其中 2.53 的 shotFreq 基础变化与显式装填链去重，避免同一条变化出现两次。
- 当前值卡与历史时间线分开：当前值不是某次改动；历史变化才进入时间线，并标“共享武器”。
- 产物：`data/history/shared/weapons-current/facts.json`、`data/history/shared/weapons/changes/`、`merged-summary.json`。

## 9. 失败与已知缺口

1. 46 个按路径 commit 的 blob 不存在（早期文件尚未创建、迁移边界或路径删除）；已在 `raw-summary`/`errors` 记录。
2. 3 个 tag 不在 master；108 个 master commit 无 tag；5 个非 semver tag。完整版本索引不能假装覆盖这些。
3. `commits?path=` 不跟随重命名；本项目 84 台载具的 `tankmodels`/`flightmodels` 主路径在整个 2.17–2.62 窗口稳定，但依赖文件（lang、hotkeys、templates）存在迁移，依赖层仍需路径迁移处理。
4. 早期“扁平记录列表”中分组方式改变的字段，无法无损还原为同一记录；原始层以 add/remove + 证据保留，标准层可能少显示这类结构变化。
5. 共享依赖文件的逐 commit diff **未完成**；当前只完成引用发现和路径解析。
6. 3 台开发服载具已补客户端配置，但官方 Wiki 参数仍缺失；不得用客户端配置冒充 Wiki 参数。
7. API `release_date` 与官方时间线可能语义不同（如 Type 69-IIa），两者分开保存，不合并成一个“发布日期”。
8. 当前 2.62 是开发线；页面不把它当正式发布版本。

## 10. 子代理执行情况

| 任务 | 状态 | 实际产物 |
|---|---|---|
| 仓库/API/Extractor 审计 | 完成 | `research/agents/extractor-audit/REPORT.md` 及字段映射/回放审计 JSON |
| Datamine 版本/Commit/路径迁移审计 | 完成 | `research/agents/datamine-index/REPORT.md`、完整 tag/commit 索引、路径迁移证据 |
| 依赖关系研究 | 完成（索引/规则），共享文件 diff 未完成 | `research/agents/dependency-audit/REPORT.md`、`reference-rules.json`、4 个 sample graph、引用与路径探针 |
| Diff/格式兼容原型 | 完成 | `research/agents/diff-audit/REPORT.md`、15 个 fixture、真实样本噪声统计 |
| 飞行模型共享历史 | 完成（当前引用映射） | 42 个路径、464 commit、20,385 raw、11,832 substantive、38 台载具、176 commit 组 |
| 共享武器当前值/历史 | 完成 | 84 台当前值、818 引用、797 文件记录、18,124 字段；186 个武器文件历史、2,292 路径-commit 行、167,890 raw、36,596 重要变化 |
| 主流程（直接配置采集/标准层/网站） | 完成 | 84 台、72,318 原始、23,545 标准化（另有共享层） |

## 11. 尚未完成与下一步

1. 完成武器/弹药、传感器、DM 映射等其余共享文件的逐 commit 历史 diff，并把共享变化按**历史引用**归因到载具，而不是按当前引用回填；目前只有飞行模型层完成。
2. 处理依赖文件重命名边界（lang、hotkeys、templates、metaparts、RWR 传感器替换），合并旧路径与新路径的历史。
3. 将共享武器/传感器变化接入载具时间线与共享配置区；飞行模型已接入。
4. 对早期扁平记录列表增加更强的分组重建；当前保留证据但不强行配对。
5. 将标准化层中 874 条未分类字段继续做字段语义映射；未知字段继续保留。
6. 对 46 个缺失 blob 做逐条路径迁移核对；不得用相邻版本值填补。

## 12. 复现命令

```bash
node scripts/history/fetch-commits.mjs          # 84 个载具路径的完整分页历史
node scripts/history/fetch-blobs.mjs            # 按 commit 下载原始 blob
node scripts/history/extract-direct-global.mjs  # 递归全字段 diff → raw JSONL
node scripts/history/build-standard.mjs         # 去噪/分类/翻译 → public/data/history
node scripts/history/merge-shared-flightmodels.mjs
node scripts/history/build-field-inventory.mjs  # 3,582 个字段身份，6 批输入
# 生成 data/history/field-glossary/output/chunk-01..06.json 后：
node scripts/history/merge-field-glossary.mjs
node scripts/history/apply-field-glossary.mjs   # 套用字段词表到 36,991 条变化
node scripts/history/derive-reload-chain.mjs    # 补 99A 2.53 基础装填→车辆覆盖链
node scripts/history/build-version-index-full.mjs
node scripts/history/build-history-coverage.mjs
node scripts/history/resolve-dependencies.mjs
```

离线数据不参与 Cloudflare Pages 构建；部署只读取已生成的静态 JSON。


## 13. 官方更新同名误匹配修正

官方 changelog 按型号名匹配，J-35 曾误带入 2025-11-11 瑞典 Saab J-35 的“飞行员弹射系统”更新；Mi-35M 也曾带入 2022–2024 年其它国家 Mi-35M 的条目。现已在数据层删除所有早于载具时间线日期的官方更新，并在档案渲染层和验收测试中加入同一日期护栏。后续新增歼-20 等型号时，即使外国同名载具存在旧更新，也不会被归入中系载具。
