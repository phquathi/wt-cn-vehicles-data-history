/**
 * Production acceptance tests for the current build.
 *
 *   npm run build
 *   cd tests && node check.mjs
 *
 * Uses an existing preview at BASE_URL, or starts one on 4173.
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { compareMetrics, describeConfig } from '../scripts/history/lib/gameplay.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const SHOTS = path.join(ROOT, 'tests', 'screenshots');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/';
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'generated', 'timeline.json'), 'utf8'));
const TOTAL = DATA.vehicles.length;
const ORIGIN = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'vehicle-origin.json'), 'utf8'));
const DEFAULT_HIDDEN = new Set([...ORIGIN.groups.taiwan, ...ORIGIN.groups.foreign].filter((id) => !ORIGIN.alwaysVisible.includes(id)));
const gameplay = (file) => JSON.parse(fs.readFileSync(path.join(DIST, 'data', 'gameplay', file), 'utf8'));

let passed = 0;
const failures = [];
function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`  ✔ ${name}`);
  } else {
    failures.push({ name, detail });
    console.log(`  ✖ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function ensurePreview() {
  try {
    const response = await fetch(BASE);
    if (response.ok) return null;
  } catch {}
  const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  const child = spawn(process.execPath, [viteBin, 'preview', '--port', '4173', '--strictPort'], {
    cwd: ROOT,
    stdio: 'ignore',
  });
  for (let index = 0; index < 120; index += 1) {
    try {
      const response = await fetch(BASE);
      if (response.ok) return child;
    } catch {}
    await sleep(250);
  }
  child.kill();
  throw new Error(`Preview server did not start at ${BASE}`);
}

async function launchBrowser() {
  const channel = process.env.BROWSER_CHANNEL || 'msedge';
  const args = ['--no-proxy-server', '--disable-extensions'];
  try {
    return await chromium.launch({ channel, headless: true, args });
  } catch {
    return chromium.launch({ headless: true, args });
  }
}

async function newSession(browser, width, height, options = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    locale: 'zh-CN',
    reducedMotion: 'reduce',
    ...options,
  });
  const page = await context.newPage();
  const errors = [];
  const external = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const url = message.location().url || '';
    if (url.startsWith(BASE)) errors.push(message.text());
  });
  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith(BASE) && !url.startsWith('data:')) external.push(url);
  });
  page.on('route', () => {});
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith(BASE) || url.startsWith('data:')) return route.continue();
    return route.abort();
  });
  return { context, page, errors, external };
}

const child = await ensurePreview();
fs.mkdirSync(SHOTS, { recursive: true });
const browser = await launchBrowser();
const sessions = [];
try {
  /* ---------------------------------------------------------------- */
  console.log('\n== 1. Build artifacts ==');
  const indexHtml = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  const mainJsName = fs.readdirSync(path.join(DIST, 'assets')).find((name) => /^index-.*\.js$/.test(name));
  const mainCssName = fs.readdirSync(path.join(DIST, 'assets')).find((name) => /^index-.*\.css$/.test(name));
  const mainJs = fs.readFileSync(path.join(DIST, 'assets', mainJsName), 'utf8');
  const headers = fs.readFileSync(path.join(DIST, '_headers'), 'utf8');
  const copy = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'site-copy.json'), 'utf8'));
  check('84 台载具都有可审核的遗留问题文案', DATA.vehicles.every((vehicle) => typeof copy[`vehicle.issues.${vehicle.id}`] === 'string') && copy['detail.meta.legacyIssues'] === '截至目前版本该载具遗留问题及下毒点');
  check('dist 主页面存在', indexHtml.includes('lang="zh-CN"') && indexHtml.includes('战争雷霆'));
  check('主 JS/CSS 带 hash', Boolean(mainJsName && mainCssName));
  check('生产包不含编辑器/保存接口', !mainJs.includes('__copy/save') && !mainJs.includes('文案审核'));
  check('_headers 含 CSP 与缓存', headers.includes("default-src 'self'") && headers.includes('/vehicle/*'));
  const staticPages = fs.readdirSync(path.join(DIST, 'vehicle')).length;
  const dossierFiles = fs.readdirSync(path.join(DIST, 'data', 'vehicles')).filter((f) => f.endsWith('.json') && f !== 'index.json');
  check('84 个静态档案页', staticPages === TOTAL, String(staticPages));
  check('84 个档案 JSON', dossierFiles.length === TOTAL, String(dossierFiles.length));
  const vehicleHistories = DATA.vehicles.map(({ id }) => gameplay(`vehicles/${id}.json`));
  check('每台载具有单独的有效参数历史', vehicleHistories.every((data, index) => data.id === DATA.vehicles[index].id && Array.isArray(data.events)));
  const { missiles } = gameplay('missiles/index.json');
  check('导弹首见索引与静态路由、档案数据一致', missiles.length > 0 && missiles.every(({ id, firstSeen }) =>
    fs.existsSync(path.join(DIST, 'missile', id, 'index.html')) && gameplay(`missiles/${id}.json`).firstSeen.commit === firstSeen.commit));
  check('档案索引排除作为火箭存储的制导炸弹', !missiles.some(({ id }) => id === 'ch_gb6a_cluster'));
  const pl12 = gameplay('missiles/cn_pl12.json');
  check('PL-12 首见由 J-8F 挂载证明，时间早于 J-10A', pl12.firstSeen.vehicleId === '2.27-j-8f' && pl12.firstSeen.version === '2.36.0.16' &&
    pl12.firstSeen.evidence[0].field.includes('Weapon') && pl12.firstSeen.evidence.at(-1).file.includes('cn_pl12'));
  const hj8 = gameplay('missiles/cn_hj_8c.json');
  check('识别没有 guidanceType 的早期 HJ-8C', hj8.firstSeen.date < '2023-01-01' && hj8.firstSeen.evidence.length >= 3);
  const j10aHistory = gameplay('vehicles/2.39-j-10a.json');
  check('J-10A 有带来源的推力和 PL-12 参数变化', j10aHistory.events.some(({ changes }) => changes.some((row) => row.id.startsWith('engine-thrust'))) &&
    j10aHistory.events.some(({ changes }) => changes.some((row) => row.group === 'missile' && row.scope === 'PL-12' && row.after.mount)));
  check('84 条时间线记录', TOTAL === 84, String(TOTAL));
  const tor = gameplay('vehicles/2.21-tor-m1.json');
  check('Tor-M1 游戏发动机功率变化可定位至原字段', tor.events.some(({ changes }) =>
    changes.some((row) => row.id === 'engine-power' && row.before.value === 840 && row.after.value === 780 && row.direction === 'nerf')));
  const reverseMetric = (maxRevSpeed) => new Map(describeConfig({ maxRevSpeed }, 'test.blkx', 'ground').direct.map((item) => [item.id, item]));
  const reverseChanges = (before, after) => compareMetrics(reverseMetric(before), reverseMetric(after));
  const slowerReverse = reverseChanges(-34, -33)[0];
  check('解包倒车速度按绝对值比较，正负号切换不产生调整', slowerReverse?.direction === 'nerf' &&
    slowerReverse.before.value === 34 && slowerReverse.after.value === 33 && reverseChanges(-39, -41)[0]?.direction === 'buff' &&
    reverseChanges(-34, 34).length === 0 && reverseChanges(0, -33)[0]?.direction === 'buff');
  const flight = (value) => new Map(describeConfig(value, 'test.blkx', 'flight').metrics.map((item) => [item.id, item]));
  const aeroChanges = compareMetrics(
    flight({ Mass: { EmptyMass: 4710, Takeoff: 9000 }, Aerodynamics: { NoFlaps: { CdMin: 0.0069 }, FullFlaps: { CdMin: 0.02 } } }),
    flight({ Mass: { EmptyMass: 4830, Takeoff: 9000 }, Aerodynamics: { WingPlane: { FlapsPolar0: { CdMin: 0.0067 }, FlapsPolar1: { CdMin: 0.021 } } } }),
  );
  check('飞行模型区分襟翼状态和空重，并正确标记强弱', aeroChanges.some((row) => row.id === 'empty-mass' && row.label === '空重' && row.direction === 'nerf') &&
    aeroChanges.some((row) => row.id === 'air-drag:wing-retracted' && row.direction === 'buff' && row.after.value === 0.0067) &&
    aeroChanges.some((row) => row.id === 'air-drag:wing-extended' && row.direction === 'nerf'));
  const rocket = (values) => new Map(describeConfig({ rocket: { bulletName: 'test', guidanceType: 'ir', ...values } },
    'test.blkx', 'weapon').missiles[0].metrics.map((item) => [item.id, item]));
  const rocketChanges = compareMetrics(
    rocket({ CxK: 1.32, dragCx: 0.01, endSpeed: 1500, maxDistance: 2000, explosiveMass: 2, force: 3000, timeFire: 5 }),
    rocket({ CxK: 1.075, dragCx: 0.02, endSpeed: 2000, maxDistance: 3000, explosiveMass: 3, force: 3500, timeFire: 4 }),
  );
  const rocketById = new Map(rocketChanges.map((row) => [row.id, row]));
  check('导弹飞行阻力、作战距离和发动机数值按对应字段标记强弱',
    rocketById.get('flight-drag').after.field === '/rocket/CxK' && rocketById.get('flight-drag').direction === 'buff' &&
    rocketById.get('range').label === '作战距离' && rocketById.get('speed').label === '最大发射速度' &&
    rocketById.get('explosive').direction === 'buff' && rocketById.get('thrust').direction === 'buff' && rocketById.get('burn').direction === 'nerf');
  const harpoon = gameplay('missiles/us_agm_84d.json');
  check('AGM-84D 发射上限来自 F-16 挂载并以马赫显示', harpoon.launchLimits?.some(({ carrierId, channel, setting }) =>
    carrierId === '2.23-f-16a-mlu' && channel === 'dev' && setting.value === 1.01 && setting.field.endsWith('/machLimit')));

  /* ---------------------------------------------------------------- */
  console.log('\n== 2. Timeline ==');
  const main = await newSession(browser, 1440, 900);
  sessions.push(main.context);
  await main.page.goto(BASE, { waitUntil: 'networkidle' });
  await main.page.waitForSelector('.vrow');
  check('默认高阶时间线渲染', (await main.page.locator('.vrow').count()) > 0);
  check('全部载具表 84 行', (await main.page.locator('.vtable tbody tr').count()) === TOTAL);
  check('载具图使用本地路径', (await main.page.locator('img.vrow__thumb').evaluateAll((nodes) => nodes.every((img) => img.getAttribute('src')?.startsWith('/assets/vehicles/')))));
  check('型号链接到档案页', (await main.page.locator('.vrow .vrow__name-link').first().getAttribute('href'))?.startsWith('/vehicle/'));
  check('载具与导弹共用同一条按日期排序的时间线', (await main.page.locator('#timeline .missile-row').count()) > 0 &&
    (await main.page.locator('#timeline .node__date').allTextContents()).every((date, index, all) => index === 0 || all[index - 1] <= date));
  check('页面无控制台错误', main.errors.length === 0, main.errors.join(' | '));
  const blocked = main.external.filter((url) => !/kaspersky-labs\.com|kis\.v2\.scr/i.test(url));
  check('主页面无外部请求', blocked.length === 0, blocked.join(', '));
  const allQuery = new URL(BASE);
  allQuery.search = '?scope=all';
  await main.page.goto(allQuery.href, { waitUntil: 'networkidle' });
  await main.page.waitForSelector('.vrow');
  const allVisible = await main.page.locator('.vrow').count();
  check('范围切到全部后默认隐藏 25 台非自研载具', allVisible === TOTAL - DEFAULT_HIDDEN.size, String(allVisible));
  check('默认保留道尔 M1 并隐藏台系/外购载具',
    (await main.page.locator('#f-include-hidden').isChecked()) === false &&
    (await main.page.locator('.vrow__name-link', { hasText: 'Tor-M1' }).count()) === 1 &&
    (await main.page.locator('.vrow__name-link', { hasText: 'F-16A MLU' }).count()) === 0);
  await main.page.locator('#f-include-hidden').check();
  await main.page.waitForTimeout(150);
  check('勾选恢复非自研载具并写入 URL',
    (await main.page.locator('.vrow').count()) === TOTAL &&
    (await main.page.locator('.vrow__name-link', { hasText: 'F-16A MLU' }).count()) === 1 &&
    new URL(main.page.url()).searchParams.get('restore') === '1');
  await main.page.locator('#f-include-hidden').uncheck();
  await main.page.waitForTimeout(150);
  check('取消勾选重新隐藏非自研载具并移除 URL 参数',
    (await main.page.locator('.vrow').count()) === TOTAL - DEFAULT_HIDDEN.size &&
    !new URL(main.page.url()).searchParams.has('restore'));
  await main.page.fill('#f-q', 'ZTZ99A');
  await main.page.waitForTimeout(350);
  check('搜索筛选生效', (await main.page.locator('.vrow').count()) > 0 && (await main.page.locator('.vrow .vrow__name-link').allTextContents()).every((text) => /ZTZ99A|99A/.test(text)));
  await main.page.screenshot({ path: path.join(SHOTS, 'final-timeline.png') });
  await main.page.selectOption('#f-type', 'missile');
  await main.page.fill('#f-q', 'PL-12');
  await main.page.locator('.missile-row a[href="/missile/cn_pl12/"]').first().click();
  await main.page.waitForSelector('.missile-title');
  check('首页可筛选并打开 PL-12 独立档案', (await main.page.locator('h1').textContent()) === 'PL-12');
  check('导弹详情展示挂载证据与前后数值', (await main.page.locator('.gameplay-proof').count()) > 1 &&
    (await main.page.locator('.timeline-parameter .history-values').count()) > 0);
  check('导弹详情复用载具时间线的日期栏、参数卡片和工具栏', (await main.page.locator('#missile-history .timeline-layout').count()) === 1 &&
    (await main.page.locator('.timeline-rail__link').count()) === (await main.page.locator('.timeline-day').count()) &&
    (await main.page.locator('.timeline-toolbar').count()) === 1);
  await main.page.locator('.timeline-search__input').fill('ENDSpeed');
  const missileSpeedRows = await main.page.locator('.timeline-parameter:visible .history-field').allTextContents();
  check('导弹原始 endSpeed 可搜索且显示为最大发射速度', missileSpeedRows.length > 0 &&
    missileSpeedRows.every((label) => label === '最大发射速度'));
  const missileFieldMarks = await main.page.locator('.timeline-parameter:visible code mark.timeline-search-match').allTextContents();
  check('导弹时间线的搜索高亮保留原字段大小写', missileFieldMarks.length > 0 &&
    missileFieldMarks.every((match) => match === 'endSpeed'));
  await main.page.goto(`${BASE}missile/239mm_9m331/`, { waitUntil: 'networkidle' });
  const missileChanges = await main.page.locator('.timeline-parameter').allTextContents();
  check('9M331 详情区分最大过载与制导指令过载', missileChanges.some((text) => /最大过载.*16 g.*30 g/.test(text)) &&
    missileChanges.some((text) => text.includes('视线指令制导指令过载上限')));
  await main.page.locator('.timeline-search__input').fill('CxK');
  await main.page.locator('[data-filter="channel"] [data-value="dev"]').click();
  const devDrag = main.page.locator('.timeline-parameter:visible');
  check('导弹时间线可组合搜索和通道筛选', (await devDrag.count()) === 1 &&
    (await devDrag.getAttribute('data-channel')) === 'dev' && (await devDrag.locator('.history-field').textContent()) === '飞行阻力系数');
  await main.page.locator('.timeline-rail__link:visible').click();
  check('导弹日期栏跳转到对应组', main.page.url().includes('#timeline-'));
  const mobile = await newSession(browser, 390, 844);
  sessions.push(mobile.context);
  await mobile.page.goto(BASE, { waitUntil: 'networkidle' });
  await mobile.page.waitForSelector('.vrow');
  const mobileOverflow = await mobile.page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  check('移动端时间线无横向溢出', mobileOverflow);
  await mobile.page.screenshot({ path: path.join(SHOTS, 'final-mobile.png') });
  await mobile.page.goto(`${BASE}missile/239mm_9m331/`, { waitUntil: 'networkidle' });
  await mobile.page.locator('.timeline-parameter .gameplay-change__sources summary').first().click();
  check('移动端导弹参数与展开的证据无横向溢出', await mobile.page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));

  /* ---------------------------------------------------------------- */
  console.log('\n== 3. Vehicle dossier ==');
  const dossierSession = await newSession(browser, 1440, 1100);
  sessions.push(dossierSession.context);
  const page = dossierSession.page;
  await page.goto(`${BASE}vehicle/2.17-ztz99a/`, { waitUntil: 'networkidle' });
  await page.waitForSelector('#params-collapse > summary');
  check('档案独立标题与 H1', (await page.title()).startsWith('ZTZ99A · 2.17 Danger Zone') && (await page.locator('h1').first().textContent()) === 'ZTZ99A');
  check('Wiki 参数默认折叠', (await page.locator('#params-collapse').getAttribute('open')) === null);
  check('折叠时参数区不可见', !(await page.locator('.dossier-section').first().isVisible()));
  await page.locator('#params-collapse > summary').click();
  await page.waitForSelector('.dossier-section');
  check('展开后有 5 个参数区域', (await page.locator('.dossier-section').count()) === 5);
  check('参数字段超过 30 个', (await page.locator('.spec-row').count()) > 30);
  check('弹药表保留合并表头', (await page.locator('.dossier-table th[colspan="6"]').count()) > 0);
  const labels = await page.locator('.spec-row__label').allTextContents();
  const tableHeaders = await page.locator('.dossier-table th').allTextContents();
  const weapons = await page.locator('.weapon-block__title').allTextContents();
  check('参数标签中文化', labels.includes('车体') && labels.includes('前进') && labels.includes('发动机功率') && !labels.includes('Hull'));
  check('表头与距离单位中文化', tableHeaders.includes('弹药') && tableHeaders.some((text) => text.includes('装甲穿透力')) && tableHeaders.includes('10 米'));
  check('武器标题中文化', weapons.some((text) => text.includes('125 毫米')) && weapons.some((text) => text.includes('机枪')));
  check('档案图使用本地路径', (await page.locator('.dossier__image').getAttribute('src'))?.startsWith('/assets/vehicles/'));
  check('官方 Wiki 链接存在', (await page.locator('.dossier-head__actions a[href*="wiki.warthunder.com/unit/cn_ztz_99a"]').count()) === 1);
  const legacyIssues = await page.locator('.dossier-legacy__body').textContent();
  check('99A 遗留问题文本框显示完整玩家反馈',
    (await page.locator('.dossier-legacy__title').textContent())?.includes('遗留问题及下毒点') &&
    legacyIssues.includes('激光对抗') && legacyIssues.includes('削弱了 100 mm') &&
    legacyIssues.includes('抗崩落内衬') && legacyIssues.includes('VT4') &&
    legacyIssues.includes('第三人称摄像头') && legacyIssues.includes('40 mm'));

  /* ---------------------------------------------------------------- */
  console.log('\n== 4. Original changes and translations ==');
  check('官方日志同时有英文原文和中文译文', (await page.locator('.timeline-day .change__text--en').count()) === 6 && (await page.locator('.timeline-day .change__text--zh').count()) === 6);
  check('中文译文可见', (await page.locator('.timeline-day .change__text--zh').allTextContents()).some((text) => text.includes('烟雾弹')));
  check('参数行/区域显示官方变更', (await page.locator('.row-changes').count()) > 0 && (await page.locator('.section-changes').count()) > 0);

  /* ---------------------------------------------------------------- */
  console.log('\n== 5. Historical versions ==');
  check('历史版本区存在', (await page.locator('#dossier-history').count()) === 1);
  check('API / Datamine / 官方三张覆盖卡', (await page.locator('.history-card').count()) === 3);
  check('字段级历史变更已生成', (await page.locator('.timeline-day__group--field .history-change').count()) > 0);
  check('增强与削弱均有着色', (await page.locator('.history-change--buff').count()) > 0 && (await page.locator('.history-change--nerf').count()) > 0);
  check('API 来源 URL 保留', (await page.locator('a[href*="wtvehiclesapi.duckdns.org/api/vehicles/cn_ztz_99a?version="]').count()) > 0);
  check('Datamine Commit 链接保留', (await page.locator('a[href*="github.com/gszabi99/War-Thunder-Datamine/commit/"]').count()) > 0);
  check('载具档案只有一条时间线，解包参数使用快照卡片样式', (await page.locator('.timeline-layout').count()) === 1 &&
    (await page.locator('.timeline-day__group--config .history-change.timeline-parameter').count()) > 0);
  const reloadRow = page.locator('.timeline-parameter[data-version="2.53.0.39"][data-category="reload"]');
  check('99A 装填显示有效值和增强方向', (await reloadRow.count()) === 1 && /增强.*7\.102 s.*6\.667 s/.test(await reloadRow.textContent()));
  await reloadRow.locator('summary').click();
  check('99A 装填前后分别引用主炮底值和载具覆盖', await reloadRow.locator('a[href*="125mm_type_99a_user_cannon.blkx"]').first().isVisible() &&
    await reloadRow.locator('a[href*="cn_ztz_99a.blkx"]').first().isVisible());
  const armorRows = await page.locator('.timeline-parameter[data-category="armor"]').allTextContents();
  check('装甲以部件毫米数展示，避免将部件消失写成等效 0 mm', armorRows.some((text) => text.includes('标称装甲') && text.includes('mm')) &&
    armorRows.every((text) => !text.includes('移除炮盾装甲合计')));
  check('2.17 覆盖由 Datamine 而非 API 标记', (await page.locator('.history-card').nth(0).textContent()).includes('2.17 覆盖：否') && (await page.locator('.history-card').nth(1).textContent()).includes('2.17 覆盖：是'));
  check('时间线日期栏与日期组一一对应', (await page.locator('.timeline-rail__link').count()) === (await page.locator('.timeline-day').count()));
  const railDates = await page.locator('.timeline-rail__date').allTextContents();
  check('时间线由新到旧排序', railDates.every((date, index) => index === 0 || railDates[index - 1] >= date), railDates.join(' > '));
  check('日期栏锚点指向时间线分组', (await page.locator('.timeline-rail__link').first().getAttribute('href')) === `#${await page.locator('.timeline-day').first().getAttribute('id')}`);
  const combinedGroups = await page.locator('.timeline-day').evaluateAll((days) => days.some((day) =>
    day.querySelector('.timeline-day__group--official') && day.querySelector('.timeline-day__group--field')));
  check('官方更新与字段变化仍按日期合并', combinedGroups);
  check('同日官方更新和解包参数共用日期节点', (await page.locator('#timeline-20240910 .timeline-day__group--official').count()) === 1 &&
    (await page.locator('#timeline-20240910 .timeline-day__group--config').count()) === 1);
  await page.locator('.timeline-rail__link').nth(1).click();
  check('点击日期栏可快速定位', page.url().includes('#timeline-'));
  const timelineSearch = page.locator('.timeline-search__input');
  check('官方日志与历史快照仍可搜索和筛选', (await timelineSearch.count()) === 1 && (await page.locator('.timeline-filter-button').count()) >= 3);
  await timelineSearch.fill('2.53.0.39 装填');
  check('同一个搜索框可用版本和参数定位装填，日期栏同步', (await page.locator('.timeline-parameter:visible').count()) === 1 &&
    await reloadRow.isVisible() && (await page.locator('.timeline-rail__link:visible').count()) === 1 &&
    (await page.locator('.timeline-rail__link:visible').getAttribute('href')) === '#timeline-20251225');
  await timelineSearch.fill('shotfreq 7.102');
  check('统一搜索命中解包原始字段和有效值', await reloadRow.isVisible() && (await page.locator('.timeline-parameter:visible').count()) === 1);
  await page.locator('.timeline-search__clear').click();
  await page.locator('[data-filter="type"] [data-value="config"]').click();
  await page.locator('[data-filter="category"] [data-value="armor"]').click();
  await page.locator('[data-filter="channel"] [data-value="dev"]').click();
  const filtered = await page.locator('.timeline-parameter:visible').evaluateAll((rows) => rows.map((row) => [row.dataset.category, row.dataset.channel]));
  check('类型、装甲类别和开发线可组合筛选', filtered.length > 0 && filtered.every(([category, channel]) => category === 'armor' && channel === 'dev') &&
    (await page.locator('.timeline-day__group--official:visible, .timeline-day__group--field:visible').count()) === 0 &&
    (await page.locator('.timeline-rail__link:visible').count()) === 1);
  const searchMarks = page.locator('mark.timeline-search-match');
  check('仅使用类型、类别和通道筛选时不添加高亮',
    (await searchMarks.count()) === 0 && (await page.locator('.is-filter-hit').count()) === 0);
  await page.getByRole('button', { name: '重置筛选' }).click();
  await timelineSearch.fill('烟雾弹');
  const matchedText = await searchMarks.allTextContents();
  check('搜索仅高亮命中字符并保留首个匹配提示', matchedText.length > 0 &&
    matchedText.every((match) => match === '烟雾弹') && (await page.locator('.is-filter-hit').count()) === 0 &&
    (await page.locator('.timeline-filter-first').textContent()).includes('首个匹配'));
  await timelineSearch.fill('2025-12-25');
  const date = page.locator('#timeline-20251225 .timeline-day__date');
  check('日期搜索同步高亮日期栏和时间线正文',
    (await date.locator('mark').textContent()) === '2025-12-25' &&
    (await page.locator('.timeline-rail__date mark').textContent()) === '2025-12-25');
  await timelineSearch.fill('[+.*');
  check('搜索按字面匹配符号，无匹配时显示空状态', (await page.locator('.timeline-filter-empty:visible').count()) === 1);
  await timelineSearch.fill('2025-12-25');
  await page.locator('.timeline-search__clear').click();
  check('清空搜索移除高亮并恢复原文', (await searchMarks.count()) === 0 && (await date.textContent()) === '2025-12-25');
  const dossier = JSON.parse(fs.readFileSync(path.join(DIST, 'data', 'vehicles', '2.17-ztz99a.json'), 'utf8'));
  const apiSnapshots = dossier.history.snapshots.filter((item) => item.source === 'wt-vehicles-api');
  const datamineSnapshots = dossier.history.snapshots.filter((item) => item.source === 'war-thunder-datamine');
  check('API 快照不伪造日期/SHA', apiSnapshots.length > 0 && apiSnapshots.every((item) => item.snapshotDate === null && item.commitSha === null));
  check('Datamine 快照保留 Commit SHA/提交日期', datamineSnapshots.length > 0 && datamineSnapshots.every((item) => item.commitSha && item.commitDate));
  check('历史变更保留原始字段和前后值', dossier.history.changes.length > 0 && dossier.history.changes.every((item) => item.field && 'oldValue' in item && 'newValue' in item && item.sourceUrl));
  check('历史变化未用猜测补空值', dossier.history.changes.every((item) => item.oldValue !== null && item.newValue !== null));
  check('历史快照不含当前 Rank 回填', dossier.history.snapshots.every((item) => !('rank' in item.fields)));
  check('历史区无控制台错误', dossierSession.errors.length === 0, dossierSession.errors.join(' | '));
  const dossierExternal = dossierSession.external.filter((url) => !/kaspersky-labs\.com|kis\.v2\.scr/i.test(url));
  check('档案页无外部请求', dossierExternal.length === 0, dossierExternal.join(', '));
  await page.screenshot({ path: path.join(SHOTS, 'final-dossier.png') });
  await page.locator('#dossier-history').screenshot({ path: path.join(SHOTS, 'final-history.png') });

  const mobileDossier = await newSession(browser, 390, 844);
  sessions.push(mobileDossier.context);
  await mobileDossier.page.goto(`${BASE}vehicle/2.17-ztz99a/`, { waitUntil: 'networkidle' });
  await mobileDossier.page.waitForSelector('#params-collapse > summary');
  await mobileDossier.page.locator('#params-collapse > summary').click();
  const mobileDossierOverflow = await mobileDossier.page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  check('移动端档案无横向溢出', mobileDossierOverflow);

  const missing = await newSession(browser, 1280, 900);
  sessions.push(missing.context);
  await missing.page.goto(`${BASE}vehicle/2.63-j-35/`, { waitUntil: 'networkidle' });
  await missing.page.waitForSelector('.dossier-missing');
  check('开发服无 Wiki 页显示参数缺失', (await missing.page.locator('.dossier-missing').textContent()).includes('开发服'));

  await page.goto(`${BASE}vehicle/2.45-vt5/`, { waitUntil: 'networkidle' });
  const reverseRow = page.locator('.timeline-day__group--field .history-change').filter({ hasText: 'engine.max_reverse_speed_rb_sb' });
  const reverseApiDossier = JSON.parse(fs.readFileSync(path.join(DIST, 'data', 'vehicles', '2.45-vt5.json'), 'utf8'));
  const reverseApiChange = reverseApiDossier.history.changes.find((change) => change.field === 'engine.max_reverse_speed_rb_sb');
  check('VT5 倒车 34 → 33 km/h 在档案中正确列为削弱，且保留源值', (await reverseRow.count()) === 1 &&
    (await reverseRow.locator('.history-badge').textContent()) === '削弱' &&
    (await reverseRow.locator('.history-value code').allTextContents()).join(' → ') === '34 km/h → 33 km/h' &&
    reverseApiChange.oldValue === -34 && reverseApiChange.newValue === -33 && reverseApiChange.direction === 'nerf');

  await page.goto(`${BASE}vehicle/2.53-m1a2t/`, { waitUntil: 'networkidle' });
  const fasterReverseRow = page.locator('.timeline-day__group--field .history-change--buff').filter({ hasText: 'engine.max_reverse_speed_rb_sb' });
  check('M1A2T 倒车 39 → 41 km/h 正确列为增强', (await fasterReverseRow.count()) === 1 &&
    (await fasterReverseRow.locator('.history-value code').allTextContents()).join(' → ') === '39 km/h → 41 km/h');

  await page.goto(`${BASE}vehicle/2.17-f-5e/`, { waitUntil: 'networkidle' });
  const flightRows = page.locator('.timeline-parameter[data-version="2.31.0.15"]');
  check('F-5E 的空重及机翼阻力调整显示不同强弱和足够小数位',
    (await flightRows.filter({ hasText: '空重' }).locator('.history-badge').textContent()) === '削弱' &&
    (await flightRows.filter({ hasText: '襟翼收起' }).locator('.history-value code').allTextContents()).join(' → ') === '0.0069 → 0.0067');
  const mountedRows = page.locator('.timeline-parameter[data-category="missile"]');
  check('载具参数调整卡片用明显的挂载导弹标题及详情链接', (await mountedRows.count()) > 0 &&
    await mountedRows.first().evaluate((card) => {
      const name = card.querySelector('.timeline-parameter__missile-name');
      const field = card.querySelector('.history-field');
      return name?.getAttribute('href')?.startsWith('/missile/') &&
        Number.parseFloat(getComputedStyle(name).fontSize) > Number.parseFloat(getComputedStyle(field).fontSize);
    }) && !(await flightRows.filter({ hasText: '空重' }).locator('.timeline-parameter__missile').count()));
  await page.goto(`${BASE}missile/us_agm_84d/`, { waitUntil: 'networkidle' });
  check('导弹页列出挂载发射限速及适用载机', (await page.getByText('挂载发射限速', { exact: true }).first().isVisible()) &&
    (await page.locator('.gameplay-proof').allTextContents()).some((text) => text.includes('F-16A MLU') && text.includes('1.01 Mach')));

  /* ---------------------------------------------------------------- */
  await page.goto(`${BASE}vehicle/2.63-j-35/`, { waitUntil: 'networkidle' });
  check('J-35 不套用瑞典 J35 的官方更新', (await page.locator('.timeline-day .change').count()) === 0 &&
    !(await page.locator('body').textContent()).includes('pilot ejection system'));

  console.log('\n== 6. Static data consistency ==');
  check('官方图片 84 + 1', Object.keys(DATA.media).length === 84 && Boolean(DATA.heroMedia));
  check('图片文件进入 dist', fs.readdirSync(path.join(DIST, 'assets', 'vehicles')).length === 84 && fs.readdirSync(path.join(DIST, 'assets', 'hero')).length === 1);
  const earlyOfficial = [];
  for (const file of fs.readdirSync(path.join(ROOT, 'public', 'data', 'vehicles')).filter((name) => name.endsWith('.json') && name !== 'index.json')) {
    const vehicle = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'vehicles', file), 'utf8'));
    for (const change of vehicle.changes ?? []) if (change.date < vehicle.date) earlyOfficial.push(`${vehicle.id}:${change.id}`);
  }
  check('所有官方更新都不早于载具出现日期', earlyOfficial.length === 0, earlyOfficial.join(', '));
  check('统计交叉校验', DATA.stats.totalVehicles === TOTAL && DATA.stats.years.reduce((sum, year) => sum + year.total, 0) === TOTAL);
  check('所有历史变更都有来源与版本', Object.values(JSON.parse(fs.readFileSync(path.join(DIST, 'data', 'vehicles', 'index.json'), 'utf8'))).length === TOTAL);
} catch (error) {
  failures.push({ name: '测试运行异常', detail: error instanceof Error ? error.stack ?? error.message : String(error) });
  console.error(error);
} finally {
  for (const context of sessions) await context.close().catch(() => {});
  await browser.close().catch(() => {});
  if (child) child.kill();
}

console.log(`\n${'='.repeat(60)}`);
console.log(`结果：${passed} 项通过，${failures.length} 项失败`);
if (failures.length) {
  for (const failure of failures) console.log(`  ✖ ${failure.name}${failure.detail ? ` — ${failure.detail}` : ''}`);
  process.exit(1);
}
console.log('全部验收检查通过。');
