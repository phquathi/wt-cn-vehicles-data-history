# 战争雷霆 · 中系载具发布时间线

> WAR THUNDER / CHINA VEHICLE RELEASE TIMELINE

非官方玩家资料站。以 `data/wt_china_vehicle_timeline.md` 为发布时间线的唯一维护来源，展示 2022-06-15 起中系载具的版本、活动、礼包、联队与开发服发布记录；每台载具另有基于官方 Wiki 当前参数快照、官方大版本更新日志，以及 War Thunder Vehicles API / War Thunder Datamine 公开历史的独立档案页。

本站不是 Gaijin Entertainment 官方网站，不提供登录、账号收集、商店交易或游戏启动。页面只呈现发布事实、官方参数原文、数据来源原文与引用来源，不生成强度、历史意义或平衡性评价，也不虚构性能数据、历史日期或 BR。

---

## 1. 功能概览

- **发布时间线**：按日期、版本归并节点；节点内按陆战 / 空战 / 直升机分组；独立活动、商店公告、战斗通行证与开发服单独成节点，不并入版本首发日。
- **默认高阶口径**：Rank VII 及以上（可调最低 Rank）。Rank 未标注的开发服记录保留，并标注「等级待确认」，不推断数值。
- **筛选**：范围、最低 Rank、类别、获取方式、年份、状态、型号/版本搜索、时间排序，可任意组合。
- **URL 状态**：筛选写入 query，支持分享、刷新保留、浏览器前进/后退。
- **全部载具**：84 条记录的完整索引表，不受上方筛选影响；表内型号可直接进入档案。
- **载具档案**：每台载具拥有独立静态页面 `/vehicle/<id>/`，点击时间线图片、型号或表格型号进入。页面展示官方 Wiki 的身份信息、Rank、AB/RB/SB 战斗评分、生存/机动/观瞄/武器/经济参数、弹药表，以及官方大版本更新日志中与本载具相关的条目。不提供主观强度评分。
- **参数折叠**：Wiki 参数区默认折叠，读者点击“展开全部 Wiki 参数”后再加载可见内容；没有 Wiki 参数的开发服载具会自动展开缺失说明。折叠不改变 DOM 中的事实数据，也不影响搜索/测试选择器。
- **参数中文化**：参数标签、单位、特性、武器名称、弹药类型、炮塔/观瞄/经济字段均按军事术语表翻译为简体中文；载具型号、弹药代号等专有名词保留原文，悬停可查看英文原标签。
- **变更双语**：每条官方更新日志同时展示**官方英文原文**与**简体中文译文**；译文以辅助阅读为目的，技术含义以英文原文为准。
- **版本变更时间线**：详情页将官方更新日志、API 字段变化与 Datamine 客户端配置合并为一个“版本变更时间线”，按事件日期由新到旧排列。左侧固定日期栏列出日期、版本与官方/字段/配置条数，点击可快速定位；桌面为粘性左侧时间线，移动端变为横向日期条。时间线顶部提供搜索（版本/字段/变化/解读/来源）、显示范围（默认“重要数据”，隐藏特效/声音/模型外观/未分类，可切“全部数据”）、类型筛选（官方/字段/客户端配置）与配置通道筛选（正式服/开发服/跨渠道），无匹配日期自动隐藏。每条记录保留来源 URL、游戏版本、Commit SHA（仅 Datamine）、原始字段、旧值/新值，并按保守规则标绿“增强”、标红“削弱”，无法判断的保持中性。客户端版本、Git 提交日期、正式发布日期分开展示，不互相替代。
- **Datamine 全字段配置历史**：84/84 台载具已映射到实际客户端配置文件；3,118 个路径变更 commit 经递归 JSON diff 得到 72,318 条原始字段变化。标准化层保留同频道变化 23,545 条，另有 42 个共享飞行模型路径的 11,832 条实质变化；按装甲、武器、传感器、机动、飞行模型、改装件分类。格式迁移、数组重排、空容器表示等噪声在展示层抑制，但原始层保留。完整覆盖与限制见 [DATA_AUDIT.md](./DATA_AUDIT.md)。
- **旧/新双栏与字段级 AI 解读**：每条配置变化把旧值、新值、变化量分栏展示；旧值红色浅底、新值绿色/蓝色浅底，新增/移除/类型变化有独立标签。解释采用**字段词表缓存**：先将全部变化归一化为 3,582 个字段身份（`root|leaf`，数组下标归一化），分 6 批、每批 597 个生成一次中文解释，缓存为 `field-glossary.json`；36,991 条具体变化只套用“是什么 / 本次变化 / 通常影响”模板，不再逐条调用模型。解释带高/中/低置信标记，未知字段明确保守说明。
- **显式派生链**：99A 2.53.0.39 的 `7.1 s → 7.0 s` 来自共享武器文件，`7.0 s → 6.7 s` 来自同更新的车辆 `shotFreq: 0.15` 覆盖；2024-09-10 模型更新附近另有“移除炮盾装甲合计 100 mm → 0 mm”。两处都标“派生对比 / 跨渠道对比”，附来源，不伪装成连续正式服序列。
- **共享武器文件**：84/84 台载具都展示当前引用的共享武器文件重要值，包括装填、弹种、导弹最大过载、最大/末速、射程、战斗部、制导字段；另有 186 个武器文件的同频道重要历史变化接入时间线（标“共享武器”）。当前值卡与历史变化分开，避免把“当前文件值”冒充成某次改动。
- **数据来源**：官方资料入口、源文档说明、按年份实时统计、JSON / Markdown 下载、完整免责声明。
- **官方素材本地化**：82 台已发布载具的官方 Wiki 渲染图 + VN20 官方开发日志首屏图，全部下载到 `public/assets/` 并由本站托管，不热链官网；J-35 / J-15 暂无对应官方图，使用统一深灰占位。
- **开发期文案编辑**：页面所有静态文案与标签集中在 `content/site-copy.json`；开发模式下双击任意文案进入 Markdown 编辑器，保存直接写入本地文件并刷新。生产构建不包含编辑器与保存接口。
- **无障碍**：语义结构、表单 label、可见焦点、键盘可操作、`prefers-reduced-motion`、无外部字体与跟踪脚本。
- **无 JS 回退**：生产构建的 CSS 仍会加载；`<noscript>` 提供解析后 JSON 与原始 Markdown 下载入口。

## 2. 技术栈与目录

Vite + TypeScript + 原生 DOM + 原生 CSS。运行时零第三方依赖；`marked` 仅在构建时解析 Markdown。文案编辑器使用原生 `<dialog>` 与自定义安全 Markdown 渲染器，仅在开发模式加载。

```text
.
├─ content/
│  └─ site-copy.json                  # 所有页面文案与标签（可双击编辑 / 保存）
├─ data/
│  ├─ wt_china_vehicle_timeline.md    # 唯一数据维护来源
│  ├─ media.json                      # 官方素材清单（82 台 + Hero）
│  ├─ change-translations.json        # 228 条官方更新日志中文译文
│  └─ history-coverage.json           # 历史数据覆盖率与限制报告
├─ data/history/                      # 离线归档：版本/Commit/原始 JSONL/依赖索引
├─ DATA_AUDIT.md                      # 实际覆盖、失败与未完成项审计
├─ scripts/history/                   # 完整 commit/blob/diff/standard 采集脚本
├─ scripts/
│  ├─ parse-timeline.mjs              # Markdown AST 解析 + 校验 + 生成 JSON
│  └─ build-vehicle-pages.mjs         # 生成 84 个 /vehicle/<id>/ 静态壳页与标题
├─ src/
│  ├─ main.ts                         # 时间线渲染、筛选、URL 状态、导航
│  ├─ detail.ts                       # 载具档案：折叠参数、历史版本、变更、静态路由入口
│  ├─ dossier.css                     # 档案页样式（按路由懒加载）
│  ├─ i18n.ts                         # Wiki 参数标签/单位/弹药术语中文映射
│  ├─ dom.ts                          # 安全 DOM 构造与文案辅助
│  ├─ copy.ts                         # 文案读取与占位符替换
│  ├─ markdown.ts                     # 安全 Markdown 子集渲染
│  ├─ editor.ts                       # 开发期文案编辑器（动态加载）
│  ├─ editor.css                      # 编辑器样式（不进入生产包）
│  ├─ styles.css                      # 官网实测视觉体系
│  ├─ types.ts                        # 数据类型
│  └─ generated/timeline.json         # 构建生成，勿手改（gitignore）
├─ public/
│  ├─ _headers                        # Cloudflare Pages 安全头与缓存
│  ├─ favicon.svg                     # 本站自绘标识
│  ├─ assets/vehicles/                # 82 张官方载具 WebP（384×192）
│  ├─ assets/hero/                    # VN20 官方首屏图（1920×1080）
│  └─ data/
│     ├─ timeline.json                # 构建生成（gitignore）
│     ├─ source.md                    # 构建生成（gitignore）
│     ├─ history-coverage.json        # 历史覆盖率（静态）
│     ├─ history/                      # 84 台标准化客户端配置历史
│     └─ vehicles/                    # 84 个 Wiki 参数/变更/历史档案 JSON
├─ index.html
├─ package.json
├─ package-lock.json
├─ tsconfig.json
├─ vite.config.ts                     # 文案保存中间件 + 档案路由 + Hero preload
├─ DESIGN_REFERENCE.md                # 官网视觉实测记录
└─ tests/
   ├─ package.json                    # 仅测试用的 playwright-core
   ├─ check.mjs                       # 生产构建验收（77 项）
   └─ editor-check.mjs                # 开发期编辑器验收（17 项）
```

> 项目根目录的 `wt_china_vehicle_timeline.md` 是需求方提供的原始输入快照，不参与构建；构建、校验与页面数据全部读取 `data/wt_china_vehicle_timeline.md`。修改数据时只改 `data/` 下的文件。

## 3. 本地运行

要求 Node.js **20.19+ 或 22.12+**（建议 22 LTS）。Cloudflare Pages 建议显式设置 `NODE_VERSION=22`。

```bash
npm ci            # 按 package-lock.json 安装
npm run dev       # 先生成数据，再启动 Vite 开发服务器
npm run build     # 解析校验 -> tsc --noEmit -> vite build -> 生成 84 个档案页
npm run preview   # 预览 dist/（先执行 build）
```

辅助命令：

```bash
npm run data        # 只解析、校验并生成 JSON
npm run data:check  # 只校验，不写文件，打印统计
npm run typecheck   # tsc --noEmit
```

构建管线：

1. `scripts/parse-timeline.mjs` 用 `marked.lexer()` 读取 Markdown AST；
2. 只解析「大版本索引」「载具发布记录」两个表格，并读取说明列表与「官方资料入口」，统计表只用于交叉校验，**不会混入载具记录**；
3. 校验通过后写入 `src/generated/timeline.json`、`public/data/timeline.json`、`public/data/source.md`；
4. `tsc --noEmit` 类型检查；
5. `vite build` 输出 `dist/`；
6. `scripts/build-vehicle-pages.mjs` 按载具列表生成 84 个 `dist/vehicle/<id>/index.html`，为每页写入独立标题、描述、canonical 与本地载具图 preload。

### 3.1 开发期文案编辑（双击 Markdown）

```bash
npm run dev
# 打开 http://127.0.0.1:5173/
```

- 页面右下角出现 **文案审核 / DEV** 徽标：点击可打开全部文案清单（支持搜索），也可以直接双击页面上的标题、说明、标签、表头、按钮、页脚等文案进入编辑。
- 编辑器左侧是 Markdown，右侧实时预览；支持 `**粗体**`、`*斜体*`、`` `行内代码` ``、`[链接](https://...)`、换行。`Ctrl/Cmd+Enter` 保存。下拉选项等无法承载 HTML 的位置按纯文本投影显示。
- 保存会 `POST /__copy/save`，由 `vite.config.ts` 中仅 `serve` 模式注册的中间件写入 **`content/site-copy.json`**；随后刷新页面，Markdown 立即生效。
- 保存接口只监听本机回环地址、只接受 POST、只允许已有 key、单值上限 20,000 字符；`vite build` / `vite preview` 不注册该接口。
- 文案值里的 `{total}`、`{date}`、`{visible}` 等是模板占位符，修改时请保留，除非有意改变文案结构。
- 文案覆盖页面静态文字与标签；**载具名称、日期、Rank、获取方式等事实数据**仍以 `data/wt_china_vehicle_timeline.md` 为唯一来源，不通过文案编辑器改写，避免出现两份事实数据。
- `content/site-copy.json` 是生产构建的一部分，保存后的文案会随下次构建发布；删除某个 key 会导致页面显示「缺少文案」占位并在开发控制台告警。

### 3.2 载具档案路由

- 时间线的载具图片、型号和全部载具表中的型号都链接到 `/vehicle/<id>/`；整行空白区域也可点击进入（链接和按钮除外）。例如 `http://127.0.0.1:5173/vehicle/2.17-ztz99a/`。
- 生产构建会为 84 台载具各生成一个静态 `index.html` 壳页；页面加载后从同源 `/data/vehicles/<id>.json` 读取参数与变更，不请求 War Thunder Wiki 或其他外部域名。
- 开发模式由 `vite.config.ts` 的 `vehicleRoutePlugin` 把 `/vehicle/<id>/` 重写到 SPA 入口，因此 `npm run dev` 也可以直接打开档案 URL。
- 档案页使用与主站相同的顶栏、页脚和文案系统；开发模式同样可以双击 `全部参数`、`返回时间线`、`官方参数变更` 等文案进行编辑。
- 档案页只呈现官方 Wiki 参数快照、官方更新日志原文与公开数据仓库的字段快照，不添加主观评分、强度结论或推荐。
- Wiki 参数区默认折叠；点击“展开全部 Wiki 参数”后显示。没有 Wiki 参数的开发服载具会自动展开缺失说明。
- “版本变更时间线”把官方更新日志与 API/Datamine 的标准化字段变化按事件日期合并，默认由新到旧。每条变化保留来源 URL、客户端版本、所属大版本、Git Commit SHA/提交日期（仅 Datamine）、原始字段路径和旧/新值；增强为绿色、削弱为红色，无法判断的保持中性。左侧日期栏可快速定位；方向判断是本站规则，不是官方结论。
- Wiki 参数标签、单位、特性、武器名与弹药类型已中文化；英文原标签保留在 `title` 悬停提示中。原始英文标签、型号和代号仍在档案 JSON 中，避免翻译损失技术信息。
- 每条更新日志显示“官方原文”与“中文译文”两段；中文译文为辅助翻译，官方英文原文为准。

## 4. 数据维护

### 4.1 唯一来源与解析范围

编辑 `data/wt_china_vehicle_timeline.md`。解析器只接受以下结构：

- 二级标题 `## 大版本索引` 后的 5 列表格；
- 二级标题 `## 载具发布记录` 后的 11 列表格；
- 开头的说明列表（数据截止、日期字段、Rank 口径等）；
- `## 官方资料入口` 列表（渲染为来源页链接）。

「统计（由上表计算）」「非独立载具记录」不会进入 `vehicles` 数组。统计表用于构建期一致性校验，非独立载具表（例如 Wing Loong I）永远不会出现在页面中。

### 4.2 载具表字段

| 列 | 允许值 / 规则 |
|---|---|
| 日期 | `YYYY-MM-DD`，按日历日期处理，不做时区换算 |
| 版本 | 必须存在于「大版本索引」 |
| 载具 | 原始型号名；同一版本内不可重复 |
| 类别 | `陆战` / `空战` / `直升机` |
| 类型 | 原文展示，例如 `主战坦克`、`战斗机` |
| Rank | 罗马数字 `I`–`X` 或 `—`；`—` 会渲染为 `Rank —` + 「等级待确认」 |
| 获取方式 | `研发` / `金币` / `礼包` / `联队` / `活动` / `战斗通行证`，可带限定词，例如 `研发（暂定）`、`礼包（开发服）`；限定词原样展示，筛选按基础方式归类 |
| 日期类型 | `正式大版本` / `独立更新` / `商店公告` / `活动开启` / `赛季开启` / `开发服开放` |
| 状态 | `已上线` / `活动结束` / `活动进行中` / `开发服` |
| 活动截止 | `YYYY-MM-DD` 或 `—` |
| 官方来源 | 1–N 个 Markdown 链接，全部保留，必须 http/https |

约束：

- 标记为 `正式大版本` 的记录，其日期必须等于版本索引中该版本的上线日；任何独立活动 / 商店公告 / 通行证必须使用对应日期类型并保留自己的日期。
- `开发服开放` 记录必须对应开发服版本，状态必须为 `开发服`。
- ID 由 `版本号 + 型号 slug` 生成（例如 `2.17-ztz99a`），必须唯一。
- 排序按 ISO 日期 → 版本索引顺序 → 源文档行号稳定执行。

### 4.3 构建期校验

`npm run build` 会在以下情况直接失败：

- 缺少指定章节、表头被改动、单元格数量不符；
- 日期不是合法日历日期；
- 类别、状态、日期类型、获取方式出现未知枚举；
- 版本不存在、重复版本、重复 ID、同版本重名载具；
- 来源链接非法或缺失；
- 正式大版本日期与版本索引不一致，开发服记录状态不匹配；
- 解析结果与文档自己的「统计」表、摘要行（记录数 / 开发服 / 活动进行中 / 其余数量）不一致；
- `data/media.json` 的 key 不存在、`src` 不是 `/assets/`、本地文件不存在、缺少授权或来源页。

因此新增/删除记录后，必须同步更新「统计（由上表计算）」表格和摘要行；构建失败信息会指出具体行与期望值。UI 中的数量、年份、统计表全部来自解析结果，没有任何硬编码。

### 4.4 幽灵 35（2.63）正式上线后的更新步骤

当前 2.63 仅为开发服开放（2026-12-04），VN20 / J-35 / J-15 三条记录不应被当作正式上线：

1. 从官方更新日志确认 2.63 的正式上线日期，更新「大版本索引」2.63 行：日期、`正式服上线`、官方版本链接；
2. 更新三条载具记录的日期、`正式大版本`、`已上线`、活动截止 `—`；
3. 仅当官方 Wiki 明确给出 Rank 时填写罗马数字；仍未知则保留 `—`，站点继续显示「等级待确认」；
4. 仅当正式公告确认获取方式后，才移除 `（暂定）` / `（开发服）` 限定词；
5. 更新「统计」表 2026 行、摘要行、数据截止日期；若新增记录同时更新总计；
6. 运行：

   ```bash
   npm run data:check
   npm run build
   cd tests && node check.mjs
   ```

> 不要提前把开发服开放日改成正式上线日；不要把 2026-12-04 当作幽灵 35 正式服上线日期。

### 4.5 新增载具 / 版本

1. 如有新版本，先在「大版本索引」加一行（版本、英文名、日期、日期类型、官方来源）；
2. 在「载具发布记录」加行，日期类型与状态按事实填写；
3. 同步更新统计表和摘要；
4. `npm run build` 会自动生成稳定的 ID 与排序，无需手写 JSON。

### 4.6 历史版本数据（War Thunder Vehicles API + Datamine）

数据已离线抓取并固化到：

- `public/data/history/<id>.json`：84 台载具的标准化直接客户端配置历史；
- `public/data/vehicles/<id>.json` 的 `history`：API 历史快照 + 官方更新时间线；
- `data/history/raw/*.jsonl`：原始全字段变更层（72,318 条，未做展示过滤）；
- `data/history/version-index-full.json`、`commit-index-full.jsonl`：完整版本/Commit 索引；
- `data/history/dependencies/`：历史引用、当前路径解析和反向索引；
- `data/history/shared/weapons-current/`：84 台载具当前引用的共享武器重要值；
- `data/history/shared/weapons/`：186 个共享武器文件的同频道重要历史变化。
- `data/history/field-glossary/glossary.json`：3,582 个字段身份的一次性解释缓存；`public/data/history/field-glossary.json` 为公开副本；
- `data/history/derived/`：明确标注的派生链（如 99A 2.53.0.39 的基础武器装填 → 车辆覆盖装填）。

**Cloudflare Pages 构建只读取已生成的静态 JSON，不克隆 Datamine、不请求 API、不依赖实时第三方服务。**

| 项目 | 实际结果 |
|---|---|
| 载具直接配置覆盖 | **84 / 84**；3,118 个按路径变更 commit；46 个缺失 blob；0 解析失败 |
| 原始字段变化 | **72,318**；其中同频道 25,918、跨频道 46,400；未分类 2,950 |
| 标准化配置变化 | **23,545** 条直接配置；另有 **11,832** 条共享飞行模型实质变化；1,181 个直接 commit 组 + 176 个共享 commit 组；格式迁移/数组重排/空容器在展示层抑制但原始层保留 |
| Datamine 版本索引 | 2,695 个 dated tag（2.17.0.8–2.62.0.33）；release 2,480、dev 215 |
| API 映射 | 80 / 84 台；537 个 `vehicleold` 客户端版本；2.17–2.25 无 API 快照 |
| API 无记录 | T-34-85 (TPO-50)、VN20、J-35、J-15；其中 3 台开发服载具已有 Datamine 直接配置 |
| 依赖索引 | 2,333 个唯一引用；2,274 个解析到当前路径；54 个未解析 |
| 共享飞行模型 | 42 个路径 / 464 commit / 20,385 raw / 11,832 substantive；38 台载具、176 个 commit 组；按当前引用映射归属并明确标注 |
| 共享武器当前值 | 84 / 84 台；818 个共享引用、797 个文件记录、18,124 个重要字段（装填、弹种、导弹过载/射程/速度/战斗部、雷达等） |
| 共享武器历史 | 186 个主武器文件 + PL-12/PL-12A 专项；485 个路径-commit 组、19,461 条重要同频道变化；52 台载具；映射为当前引用，非历史归属证明 |

完整覆盖、失败和未完成项见 [DATA_AUDIT.md](./DATA_AUDIT.md)。

API 路由与模型（来自实际仓库 `routes/vehiclesId.js`、`models/models.js` 和 Swagger）：

```text
GET /api/vehicles?country=china&limit=200&page=N
GET /api/vehicles/{identifier}
GET /api/vehicles/{identifier}?version={version}
```

- `Vehicle` 是当前版本，`VehicleOld` 是历史版本（表名 `vehicleold`）；`versions` 由历史版本号 + 当前版本号组成。
- API **不返回快照时间，也不返回 Commit SHA**；本站把 `snapshotDate` 写为 `null`，不把大版本上线日伪装成快照日期。
- `release_date` 是 API 自己的字段，单独保存为 `apiReleaseDate`，不用于填补历史参数。

Datamine 文件与 Git 历史：

```text
aces.vromfs.bin_u/gamedata/units/tankmodels/<unit>.blkx   # 地面/直升机
aces.vromfs.bin_u/gamedata/flightmodels/<unit>.blkx       # 空战
```

- `.blkx` 在仓库中是可解析 JSON；按完整 Git 文件历史分页读取每个路径变更 commit，而不是只取大版本。
- 每台载具的当前主路径在 2.17–2.62 窗口稳定；文件历史不跟随重命名，因此依赖文件迁移会单独记录为缺口。
- 旧提交的根 `version` 文件可能不存在；此时 `gameVersion` 来自提交信息（如 `2.17.0.187`），并在数据中标注 `gameVersionSource: "commit-message"`，不推测发布日期。
- 每个原始变化保留 `commitSha`、`parentCommitSha`、`previousCommitSha`、`commitDate`、文件 URL 和字段路径；没有把 commit 日期当发布日。

日期类型严格分开：

| 字段 | 含义 |
|---|---|
| `official.devFirstAppearance` | 开发服首次出现，仅当时间线日期类型为“开发服开放” |
| `official.releaseDate` | 正式服发布日期，仅当时间线日期类型为“正式大版本” |
| `official.eventOpenDate` | 活动/赛季开放日期 |
| `official.apiReleaseDate` | API `release_date` 字段，独立保留 |
| `snapshotDate` | API 快照时间；API 未提供，固定为 `null` |
| `commitDate` | Datamine Git 提交日期，不是游戏发布日期 |
| `clientDataDate` | 客户端数据变更日期；当前没有可靠 API 时间戳，固定为 `null` |
| `officialUpdateDate` | 变化所属大版本的上线日；明确标注“所属大版本”，不是快照日期 |

日期分组与排序：

- 官方更新日志不再单独放在底部，而是与 API/Datamine 字段变化按日期并入同一条时间线；
- 官方更新日志使用官方发布日期；
- API 字段变化使用所属大版本正式上线日（页面标“所属大版本”，因为 API 不提供快照时间）；
- Datamine 字段变化使用 Git 提交日期（页面标“Git 提交”）；
- Datamine 客户端配置按 commit 日期分组（页面标“客户端配置”/正式服或开发服），左侧同时给出配置条数；
- 无日期的记录排最后并标“日期未知”；
- 整页按日期**由新到旧**排列；左侧日期栏列出日期、版本、官方/字段/配置条数，点击直接跳到对应日期组。桌面为粘性左栏，移动端变为横向日期条。

数据分层与比较规则：

- **原始层** `data/history/raw/*.jsonl`：递归比较全部字段，保留 null/false/0/空容器、未知字段、格式迁移、数组重排、源码 URL 和 SHA；不使用展示白名单。
- **标准层** `public/data/history/*.json`：只保留同频道连续变化；跨渠道差异作为 `transitions` 单独汇总，不当作正式服连续调整；格式迁移、数组重排、浮点噪声与空容器在展示层抑制但计数保留。
- **AI 字段词表**：`data/history/field-glossary/glossary.json` / `public/data/history/field-glossary.json`。3,582 个字段身份由 6 个批次一次性生成，覆盖全部 36,991 条展示变化（19,160 高置信、17,600 中置信、228 低置信，0 回退）。字段含义只生成一次；每条具体变化仅生成“本次由 X 变为 Y、变化量”这一句，不逐条调用模型。未知字段使用保守说明，不编造影响。
- 早期 BLKX 是递归的“单键对象数组”；解析器递归合并，重复键转数组，空 map `[]` 与对象 `{}` 区分。
- 对象递归比较；数组使用内容哈希 + LCS + 唯一 identity 匹配，**不无条件排序**；纯重排单独标记。
- 字段重命名不做模糊应用；不跨 API/Datamine 比较；未知字段标 `unclassified`，不丢弃。
- 增强/削弱只对已识别方向的数值字段做保守判断；其余为中性/未知。颜色：装甲变厚、速度/动力提高等标为增强（绿）；装甲变薄、关键数值降低等标为削弱（红）；页面明示“自动方向判断，非官方结论”。

回归检查见 `tests/check.mjs` 的“Historical versions”组；它验证折叠、默认关闭、API/Datamine 来源链接、Commit SHA、2.17 覆盖标记和 `snapshotDate: null`，而不是只看渲染文本。

### 4.7 官方素材与图片清单

当前已按项目所有者授权，从官方 Wiki 载具页与官方开发日志下载并本地化：

- **82 张载具图**：`public/assets/vehicles/`，官方 512×256 透明渲染图，统一处理为 384×192 WebP（约 1.1 MB，平均 14 KB）；
- **1 张首屏图**：`public/assets/hero/`，VN20 官方开发日志渲染图，1920×1080 WebP；
- **J-35 / J-15**：开发服阶段没有可确认型号对应的官方图，页面使用统一深灰占位，不拿相似飞机冒充。

`data/media.json` 结构：

```json
{
  "hero": {
    "src": "/assets/hero/vn20-<hash>.webp",
    "width": 1920,
    "height": 1080,
    "alt": "VN20 官方开发日志渲染图",
    "license": "War Thunder 官方公开素材，版权归 Gaijin Entertainment；依项目所有者授权本地使用",
    "sourcePage": "https://warthunder.com/en/news/10346-development-vn20-a-big-plus-en"
  },
  "items": {
    "2.17-ztz99a": {
      "src": "/assets/vehicles/2.17-ztz99a-<hash>.webp",
      "width": 384,
      "height": 192,
      "alt": "ZTZ99A 官方载具图",
      "license": "War Thunder 官方公开素材，版权归 Gaijin Entertainment；依项目所有者授权本地使用",
      "sourcePage": "https://wiki.warthunder.com/unit/cn_ztz_99a"
    }
  }
}
```

规则：

- 图片一律下载到本站 `public/assets/`，**禁止热链官网**、禁止猜测 CDN 地址、禁止使用与型号不符的图片；
- 文件名带内容 hash，配合 `_headers` 的 `/assets/*` immutable 缓存；替换图片时请同时改 hash 文件名并更新 `media.json`；
- 构建会校验 key 对应真实记录、`src` 为 `/assets/` 本地路径、文件真实存在、尺寸为正整数、`alt` / `license` / `sourcePage` 完整；
- 载具图按 2:1 容器显示（桌面 180×90，移动端 104×58）；缺图回退为统一深灰方块；
- 新增素材时可将官方渲染图裁切/缩放为 WebP（建议 384×192，2x 显示）；来源页与授权说明必须写清楚。

### 4.8 载具档案数据（官方 Wiki + 官方更新日志）

档案数据位于 `public/data/vehicles/`：

- `<id>.json`：84 台载具的档案，包含身份、Wiki 参数分区、RB/AB 值、弹药表、官方更新日志条目（`text` 英文原文 + `textZh` 中文译文）、`history`（API/Datamine 快照与字段变化）、来源 URL 与抓取日期；
- `index.json`：84 台载具的紧凑索引与是否有 Wiki 参数、变更条数；
- `data/change-translations.json`：228 条唯一官方日志的中文译文源文件，重新生成档案时写入 `textZh`。

来源与范围：

| 数据 | 来源 | 覆盖 |
|---|---|---|
| 载具参数 | `https://wiki.warthunder.com/unit/<unitId>` 当前页面 | 81 / 84；J-35、J-15、VN20 处于 2.63 开发服阶段，Wiki 尚无页面 |
| 官方更新日志 | 2.17–2.61 共 23 个正式大版本官方 changelog | 约 350 条提及中系载具的条目；不含日常热修与微更新 |
| 历史参数快照 | War Thunder Vehicles API + Datamine 直接配置 | API 80 台 / 537 个版本；Datamine 84 台 / 3,118 个路径 commit / 72,318 条原始变化 |
| 参数版本 | Wiki 页面 Settings 中的游戏数据版本 | 当前多为 `2.61.0.55` |
| 图片与授权 | `data/media.json` | 82 张载具图 + 1 张 Hero；每项含 `sourcePage` / `license` |

参数解析保留 Wiki 原始英文标签、RB/AB 与基础/完全体差异、合并表头和弹药表；中文层在渲染时按 `src/i18n.ts` 的军事术语表翻译标签、单位、特性、武器名称与弹药类型，载具型号/弹药代号保留原文。变更条目保留官方英文原文，同时附简体中文译文：228 条唯一变更均有译文，其中 131 条由并行译者逐条翻译，97 条为前期机器翻译；全部作为辅助翻译标注，不宣称官方中文。**War Thunder Wiki 只提供当前参数快照，不提供逐参数历史版本**，因此当前参数来自 Wiki，字段级历史来自 API/Datamine（见 4.6），官方大版本 changelog 仍作为独立的官方变更记录。不同国家的同名载具（例如 `F-5E (Germany)`）会通过国家标题与括号限定词排除。

构建期 `scripts/build-vehicle-pages.mjs` 会验证 84 个 JSON 均存在，再生成 84 个静态壳页；缺少任一档案会直接失败，避免部署出空链接。

## 5. Cloudflare Pages 部署

项目是纯静态产物，不需要 Workers、KV、D1、R2、Pages Functions、数据库、API 密钥或环境变量。构建会生成主站、84 个 `/vehicle/<id>/` 档案页、84 个参数/变更/历史档案 JSON、历史覆盖率 JSON 与全部本地图片；不会在 CI 中克隆 Datamine 或请求 API。

### 5.1 Git 连接部署（推荐）

1. 将仓库推送到 GitHub / GitLab；
2. Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git；
3. 选择仓库，配置：
   - **Framework preset**：`Vite`（或 `None`）
   - **Root directory**：仓库根目录（留空）
   - **Build command**：`npm run build`
   - **Build output directory**：`dist`
   - **Environment variable**：`NODE_VERSION=22`（Vite 7 需要 Node 20.19+ / 22.12+）
4. 保存并部署。`public/_headers` 会被复制到 `dist/_headers`，由 Pages 自动应用安全头与缓存策略；
5. 绑定自定义域名（可选）。

参考：<https://developers.cloudflare.com/pages/framework-guides/deploy-anything/>

### 5.2 本地构建后直接上传

```bash
npm ci
npm run build
npx wrangler pages deploy dist --project-name <your-pages-project>
```

- 首次使用需 `npx wrangler login` 或提供 `CLOUDFLARE_API_TOKEN`；不要把令牌写入仓库；
- 也可以在 Pages 控制台创建 Direct Upload 项目后上传 `dist/`；
- 本项目**尚未部署**，没有公网地址。只有实际执行部署并成功后，才能对外报告 URL。

### 5.3 缓存与安全头

`public/_headers`：

- `/*`：CSP（`default-src 'self'`，禁止内联脚本/样式）、`X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY`、`Referrer-Policy`、`Permissions-Policy`、HSTS；
- `/assets/*`：`max-age=31536000, immutable`（Vite 带 hash 资源，以及带内容 hash 的官方图片）；
- `/vehicle/*`：档案静态壳页，`max-age=0, must-revalidate`；
- `/` 与 `/index.html`：`max-age=0, must-revalidate`；
- `/data/*`：`max-age=3600`；
- 没有 SPA 重写规则，所有路径与真实文件一致。

部署后可自检：

```bash
curl -I https://<your-domain>/
curl -I https://<your-domain>/assets/<hashed-file>.js
curl -s https://<your-domain>/data/timeline.json | head
curl -I https://<your-domain>/vehicle/2.17-ztz99a/
```

## 6. 浏览器验收测试

`tests/check.mjs` 使用 Playwright（`playwright-core`），覆盖 **77 项生产构建检查**；`tests/editor-check.mjs` 覆盖 **17 项开发期文案编辑器检查**。需要本机安装 Edge 或 Chrome；默认使用 `msedge`，可用 `BROWSER_CHANNEL=chrome` 切换。

```bash
npm run build
cd tests
npm ci
node check.mjs          # 生产构建 + 静态托管 + CSP
node editor-check.mjs   # 启动 5174 端口的 dev server，编辑并恢复文案
```

- 若 `http://127.0.0.1:4173/` 没有服务，`check.mjs` 会自动启动 `vite preview`；
- 也可用 `BASE_URL=https://<preview-url>/ node check.mjs` 对已部署预览运行；
- `editor-check.mjs` 会备份并在 `finally` 中恢复 `content/site-copy.json`，不会留下测试文案；
- 截图输出到 `tests/screenshots/`（已 gitignore）。

最近一次运行（2026-12-11，Windows / Edge headless）：

```text
生产构建：77 项通过，0 项失败
文案编辑器：17 项通过，0 项失败
```

覆盖内容：

| 组 | 检查 |
|---|---|
| 构建产物 | hash 资源、`_headers` CSP/缓存、生产包不含编辑器/保存接口、84 个静态档案页、84 个档案 JSON |
| 时间线 | 默认视图、全部范围 84 行、本地载具图、型号档案链接、搜索、移动端无横向溢出、无控制台/外部请求 |
| 载具档案 | 独立标题/H1、参数默认折叠、展开后 5 个参数区、30+ 字段、合并表头弹药表、Wiki 链接、6 条 ZTZ99A 官方条目、行内/区域变更、开发服缺参数说明 |
| 参数/变更翻译 | 参数标签/单位/表头/武器名中文化、每条官方变更同时含英文原文与中文译文、译文可见 |
| 历史版本 | API/Datamine/官方三张覆盖卡、合并日期时间线、左侧日期栏跳转、由新到旧排序、官方与字段变化同组、增强/削弱着色、API 来源 URL、Datamine Commit SHA、2.17 覆盖标记、API 快照无伪造日期/SHA、Datamine 快照有 Git 日期、原始字段与前后值 |
| 客户端配置 | Datamine 配置提交已接入、可展开字段差异、旧/新双栏、变化量与置信标记、字段词表 AI 三行解读、Commit/来源链接、正式服/开发服通道、类别标签；84 台 / 3,118 commit / 72,318 原始 / 23,545 标准化 |
| 时间线筛选 | 默认“重要数据”隐藏特效/声音/模型外观/未分类；搜索版本/字段/变化/解读/来源，类型筛选（官方/字段/客户端配置），配置通道筛选（正式服/开发服/跨渠道），结果计数、无结果状态、日期栏同步隐藏；命中项红框高亮、自动展开配置提交、自动滚动到首个匹配、首个匹配摘要、跳到第一个匹配/重置筛选；99A 2.53 装填链、2024-09-10 装甲削弱、J-10A PL12 共享武器历史可搜索命中 |
| 数据一致性 | 84 条记录、82 张载具图 + 1 张 Hero、图片进入 dist、统计交叉校验、档案索引长度 |
| 文案编辑 | 开发徽标、333 个 key 清单、搜索、双击、预览、保存写文件、刷新生效、未知 key 拒绝、恢复原文、档案页双击编辑 |

> 测试环境中的第三方安全软件可能向页面注入脚本；脚本会忽略这类非本站来源的请求与错误，同时单独断言构建 HTML/CSS 不含外部资源、CSP 下无站点外部请求。站点自身没有任何第三方请求。

## 7. 设计依据与素材

完整实测记录见 [DESIGN_REFERENCE.md](./DESIGN_REFERENCE.md)，包括：

- 访问过的 5 个官方页面与状态码；
- 官网 CSS 变量 `#13191b` / `#263238` / `#31424a` / `#cfd8dc` / `#8da0aa` / `#e53935`；
- 导航 18px 大写、2px 红色下划线、标题 60px、卡片 380×372 / 16:9 图片、1180px 容器；
- 本站采用的系统字体栈、0px 圆角规则，以及 82 张官方载具图 + 1 张首屏图的本地化处理；
- 未打包的官网字体与 Logo；官网 CSS 只在本地 `research/` 做过分析快照。

素材状态：

| 素材 | 状态 |
|---|---|
| 官网 CSS / JS | 仅在本地 `research/` 中做过分析快照，未进入站点产物，已 gitignore |
| Roboto Condensed / Roboto / Skyquake 字体 | 未打包、未下载；使用系统字体回退 |
| War Thunder Logo | 未用作品牌标识；本站使用文字标识 |
| 首屏游戏渲染图 | 已使用 VN20 官方开发日志渲染图，下载到 `public/assets/hero/`，不热链 |
| 载具官方图片 | 已下载 82 台官方 Wiki 渲染图到 `public/assets/vehicles/`；J-35 / J-15 暂无图，统一深灰占位 |
| 载具 BR | 未收录；需另行来源与模式/查询时间，非本次范围 |

> 官方素材版权归 Gaijin Entertainment；本项目按项目所有者授权将公开素材下载到本地使用，未直接外链官网 CDN。若素材权利方提出要求，应移除对应文件并重新构建。

## 8. 已知限制

1. **图片覆盖 82 / 84**：J-35、J-15 处于开发服阶段，未找到可确认型号对应的官方图，因此使用统一深灰占位，不用相似飞机冒充。
2. **Wiki 参数覆盖 81 / 84**：J-35、J-15、VN20 在 2.63 开发服阶段尚无官方 Wiki 载具页，档案页展示发布时间线事实与“参数暂缺”说明，不伪造数值。
3. **参数是当前快照**：Wiki 展示的是 `2.61.0.55` 前后当前值，不代表载具首发时或每个历史版本的数值；Rank 与 BR 也是查阅时档案值。
4. **变更记录范围**：来自 2.17–2.61 的 23 个正式大版本官方 changelog，不包含日常热修/微更新；条目按载具名与关键词关联到参数区域，是定位原文的辅助，不是逐参数官方结论。
5. **中文译文为辅助翻译**：228 条变更均有中文译文（部分由并行译者、部分由机器翻译辅助），参数术语按军事词汇表翻译；技术含义、型号与数值以官方英文原文/Wiki 为准。
6. **文案编辑范围**：所有页面文案与标签可双击编辑；载具名称、日期、Rank、获取方式、Wiki 参数与更新日志原文仍由数据和官方来源驱动，避免双写与事实漂移。
7. **数据截止 2026-12-11**：幽灵 35 仍为开发服状态；正式上线后需按 4.4 更新。
8. **统计表必须同步**：这是构建期强校验，避免出现「记录加了、统计没改」的静默错误。
9. **窄屏全部载具表**：完整 10 列表格在窄屏通过容器内横向滚动查看，页面本身不横向溢出；主时间线在 ≤768px 重排为单列。
10. **`_headers` 仅 Cloudflare Pages 生效**：迁移到其它托管需自行配置等价 CSP 与缓存。
11. **本地 Node 版本**：本次在 Node 26 构建验证；Cloudflare 构建请使用 `NODE_VERSION=22`，`engines` 要求 `^20.19.0 || >=22.12.0`。

## 9. 权利与免责

非官方玩家资料站，与 Gaijin Entertainment / War Thunder 无隶属或授权关系；相关商标及游戏素材权利归其权利人所有。

发布事实与链接来自官方更新日志、官方 Wiki 与官方论坛；载具参数与变更条目来自官方 Wiki 页面及官方 changelog，并在档案页/JSON 中保留来源 URL 与抓取日期。历史快照来自 [War Thunder Vehicles API](https://github.com/Sgambe33/WarThunder-Vehicles-API)（GPL-3.0）与 [War Thunder Datamine](https://github.com/gszabi99/War-Thunder-Datamine)；档案页逐条保留 API 来源 URL、Datamine Commit SHA 与文件链接。本站不提供登录、账号收集、商店交易、游戏启动、广告或跟踪脚本。

