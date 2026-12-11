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

let created = 0;
for (const vehicle of timeline.vehicles) {
  const dossierFile = path.join(DATA_DIR, `${vehicle.id}.json`);
  if (!fs.existsSync(dossierFile)) {
    throw new Error(
      `Missing vehicle dossier ${vehicle.id}.json. Regenerate data/vehicles before building.`,
    );
  }

  const dossier = JSON.parse(fs.readFileSync(dossierFile, 'utf8'));
  const pathName = `/vehicle/${encodeURIComponent(vehicle.id)}/`;
  const title = `${vehicle.name} · ${vehicle.version} ${vehicle.updateName} — 战争雷霆中系载具档案`;
  const description = `${vehicle.name}（${vehicle.version} ${vehicle.updateName}，${vehicle.date}）的官方 Wiki 参数、Rank、战斗评分，以及官方更新日志中的参数变更记录。${dossier.sections.length ? '' : '该载具暂无 Wiki 参数快照。'}`;
  const imagePreload = dossier.image?.src
    ? `<link rel="preload" as="image" href="${escapeAttr(dossier.image.src)}">`
    : '';
  const canonical = `<link rel="canonical" href="${pathName}">\n    <meta property="og:url" content="${pathName}">\n    ${imagePreload}\n  `;

  let html = source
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

  const directory = path.join(DIST, 'vehicle', vehicle.id);
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, 'index.html'), html, 'utf8');
  created += 1;
}

console.log(`vehicle dossiers: ${created} static pages generated`);
