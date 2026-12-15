# 设计参考记录 · War Thunder 官网实测

记录日期：2026-12-11
实测方式：Headless Chromium（Playwright Core + 本机 Edge，1440×900 / 390×844，`locale=zh-CN`）
参考页面与状态码：

| 页面 | URL | 状态 |
|---|---|---|
| 中文新闻列表 | https://warthunder.com/zh/news | 200 |
| 中文更新公告 | https://warthunder.com/zh/game/changelog/ | 200 |
| 英文大版本公告 | https://warthunder.com/en/game/changelog/current/1915 | 200 |
| 英文开发日志（VN20） | https://warthunder.com/en/news/10346-development-vn20-a-big-plus-en | 200 |
| 官方 Wiki 版本档案 | https://wiki.warthunder.com/collections/update | 200 |

截图基准保存在 `research/shots/`（news_zh、changelog_zh、changelog_current、devblog_vn20、wiki_updates 的 desktop/mobile 视图），计算样式原始输出保存在 `research/shots/computed.json`、`probe*.json.txt`。官网 CSS 快照为 `research/index.css`（`assets/index.css?v=eac47561`）与 `research/fonts.css`。

> 说明：本文件只记录可核对的实测参数。本站是非官方玩家资料站，不打包官网 CSS、字体、Logo 或截图；下表数值用于还原视觉语言，而非像素级复制。

---

## 1. 颜色（来自官网 CSS 变量与运行时统计）

官网 `body` 上的真实变量：

```css
--wt-color-navy-30: #90a4ae;
--wt-color-navy-50: #546e7a;
--wt-color-navy-70: #31424a;
--wt-color-navy-80: #263238;
--wt-color-navy-90: #13191b;
--wt-size-widget-border-radius: 0;
--wt-size-widget-border-radius-mobile: 0;
--wt-default-background-color: var(--wt-color-navy-90);
```

| 用途 | 实测值 | 来源 |
|---|---|---|
| 页面背景 | `#13191b` | `html{background-color}`、`body` 背景 |
| 内容/卡片表面 | `#263238`（运行时出现 12–16 次，最高频背景） | `.widget` 计算样式 |
| 分隔线 / 深色描边 | `#31424a` | header 底边 `::after`、输入框边框 |
| 较亮分隔 / hover 底 | `#455a64` | 运行时背景统计 |
| 主文本 | `#cfd8dc` | `body{color}` |
| 次级文本 | `#8da0aa` | 卡片摘要、日期的计算色 |
| 更弱文本 | `#546e7a` / `#90a4ae` | 输入框文字、变量 |
| 强调红（导航/选中/CTA） | `#e53935`（52 处），深红 `#be2828` | CSS 高频色、nav active |
| 链接/引用浅蓝 | `#91bdc5`（正文链接）、`#74 95a1` | 计算色统计 |
| 遮罩 | `rgba(0,0,0,.6)`（header）、`rgba(0,0,0,.5)`（图片标题条） | `.header`、日期条 |
| 开发日志标签 | 琥珀色（截图取样，边框+文字，无填充） | devblog 截图 |

红色只用于：当前导航、选中项、时间节点强调、活动进行中/开发服提示。卡片正文、日期、来源链接均不用红色。

## 2. 字体与字号

官网 `fonts.css` 声明了自有字体：`RobotoCondensed`（400/700）、`Roboto`（400/500/700）、`Skyquake`（自绘符号字体）、`GolosUIWebVF`。**这些字体未随本站打包**（非授权资源）。

实测排版：

| 元素 | 官网值 |
|---|---|
| `body` | `"RobotoCondensed", sans-serif`，24px / 1.2，`#cfd8dc` |
| 顶部主导航 | 18px，`text-transform: uppercase`，行高 1，`#cfd8dc` |
| 导航 hover / active | 文字 `#e53935`，`border-bottom-color:#e53935`（2px 下划线） |
| 页面大标题 `.content__title` | 60px / 700 / 1.17，`#cfd8dc`，下边距 40px |
| 正文栏目 `.content__header` | 宽 1180px 居中，`padding-top:44px`；窄版 940px |
| 面包屑 | 18px，大写，`#cfd8dc` |
| 新闻卡片标题 `.widget__title` | 24px / 400 / 1.17（28.08px） |
| 新闻卡片摘要 | 16px / 18.72px，`#8da0aa` |
| 文章正文 `p` | 22px / 30.8px，`#b0bec5`，段落下边距 20px |
| 文章 h2 | 36px / 700 / 1.17 |
| 文章 h3 | 30px / 400 / 1.17 |

本站字体策略（仅系统字体）：

```css
--font-cond: "Bahnschrift SemiCondensed", "Bahnschrift", "Roboto Condensed",
             "Arial Narrow", "Helvetica Neue", Arial,
             "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif;
--font-body: "Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial,
             "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif;
```

窄体/粗体无衬线用于标题、型号、版本号；中文回退到系统无衬线。数字统一 `font-variant-numeric: tabular-nums`。

## 3. 布局与栅格

| 项目 | 实测值 |
|---|---|
| 桌面容器 | 1180px，1440px 视口下左右各 130px |
| 文章窄栏 | 940px（`x=250`） |
| 导航栏 | 高 180px（顶部态），`padding-top:40px`，背景 `rgba(0,0,0,.6)`，底边 2px `#31424a` |
| 导航内容 | `.header__wrapper` 1180px 居中，高 140px |
| Logo | 164×80，右外边距 40px（本站不使用官方 Logo） |
| 导航项 | 高 140px，水平间距约 30px，`border:2px 0`（上下 2px） |
| 卡片网格 | 3 列 × 380px + 2 × 20px = 1180px |
| 卡片 | 380×372，背景 `#263238`，圆角 0 |
| 卡片内边距 | `0 20px 13px` |
| 卡片图片 | 378×213（≈16:9） |
| 圆形/圆角 | 全站计算样式基本为 0；仅 1 处 3px、1 处 100% |
| 阴影 | 仅浮层使用 `rgba(0,0,0,.6) 0 0 10px`；卡片无投影 |
| 顶部工具条 | 截图量取约 38px 高，纯黑，11–12px 大写小字（该条由 Gaijin 登录组件注入，未能取到计算样式） |
| 移动端 header | `.header-mobile` 高 40px，背景 `#1f2935`；移动端页面标题 18px |

## 4. 控件形态

| 控件 | 官网实测 |
|---|---|
| 按钮 | `min-height:50px`，`padding:5px 20px`，1px 边框，透明底，圆角 0；hover 边框与文字变白 |
| 输入框 | 高 50px，`padding:0 20px`，1px `#31424a` 边框，底色 `#13191b`，文字 `#90a4ae`，focus 边框 `#90a4ae`；官网在此处用了 5px 圆角 |
| 下拉框 | 同上，`appearance:none`，右侧 14×18 箭头，右内边距 50px |
| 标签（Development） | 1px 琥珀色边框、琥珀色文字、直角、无填充 |
| 链接 | 正文链接浅蓝 `#91bdc5`，无下划线；hover 变白 |

本站按验收要求统一 **0px 圆角**（官网输入框的 5px 圆角不复用），所有控件保持 1px 直角边框、透明底、hover 只改变边框/文字颜色。

## 5. 官网没有做、本站也不做的事

- 不复制官网 Logo、字体文件、背景大图、游戏截图、新闻配图，也不热链 `staticfiles.warthunder.com`。
- 不做登录入口、注册按钮、商店、客户端下载、语言切换、社媒图标。
- 不使用官网的 sticky 折叠导航（180px → 51px），本站用固定高度的紧凑导航；原因：本站是资料工具，导航层级简单，且折叠动画在低端设备上无必要。
- 不使用官网的 Cookie 横幅、评论区、电报浮层。

## 6. 与验收基准的差异（明确记录）

1. **图片**：已按项目所有者授权，下载 83 张官方载具图（82 张 Wiki 透明渲染图 + J-35 官方开发日志图），并从 VN20 官方开发日志下载 1920×1080 渲染图作为首屏；全部转为本地点 WebP，不热链官网。J-35 / J-15 在开发服阶段没有可确认型号对应的官方图，使用统一深灰占位，不用相似飞机冒充。
2. **字号放大系数**：官网正文 22–24px 是为长文阅读设计的。本站需要在同一屏内容纳 84 条结构化记录，正文采用 15px、元信息 12–13px、标题 32–52px；字号层级比例仍按官网（标题 : 正文 ≈ 3.5:1 的对比关系压缩到 52:15）。
3. **字体**：官网 Roboto Condensed 未获授权打包；使用 Windows 自带的 Bahnschrift 与 Arial Narrow / Helvetica Neue 回退，中文优先系统无衬线。因此字形宽度与官网不完全一致，不声称像素级复刻。
4. **顶部工具条高度**：38px 来自截图量取，不是计算样式（该条由第三方登录组件 iframe 注入，跨域不可读）。
5. **移动端**：官网桌面 body 设了 `min-width:1220px`，移动端是独立布局（40px 顶栏 + 汉堡菜单）。本站不复制汉堡菜单，改为单行文字导航 + 可折叠筛选面板。

---

## 7. 本站最终设计令牌（实施值）

```css
:root {
  --bg: #13191b;
  --bg-deep: #0e1315;
  --bg-raise: #171e21;
  --surface: #1b2327;
  --surface-2: #202a2f;
  --line: #2a363b;
  --line-strong: #31424a;
  --text: #cfd8dc;
  --text-dim: #8da0aa;
  --text-mute: #7d9099;
  --red: #e53935;
  --red-text: #ef5350;
  --red-deep: #be2828;
  --amber: #d9a441;
  --link: #91bdc5;
  --container: 1220px;
  --gutter: 150px;
}
```

- 容器：`max-width:1220px`（含左右 20px 内边距），内容宽 1180px。
- 导航：桌面 64px + 1px 边框（工具条约 34px），移动端 56px + 1px。
- 时间线：`150px + 1px 竖线 + 1fr`；≤1024px 为 120px；≤768px 单列。
- 直角：全局 0；仅允许在状态方块等 2px 以内细节使用，但当前实现全部为 0。

---

## 8. 最终实现补充（2026-12-11）

以下为实现后回填的准确参数，便于后续设计与验收复核。

| 项目 | 实现值 |
|---|---|
| 容器 | `max-width:1220px` + 左右 20px 内边距 = 1180px 内容宽；1440 视口下内容从 x=130 开始，与官网一致 |
| 顶部工具条 | 34px 高，`#0b0f11`，10.5px 大写、字距 .16em |
| 站点导航 | 桌面 65px（64 + 边框），sticky；18px 字标；15px 导航；激活项 `#ef5350` 文字 + 2px `#e53935` 下划线 |
| Hero | 官方 VN20 渲染图（1920×1080 WebP）作背景，桌面高 420px、移动端 360px；`object-fit:cover` + 中性暗色遮罩；H1 `clamp(30px, 4.2vw, 52px)`；图片本体亮度 +28% 以适配深色遮罩 |
| 筛选面板 | 12 列 grid；字段各 2 列，搜索 8 列，操作 2 列；≤1024 6 列，≤768 4 列，≤480 2 列（范围/Rank/排序/搜索/清除占满整行） |
| 筛选控件 | 桌面 38px 高；≤768 44px 高；1px 边框，0 圆角，CSS 三角箭头（无图片） |
| 时间线 | 150px 索引列 + 32px 间距 + 内容列；≤1024 120px；≤768 单列，日期/版本横排到节点顶部 |
| 节点 | 1px 边框 + 2px 左强调；开发服用 `#d9a441`，活动进行中用 `#e53935`，普通节点用 `#31424a` |
| 字号 | H1 52/30；节点标题 22/19；型号 16/15；元信息 12；状态与来源 11；正文 15 |
| 小字对比度 | `--text-mute` 从初稿 `#6b7f88` 调整为 `#7d9099`（对 `#171e21` 约 5.1:1），满足 11px 文本的 AA 对比度 |
| 触控尺寸 | 移动端筛选按钮 40px、下拉/输入 44px、清除按钮 44px、年份跳转 36px、导航项 56px |
| 年份跳转 | ≤768px 显示，sticky 于 56px 导航下方；5 个年份横向排列 |
| 表格 | 桌面 1180px 全宽；≤768px 在 `overflow-x:auto` 容器内横向滚动，页面本身不溢出 |
| 图片 | 83 张官方载具图（384×192 WebP，桌面显示 180×90、移动端 104×58）+ 1 张 Hero；J-35 / J-15 统一深灰占位；全部本地路径，`alt` / `license` / `sourcePage` 记录在 `data/media.json` |
| 载具档案头部 | 360px 图片列 + 1fr 信息列；1px 边框、`#1b2327` 面；H1 `clamp(30px, 4vw, 46px)`；Rank / AB / RB / SB / 类别为 25px 高直角徽标；元信息两列 |
| 参数区 | 默认折叠为 `<details>`；展开后 1px 边框卡片；参数行 `180px + 1fr` 两列，组标题 10.5px 大写；弹药表保留 Wiki `rowspan` / `colspan`，外层 `overflow-x:auto` |
| 参数变更 | 行内/区域 `<details>` 展开官方条目；分类标签 9.5px 直角小标签；底部完整条目按版本分组，英文原文与中文译文并列 |
| 参数翻译 | 中文主标签 + 英文原标签 `title` 悬停；单位、特性、武器名、弹药类型按军事术语表翻译；型号/代号保留 |
| 历史版本 | 三张覆盖卡（API / Datamine / 官方）、版本覆盖条、可折叠快照表、字段级变化卡；增强绿色、削弱红色、未知/中性灰；保留来源 URL、版本、Commit SHA 与原始字段/值 |
| 变更双语 | 每条先“官方原文”（11.5px 冷灰）后“中文译文”（12.5px 正文亮色），左侧 9px 直角语言标签；译文辅助定位，英文原文为准 |
| 档案响应式 | ≤1024 图片列 300px；≤768 单列头部、参数行单列、按钮 40px、页面无横向溢出（表格自身滚动） |
| 文案编辑器 | 开发期原生 `<dialog>`，960px，Markdown/预览双栏；深色直角、1px 边框、红色保存按钮；生产构建剔除编辑器代码与约 6.7 KB 编辑器 CSS |
| 动效 | 仅 120ms 颜色/边框过渡；`prefers-reduced-motion` 下关闭平滑滚动与过渡 |

验证截图：

- 官网基准：`research/shots/*`（仅本地研究，已 gitignore，不进入构建产物）；
- 本站验收：`tests/screenshots/*`（由 `tests/check.mjs` 重新生成，已 gitignore）。

验收结果：生产构建 100 项、开发期文案编辑器 19 项浏览器检查全部通过（1440×900、768×1024、390×844、320×720，以及 CSP、无 JS、reduced-motion、双击编辑、保存写文件、参数默认折叠、合并时间线/日期栏、客户端配置旧/新对比、AI 语义解读、历史来源/Commit、增强/削弱着色与 84 个档案页冒烟）。

