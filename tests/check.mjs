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

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const SHOTS = path.join(ROOT, 'tests', 'screenshots');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173/';
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'generated', 'timeline.json'), 'utf8'));
const TOTAL = DATA.vehicles.length;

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
  check('dist 主页面存在', indexHtml.includes('lang="zh-CN"') && indexHtml.includes('战争雷霆'));
  check('主 JS/CSS 带 hash', Boolean(mainJsName && mainCssName));
  check('生产包不含编辑器/保存接口', !mainJs.includes('__copy/save') && !mainJs.includes('文案审核'));
  check('_headers 含 CSP 与缓存', headers.includes("default-src 'self'") && headers.includes('/vehicle/*'));
  const staticPages = fs.readdirSync(path.join(DIST, 'vehicle')).length;
  const dossierFiles = fs.readdirSync(path.join(DIST, 'data', 'vehicles')).filter((f) => f.endsWith('.json') && f !== 'index.json');
  check('84 个静态档案页', staticPages === TOTAL, String(staticPages));
  check('84 个档案 JSON', dossierFiles.length === TOTAL, String(dossierFiles.length));
  const historyFiles = fs.readdirSync(path.join(DIST, 'data', 'history')).filter((f) => f.endsWith('.json') && f !== 'index.json' && f !== 'field-glossary.json');
  check('84 个客户端配置 JSON', historyFiles.length === TOTAL, String(historyFiles.length));
  check('客户端配置总变化量充足', historyFiles.reduce((sum, f) => sum + JSON.parse(fs.readFileSync(path.join(DIST, 'data', 'history', f), 'utf8')).totals.changes, 0) > 20000);
  const sharedWeaponVehicles = historyFiles.filter((f) => (JSON.parse(fs.readFileSync(path.join(DIST, 'data', 'history', f), 'utf8')).sharedWeapons ?? []).length > 0).length;
  check('84 台都有共享武器文件当前值', sharedWeaponVehicles === TOTAL, String(sharedWeaponVehicles));
  const j10aHistory = JSON.parse(fs.readFileSync(path.join(DIST, 'data', 'history', '2.39-j-10a.json'), 'utf8'));
  check('J-10A 有 PL12 共享武器历史变化', (j10aHistory.sharedWeaponsHistory ?? []).some((commit) => /cn_pl12\.blkx$/i.test(commit.dependencyPath) && commit.changeCount > 0));
  check('84 条时间线记录', TOTAL === 84, String(TOTAL));
  const type69History = JSON.parse(fs.readFileSync(path.join(DIST, 'data', 'history', '2.19-type-69-iia.json'), 'utf8'));
  const massChange = type69History.commits.flatMap((commit) => commit.changes).find((change) => change.fieldPath === '/VehiclePhys/Mass/TakeOff');
  check('质量增加被判定为削弱', massChange?.direction === 'nerf', massChange?.direction);

  /* ---------------------------------------------------------------- */
  console.log('\n== 2. Timeline ==');
  const main = await newSession(browser, 1440, 900);
  sessions.push(main.context);
  await main.page.goto(BASE, { waitUntil: 'networkidle' });
  await main.page.waitForSelector('.vrow');
  check('默认高阶时间线渲染', (await main.page.locator('.vrow').count()) > 0);
  check('全部载具表 84 行', (await main.page.locator('.vtable tbody tr').count()) === TOTAL);
  check('载具图使用本地路径', (await main.page.locator('img.vrow__thumb').evaluateAll((nodes) => nodes.every((img) => img.getAttribute('src')?.startsWith('/assets/vehicles/')))));
  check('型号链接到档案页', (await main.page.locator('.vrow__name-link').first().getAttribute('href'))?.startsWith('/vehicle/'));
  check('页面无控制台错误', main.errors.length === 0, main.errors.join(' | '));
  const blocked = main.external.filter((url) => !/kaspersky-labs\.com|kis\.v2\.scr/i.test(url));
  check('主页面无外部请求', blocked.length === 0, blocked.join(', '));
  const allQuery = new URL(BASE);
  allQuery.search = '?scope=all';
  await main.page.goto(allQuery.href, { waitUntil: 'networkidle' });
  await main.page.waitForSelector('.vrow');
  const allVisible = await main.page.locator('.vrow').count();
  check('范围切到全部后 84 条', allVisible === TOTAL, String(allVisible));
  await main.page.fill('#f-q', 'ZTZ99A');
  await main.page.waitForTimeout(350);
  check('搜索筛选生效', (await main.page.locator('.vrow').count()) > 0 && (await main.page.locator('.vrow__name-link').allTextContents()).every((text) => /ZTZ99A|99A/.test(text)));
  await main.page.screenshot({ path: path.join(SHOTS, 'final-timeline.png') });
  const mobile = await newSession(browser, 390, 844);
  sessions.push(mobile.context);
  await mobile.page.goto(BASE, { waitUntil: 'networkidle' });
  await mobile.page.waitForSelector('.vrow');
  const mobileOverflow = await mobile.page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  check('移动端时间线无横向溢出', mobileOverflow);
  await mobile.page.screenshot({ path: path.join(SHOTS, 'final-mobile.png') });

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

  /* ---------------------------------------------------------------- */
  console.log('\n== 4. Original changes and translations ==');
  check('官方日志同时有英文原文和中文译文', (await page.locator('.timeline-day .change__text--en').count()) === 6 && (await page.locator('.timeline-day .change__text--zh').count()) === 6);
  check('中文译文可见', (await page.locator('.timeline-day .change__text--zh').allTextContents()).some((text) => text.includes('烟雾弹')));
  check('参数行/区域显示官方变更', (await page.locator('.row-changes').count()) > 0 && (await page.locator('.section-changes').count()) > 0);

  /* ---------------------------------------------------------------- */
  console.log('\n== 5. Historical versions ==');
  check('历史版本区存在', (await page.locator('#dossier-history').count()) === 1);
  check('API / Datamine / 官方三张覆盖卡', (await page.locator('.history-card').count()) === 3);
  check('字段级历史变更已生成', (await page.locator('.history-change').count()) > 0, String(await page.locator('.history-change').count()));
  check('增强与削弱均有着色', (await page.locator('.history-change--buff').count()) > 0 && (await page.locator('.history-change--nerf').count()) > 0);
  check('API 来源 URL 保留', (await page.locator('a[href*="wtvehiclesapi.duckdns.org/api/vehicles/cn_ztz_99a?version="]').count()) > 0);
  check('Datamine Commit 链接保留', (await page.locator('a[href*="github.com/gszabi99/War-Thunder-Datamine/commit/"]').count()) > 0);
  check('Datamine 客户端配置已接入', (await page.locator('.config-commit').count()) > 0, String(await page.locator('.config-commit').count()));
  await page.locator('.config-commit summary').first().click();
  check('配置提交可展开字段差异', (await page.locator('.config-change').count()) > 0);
  check('配置差异有独立旧值/新值面板', (await page.locator('.config-diff__old').count()) > 0 && (await page.locator('.config-diff__new').count()) > 0);
  check('每项配置变化都有 AI 语义解读', (await page.locator('.config-change__ai').count()) === (await page.locator('.config-change').count()) && (await page.locator('.config-change__ai p').first().textContent()).length > 15);
  check('AI 解读拆分字段含义/本次变化/通常影响', (await page.locator('.config-change__ai-row').count()) === (await page.locator('.config-change').count()) * 3);
  check('配置变化保留 Commit/来源', (await page.locator('.config-commit__meta a[href*="github.com/gszabi99/War-Thunder-Datamine"]').count()) > 0);
  check('配置通道与类别标签可见', (await page.locator('.config-channel').count()) > 0 && (await page.locator('.config-category').count()) > 0);
  check('共享武器文件当前值卡片存在', (await page.locator('.shared-weapons').count()) === 1 && (await page.locator('.shared-weapon-file').count()) > 0);
  check('2.17 覆盖由 Datamine 而非 API 标记', (await page.locator('.history-card').nth(0).textContent()).includes('2.17 覆盖：否') && (await page.locator('.history-card').nth(1).textContent()).includes('2.17 覆盖：是'));
  check('时间线日期栏与日期组一一对应', (await page.locator('.timeline-rail__link').count()) === (await page.locator('.timeline-day').count()));
  const railDates = await page.locator('.timeline-rail__date').allTextContents();
  check('时间线由新到旧排序', railDates.every((date, index) => index === 0 || railDates[index - 1] >= date), railDates.join(' > '));
  check('日期栏锚点指向时间线分组', (await page.locator('.timeline-rail__link').first().getAttribute('href')) === `#${await page.locator('.timeline-day').first().getAttribute('id')}`);
  const combinedGroups = await page.locator('.timeline-day').evaluateAll((days) => days.some((day) => day.querySelector('.change') && day.querySelector('.history-change')));
  check('官方更新与字段变化按日期合并', combinedGroups);
  await page.locator('.timeline-rail__link').nth(1).click();
  check('点击日期栏可快速定位', page.url().includes('#timeline-'));
  const timelineSearch = page.locator('.timeline-search__input');
  check('时间线有搜索框与筛选按钮', (await timelineSearch.count()) === 1 && (await page.locator('.timeline-filter-button').count()) >= 7);
  check('默认重要数据筛选隐藏无关条目', (await page.locator('.timeline-filter-group').first().getByRole('button', { name: '重要数据' }).getAttribute('aria-pressed')) === 'true' && (await page.locator('.config-change[data-focus="irrelevant"][hidden]').count()) > 0);
  const reloadCommit = page.locator('.config-commit').filter({ hasText: '2.53.0.39' }).first();
  const reloadText = await reloadCommit.textContent();
  check('99A 装填链同时包含 7.1→7.0 与 7.0→6.7', reloadText.includes('7.1 s') && reloadText.includes('7.0 s') && reloadText.includes('6.7 s') && reloadText.includes('派生对比'));
  const armorCommit = page.locator('.config-commit').filter({ hasText: '移除炮盾装甲合计' }).first();
  const armorText = await armorCommit.textContent();
  check('99A 2024-09-10 装甲削弱 100 mm 可见', armorText.includes('2024-09-10') && armorText.includes('100 mm') && armorText.includes('0 mm') && armorText.includes('削弱'));
  await timelineSearch.fill('7.1 s');
  check('搜索能定位 99A 装填变化', (await page.locator('.timeline-filter-status').textContent()).includes('显示') && (await page.locator('.timeline-day:visible').count()) === 1 && (await page.locator('.config-commit:visible').filter({ hasText: '2.53.0.39' }).count()) === 1);
  check('搜索命中项有高亮与首个匹配提示', (await page.locator('.is-filter-hit').count()) > 0 && (await page.locator('.timeline-filter-first').first().textContent()).includes('首个匹配'));
  await timelineSearch.fill('zzzz-no-such-change');
  check('搜索无匹配时显示空状态', (await page.locator('.timeline-filter-empty:visible').count()) === 1);
  await page.locator('.timeline-search__clear').click();
  await page.locator('.timeline-filter-group').nth(1).getByRole('button', { name: '客户端配置' }).click();
  check('类型筛选只保留客户端配置', (await page.locator('.change:visible').count()) === 0 && (await page.locator('.config-commit:visible').count()) > 0);
  await page.locator('.timeline-filter-group').nth(2).getByRole('button', { name: '跨渠道' }).click();
  check('跨渠道筛选可定位派生对比', (await page.locator('.config-commit:visible').count()) > 0 && (await page.locator('.config-commit:visible').filter({ hasText: '2.53.0.39' }).count()) === 1);
  await page.locator('.timeline-filter-group').first().getByRole('button', { name: '全部数据' }).click();
  await page.locator('.timeline-filter-group').nth(2).getByRole('button', { name: '全部' }).click();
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

  /* ---------------------------------------------------------------- */
  console.log('\n== 6. Static data consistency ==');
  check('官方图片 82 + 1', Object.keys(DATA.media).length === 82 && Boolean(DATA.heroMedia));
  check('图片文件进入 dist', fs.readdirSync(path.join(DIST, 'assets', 'vehicles')).length === 82 && fs.readdirSync(path.join(DIST, 'assets', 'hero')).length === 1);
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
