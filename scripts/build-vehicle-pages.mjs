import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const SOURCE_HTML = path.join(DIST, 'index.html');
const DATA_DIR = path.join(ROOT, 'public', 'data', 'vehicles');
const timeline = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'generated', 'timeline.json'), 'utf8'));

if (!fs.existsSync(SOURCE_HTML)) {
  throw new Error('dist/index.html is missing; run vite build first.');
}

const source = fs.readFileSync(SOURCE_HTML, 'utf8');
const escapeHtml = (value) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const escapeAttr = (value) => escapeHtml(value).replace(/'/g, '&#39;');

function writePage(type, id, title, description, image) {
  if (!/^[a-z\d][a-z\d._-]*$/i.test(id)) throw new Error(`Invalid ${type} id: ${id}`);
  const pathName = `/${type}/${encodeURIComponent(id)}/`;
  const imagePreload = image
    ? `<link rel="preload" as="image" href="${escapeAttr(image)}">`
    : '';
  const canonical = `<link rel="canonical" href="${pathName}">\n    <meta property="og:url" content="${pathName}">\n    ${imagePreload}\n  `;

  const html = source
    .replace(/\s*<link rel="preload" as="image"[^>]*>/, '')
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
    .replace(
      /<meta\s+name="description"[\s\S]*?\/>/,
      `<meta name="description" content="${escapeAttr(description)}">`,
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:title" content="${escapeAttr(title)}">`,
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:description" content="${escapeAttr(description)}">`,
    )
    .replace('</head>', `${canonical}</head>`);

  const directory = path.join(DIST, type, id);
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, 'index.html'), html, 'utf8');
}

const gameplayDir = path.join(ROOT, 'public', 'data', 'gameplay');
for (const vehicle of timeline.vehicles) {
  const dossier = JSON.parse(fs.readFileSync(path.join(DATA_DIR, `${vehicle.id}.json`), 'utf8'));
  const gameplay = JSON.parse(fs.readFileSync(path.join(gameplayDir, 'vehicles', `${vehicle.id}.json`), 'utf8'));
  if (gameplay.id !== vehicle.id) throw new Error(`Gameplay dossier ID mismatch: ${vehicle.id}`);
  const title = `${vehicle.name} · ${vehicle.version} ${vehicle.updateName} — 战争雷霆中系载具档案`;
  const description = `${vehicle.name}（${vehicle.version} ${vehicle.updateName}，${vehicle.date}）的游戏参数调整、官方 Wiki 参数和更新日志。`;
  writePage('vehicle', vehicle.id, title, description, dossier.image?.src);
}

const { missiles } = JSON.parse(fs.readFileSync(path.join(gameplayDir, 'missiles', 'index.json'), 'utf8'));
const missileIds = new Set();
for (const missile of missiles) {
  if (!/^[a-z\d][a-z\d_-]*$/.test(missile.id) || missileIds.has(missile.id)) throw new Error(`Invalid or repeated missile ID: ${missile.id}`);
  missileIds.add(missile.id);
  const detail = JSON.parse(fs.readFileSync(path.join(gameplayDir, 'missiles', `${missile.id}.json`), 'utf8'));
  if (detail.id !== missile.id || detail.firstSeen.commit !== missile.firstSeen.commit) throw new Error(`Missile index mismatch: ${missile.id}`);
  const title = `${missile.name} · 导弹参数调整 — 战争雷霆中系载具档案`;
  const description = `${missile.name}在中系载具的解包挂载首见、配置参数调整与前后版本来源。`;
  writePage('missile', missile.id, title, description);
}

console.log(`static dossiers: ${timeline.vehicles.length} vehicles, ${missiles.length} missiles`);
