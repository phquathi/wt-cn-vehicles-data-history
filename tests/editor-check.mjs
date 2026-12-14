/**
 * Dev-mode editor acceptance test.
 *
 *   npm run build   (not required for dev, but keeps the copy file present)
 *   cd tests && node editor-check.mjs
 *
 * Starts a Vite dev server on 127.0.0.1:5174, exercises double-click editing and
 * the local save endpoint, then restores content/site-copy.json exactly.
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT_FILE = path.join(ROOT, 'content', 'site-copy.json');
const ORIGINAL_FILE = fs.readFileSync(CONTENT_FILE, 'utf8');
const COPY = JSON.parse(ORIGINAL_FILE);
const BASE = 'http://127.0.0.1:5174/';
const KEY = 'section.timeline.note';
const NEW_VALUE = '**验收测试** 文案 [官方链接](https://warthunder.com/)';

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

async function reachable() {
  try {
    const response = await fetch(BASE);
    return response.ok;
  } catch {
    return false;
  }
}

async function saveCopy(key, value) {
  const response = await fetch(`${BASE}__copy/save`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, value }),
  });
  return { status: response.status, body: await response.json().catch(() => ({})) };
}

const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
const server = spawn(process.execPath, [viteBin, '--port', '5174', '--strictPort'], {
  cwd: ROOT,
  stdio: 'ignore',
});

let browser;
try {
  for (let index = 0; index < 80; index += 1) {
    if (await reachable()) break;
    await sleep(250);
  }
  if (!(await reachable())) throw new Error('Vite dev server did not start on 5174');

  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', headless: true, args: ['--no-proxy-server'] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'zh-CN', reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && (message.location().url || '').startsWith(BASE)) errors.push(message.text());
  });

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.vrow');

  check('开发模式显示文案审核入口', await page.locator('.dev-badge').isVisible());
  check('开发模式不显示编辑器对话框（初始）', !(await page.locator('dialog.copy-dialog[open]').count()));

  await page.locator('.dev-badge').click();
  await page.waitForSelector('dialog.copy-dialog[open]');
  const listCount = await page.locator('.copy-list__button').count();
  check('文案清单覆盖全部 key', listCount === Object.keys(COPY).length, `${listCount}/${Object.keys(COPY).length}`);
  await page.fill('.copy-list__searchinput', 'timeline');
  await page.waitForTimeout(100);
  const filteredCount = await page.locator('.copy-list__button').count();
  check('文案清单支持搜索', filteredCount > 0 && filteredCount < listCount, `${filteredCount}/${listCount}`);
  await page.locator('.copy-dialog__close').click();

  await page.locator('.section__note').first().dblclick();
  await page.waitForSelector('dialog.copy-dialog[open]');
  check('双击文案打开编辑器', true);
  check('编辑器显示正确 key', (await page.locator('.copy-edit__key').textContent()) === KEY);
  check('编辑器载入当前 Markdown', (await page.inputValue('#copy-editor-input')) === COPY[KEY]);

  await page.fill('#copy-editor-input', NEW_VALUE);
  await page.waitForTimeout(100);
  const preview = await page.locator('.copy-edit__previewbox .md-preview').innerHTML();
  check('预览渲染粗体', preview.includes('<strong>验收测试</strong>'), preview);
  check('预览渲染安全外链', preview.includes('target="_blank"') && preview.includes('rel="noopener noreferrer"'), preview);

  await page.locator('button.btn--primary').click();
  await page.waitForTimeout(1800);

  const saved = JSON.parse(fs.readFileSync(CONTENT_FILE, 'utf8'))[KEY];
  check('保存写入本地 content/site-copy.json', saved === NEW_VALUE, saved);

  if (!(await page.locator('.section__note').count())) {
    await page.goto(BASE, { waitUntil: 'networkidle' });
  }
  await page.waitForTimeout(300);
  const renderedStrong = await page.locator('.section__note strong').first().textContent().catch(() => null);
  check('保存后页面刷新并渲染 Markdown', renderedStrong === '验收测试', String(renderedStrong));
  check('保存后没有控制台错误', errors.length === 0, errors.join(' | '));

  const unknown = await saveCopy('unknown.key', 'x');
  check('保存接口拒绝未知 key', unknown.status === 400, String(unknown.status));

  const restored = await saveCopy(KEY, COPY[KEY]);
  check('恢复原始文案成功', restored.status === 200);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.section__note');
  const restoredText = await page.locator('.section__note').first().textContent();
  check('恢复后页面显示原文', restoredText === COPY[KEY], restoredText ?? '');

  await page.goto(`${BASE}vehicle/2.17-ztz99a/`, { waitUntil: 'networkidle' });
  await page.locator('.dossier-legacy__body').dblclick();
  await page.waitForSelector('dialog.copy-dialog[open]');
  check('载具遗留问题文本框可双击编辑', (await page.locator('.copy-edit__key').textContent()) === 'vehicle.issues.2.17-ztz99a');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#params-collapse > summary');
  await page.locator('#params-collapse > summary').click();
  await page.waitForSelector('.dossier-section');
  await page.locator('#dossier-params-title').dblclick();
  await page.waitForSelector('dialog.copy-dialog[open]');
  check('载具档案文案可双击编辑', (await page.locator('.copy-edit__key').textContent()) === 'detail.params.title');
  await page.keyboard.press('Escape');
  check('载具档案编辑器可关闭', !(await page.locator('dialog.copy-dialog[open]').count()));

  await page.goto(`${BASE}missile/cn_pl12/`, { waitUntil: 'networkidle' });
  await page.locator('#gameplay-heading').dblclick();
  await page.waitForSelector('dialog.copy-dialog[open]');
  check('导弹开发路由与参数区文案编辑生效', (await page.locator('.copy-edit__key').textContent()) === 'gameplay.missileTitle');
} catch (error) {
  failures.push({ name: '编辑器测试异常', detail: error instanceof Error ? error.stack ?? error.message : String(error) });
} finally {
  if (browser) await browser.close().catch(() => {});
  server.kill();
  fs.writeFileSync(CONTENT_FILE, ORIGINAL_FILE, 'utf8');
}

console.log(`\n结果：${passed} 项通过，${failures.length} 项失败`);
if (failures.length) {
  for (const failure of failures) console.log(`  ✖ ${failure.name}${failure.detail ? ` — ${failure.detail}` : ''}`);
  process.exit(1);
}
console.log('开发期文案编辑器验收通过。');
