#!/usr/bin/env node
/**
 * Build-time parser for data/wt_china_vehicle_timeline.md
 *
 * - Parses only the "大版本索引" and "载具发布记录" tables (plus metadata lists
 *   such as the official-link index; those are never mixed into the records).
 * - Validates schema, enums, dates, URLs, duplicate ids and cross-checks the
 *   document's own "统计（由上表计算）" table and summary line, so a stale
 *   statistics section fails the build instead of shipping inconsistent data.
 * - Writes src/generated/timeline.json (bundled into the app),
 *   public/data/timeline.json and public/data/source.md (static downloads).
 *
 * Usage:
 *   node scripts/parse-timeline.mjs           parse, validate, write
 *   node scripts/parse-timeline.mjs --check   parse, validate, report only
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_MD = path.join(ROOT, 'data', 'wt_china_vehicle_timeline.md');
const MEDIA_JSON = path.join(ROOT, 'data', 'media.json');
const OUT_APP_JSON = path.join(ROOT, 'src', 'generated', 'timeline.json');
const OUT_PUBLIC_JSON = path.join(ROOT, 'public', 'data', 'timeline.json');
const OUT_PUBLIC_SOURCE = path.join(ROOT, 'public', 'data', 'source.md');

const CHECK_ONLY = process.argv.includes('--check');

const CATEGORY = { 陆战: 'ground', 空战: 'air', 直升机: 'helicopter' };
const STATUS = { 已上线: 'live', 活动结束: 'ended', 活动进行中: 'active', 开发服: 'dev' };
const VEHICLE_DATE_TYPE = {
  正式大版本: 'release',
  独立更新: 'independent',
  商店公告: 'shop',
  活动开启: 'event-start',
  赛季开启: 'season-start',
  开发服开放: 'devserver',
};
const VERSION_DATE_TYPE = { 正式服上线: 'release', 开发服开放: 'devserver' };
const ACQUISITION = {
  研发: 'research',
  金币: 'premium',
  礼包: 'pack',
  联队: 'squadron',
  活动: 'event',
  战斗通行证: 'battlepass',
};
const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 };
const VEHICLE_HEADER = [
  '日期',
  '版本',
  '载具',
  '类别',
  '类型',
  'Rank',
  '获取方式',
  '日期类型',
  '状态',
  '活动截止',
  '官方来源',
];
const VERSION_HEADER = ['版本', '英文名称', '日期', '日期类型', '官方来源'];

const issues = [];
const warnings = [];
const fail = (message) => issues.push(message);
const warn = (message) => warnings.push(message);

/* ------------------------------------------------------------------ */
/* Markdown helpers                                                     */
/* ------------------------------------------------------------------ */

const md = fs.readFileSync(SOURCE_MD, 'utf8');
const tokens = marked.lexer(md, { gfm: true });

function findHeading(name) {
  const normalized = name.replace(/\s+/g, '');
  return tokens.find(
    (t) => t.type === 'heading' && t.depth === 2 && t.text.replace(/\s+/g, '').startsWith(normalized),
  );
}

function sectionTokens(name) {
  const heading = findHeading(name);
  if (!heading) {
    fail(`缺少二级标题「${name}」，无法解析。`);
    return [];
  }
  const start = tokens.indexOf(heading);
  const out = [];
  for (let i = start + 1; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token.type === 'heading' && token.depth <= 2) break;
    out.push(token);
  }
  return out;
}

function sectionTable(name) {
  const table = sectionTokens(name).find((t) => t.type === 'table');
  if (!table) {
    fail(`章节「${name}」中没有找到 Markdown 表格。`);
    return null;
  }
  return table;
}

const cellText = (cell) => (cell?.text ?? '').replace(/\s+/g, ' ').trim();

/**
 * marked wraps list-item inline content in a block "text" token that itself
 * carries the inline tokens. Flatten recursively so links and their labels are
 * found regardless of that nesting.
 */
function flattenInline(input, out = []) {
  for (const token of input ?? []) {
    if (!token || typeof token !== 'object') continue;
    if (token.type === 'link') {
      out.push({ type: 'link', label: (token.text ?? '').trim(), url: (token.href ?? '').trim() });
      continue;
    }
    if (token.type === 'text' || token.type === 'codespan') {
      if (Array.isArray(token.tokens) && token.tokens.length) {
        flattenInline(token.tokens, out);
      } else if (typeof token.text === 'string') {
        out.push({ type: 'text', text: token.text });
      }
      continue;
    }
    if (Array.isArray(token.tokens)) flattenInline(token.tokens, out);
  }
  return out;
}

const inlineText = (input) =>
  flattenInline(input)
    .map((t) => (t.type === 'link' ? t.label : t.text))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();

function cellLinks(cell) {
  return flattenInline(cell?.tokens)
    .filter((t) => t.type === 'link')
    .map((t) => ({ label: t.label, url: t.url }));
}

function plainText(token) {
  if (!token) return '';
  if (token.type === 'list') {
    return token.items.map((item) => item.text.trim()).join('\n');
  }
  return (token.raw ?? token.text ?? '').trim();
}

/** Convert inline markdown in a list item to a readable string (links become "label" only). */
function itemPlainText(item) {
  const text = inlineText(item.tokens);
  return text || (item.text ?? '').replace(/\s+/g, ' ').trim();
}

/* ------------------------------------------------------------------ */
/* Value validators                                                     */
/* ------------------------------------------------------------------ */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isValidCalendarDate(value) {
  if (!ISO_DATE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function checkDate(value, context) {
  if (!isValidCalendarDate(value)) {
    fail(`${context}：日期「${value}」不是合法的 YYYY-MM-DD 日历日期。`);
    return false;
  }
  return true;
}

function checkHttpsUrl(url, context) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    fail(`${context}：链接「${url}」不是合法 URL。`);
    return false;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    fail(`${context}：链接「${url}」协议为 ${parsed.protocol}，只允许 http/https。`);
    return false;
  }
  return true;
}

function checkSources(sources, context, { required = true } = {}) {
  if (!sources.length) {
    if (required) fail(`${context}：缺少官方来源链接。`);
    return;
  }
  for (const source of sources) {
    if (!source.label) fail(`${context}：来源链接缺少文字标签。`);
    checkHttpsUrl(source.url, context);
  }
}

function checkHeader(table, expected, context) {
  const actual = table.header.map(cellText);
  if (actual.length !== expected.length || actual.some((h, i) => h !== expected[i])) {
    fail(
      `${context}：表头与约定不一致。\n  期望：${expected.join(' | ')}\n  实际：${actual.join(' | ')}`,
    );
    return false;
  }
  return true;
}

const slugify = (value) =>
  value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** "研发（暂定）" -> { key: "research", qualifier: "暂定" } */
function parseAcquisition(raw, context) {
  const match = raw.match(/^([^（(]+)(?:[（(]([^）)]+)[）)])?$/);
  if (!match) {
    fail(`${context}：无法解析获取方式「${raw}」。`);
    return { key: null, qualifier: null };
  }
  const base = match[1].trim();
  const qualifier = match[2]?.trim() ?? null;
  const key = ACQUISITION[base];
  if (!key) {
    fail(`${context}：未知获取方式「${base}」，允许值：${Object.keys(ACQUISITION).join(' / ')}。`);
  }
  return { key: key ?? null, qualifier };
}

function parseRank(raw, context) {
  if (!raw || raw === '—' || raw === '-') return null;
  const normalized = raw.toUpperCase();
  if (!(normalized in ROMAN)) {
    fail(`${context}：无法解析 Rank「${raw}」，应使用罗马数字或 —。`);
    return null;
  }
  return ROMAN[normalized];
}

/* ------------------------------------------------------------------ */
/* Document metadata                                                    */
/* ------------------------------------------------------------------ */

const titleToken = tokens.find((t) => t.type === 'heading' && t.depth === 1);
const documentTitle = titleToken ? titleToken.text.trim() : '';

const introList = tokens.find((t) => t.type === 'list');
const rawNotes = introList ? introList.items.map((item) => itemPlainText(item)).filter(Boolean) : [];
if (!rawNotes.length) fail('文档开头缺少数据说明列表。');

const dataCutoffMatch = rawNotes.join('\n').match(/数据截止[：:]\s*(\d{4}-\d{2}-\d{2})/);
const dataCutoff = dataCutoffMatch?.[1] ?? '';
if (!dataCutoff) fail('无法从说明中解析「数据截止：YYYY-MM-DD」。');
else checkDate(dataCutoff, '数据截止');

const platform = rawNotes.join('\n').match(/平台[：:]\s*([^；;\n]+)/)?.[1]?.trim() ?? '';
const techTree = rawNotes.join('\n').match(/科技树[：:]\s*([^；;。\n]+)/)?.[1]?.trim() ?? '';

/* ------------------------------------------------------------------ */
/* Version index                                                        */
/* ------------------------------------------------------------------ */

const versionTable = sectionTable('大版本索引');
const versions = [];
const versionByNumber = new Map();

if (versionTable) {
  checkHeader(versionTable, VERSION_HEADER, '大版本索引');
  versionTable.rows.forEach((row, rowIndex) => {
    const context = `大版本索引第 ${rowIndex + 1} 行`;
    if (row.length !== VERSION_HEADER.length) {
      fail(`${context}：单元格数量 ${row.length}，期望 ${VERSION_HEADER.length}。`);
      return;
    }
    const version = cellText(row[0]);
    const name = cellText(row[1]);
    const date = cellText(row[2]);
    const dateType = cellText(row[3]);
    const sources = cellLinks(row[4]);

    if (!version) fail(`${context}：版本号为空。`);
    if (!name) fail(`${context}：英文名称为空。`);
    if (versionByNumber.has(version)) fail(`${context}：版本号「${version}」重复。`);
    checkDate(date, context);
    checkSources(sources, context);

    const dateTypeKey = VERSION_DATE_TYPE[dateType];
    if (!dateTypeKey) {
      fail(`${context}：未知日期类型「${dateType}」，允许值：${Object.keys(VERSION_DATE_TYPE).join(' / ')}。`);
    }

    const release = {
      version,
      name,
      date,
      dateType,
      dateTypeKey: dateTypeKey ?? null,
      sources,
      index: rowIndex,
      isDevServer: dateTypeKey === 'devserver',
    };
    versions.push(release);
    versionByNumber.set(version, release);
  });
}

const releaseVersions = versions.filter((v) => v.dateTypeKey === 'release');
const devVersions = versions.filter((v) => v.dateTypeKey === 'devserver');
if (!versions.length) fail('大版本索引中没有解析到任何版本。');

/* ------------------------------------------------------------------ */
/* Vehicle release records                                              */
/* ------------------------------------------------------------------ */

const vehicleTable = sectionTable('载具发布记录');
const vehicles = [];
const idSeen = new Map();
const nameVersionSeen = new Set();

if (vehicleTable) {
  checkHeader(vehicleTable, VEHICLE_HEADER, '载具发布记录');
  vehicleTable.rows.forEach((row, rowIndex) => {
    const context = `载具发布记录第 ${rowIndex + 1} 行`;
    if (row.length !== VEHICLE_HEADER.length) {
      fail(`${context}：单元格数量 ${row.length}，期望 ${VEHICLE_HEADER.length}。`);
      return;
    }
    const date = cellText(row[0]);
    const version = cellText(row[1]);
    const name = cellText(row[2]);
    const categoryLabel = cellText(row[3]);
    const role = cellText(row[4]);
    const rankRaw = cellText(row[5]);
    const acquisitionRaw = cellText(row[6]);
    const dateType = cellText(row[7]);
    const statusRaw = cellText(row[8]);
    const eventEndRaw = cellText(row[9]);
    const sources = cellLinks(row[10]);

    if (!name) fail(`${context}：载具名称为空。`);
    checkDate(date, context);
    checkSources(sources, context);

    const category = CATEGORY[categoryLabel];
    if (!category) {
      fail(`${context}：未知类别「${categoryLabel}」，允许值：${Object.keys(CATEGORY).join(' / ')}。`);
    }
    const statusKey = STATUS[statusRaw];
    if (!statusKey) {
      fail(`${context}：未知状态「${statusRaw}」，允许值：${Object.keys(STATUS).join(' / ')}。`);
    }
    const dateTypeKey = VEHICLE_DATE_TYPE[dateType];
    if (!dateTypeKey) {
      fail(`${context}：未知日期类型「${dateType}」，允许值：${Object.keys(VEHICLE_DATE_TYPE).join(' / ')}。`);
    }

    const rank = parseRank(rankRaw, context);
    const { key: acquisitionKey, qualifier } = parseAcquisition(acquisitionRaw, context);

    let eventEnd = null;
    if (eventEndRaw && eventEndRaw !== '—' && eventEndRaw !== '-') {
      if (checkDate(eventEndRaw, `${context} 活动截止`)) eventEnd = eventEndRaw;
    }

    const versionMeta = versionByNumber.get(version);
    if (!versionMeta) {
      fail(`${context}：版本「${version}」不在大版本索引中。`);
    }

    if (versionMeta && dateTypeKey === 'release') {
      if (date !== versionMeta.date) {
        fail(
          `${context}：标记为「正式大版本」的记录日期 ${date} 与版本 ${version} 的上线日 ${versionMeta.date} 不一致。` +
            ' 独立活动/商店公告请使用对应日期类型。',
        );
      }
      if (!versionMeta.isDevServer && versionMeta.dateTypeKey !== 'release') {
        fail(`${context}：版本 ${version} 的索引日期类型为「${versionMeta.dateType}」，与载具记录「${dateType}」不一致。`);
      }
    }
    if (dateTypeKey === 'devserver') {
      if (!versionMeta?.isDevServer) {
        fail(`${context}：标记为「开发服开放」的记录所对应版本 ${version} 不是开发服版本。`);
      }
      if (statusKey !== 'dev') {
        fail(`${context}：开发服记录的状态应为「开发服」，实际为「${statusRaw}」。`);
      }
    }
    if (statusKey === 'dev' && dateTypeKey !== 'devserver') {
      fail(`${context}：状态为「开发服」的记录日期类型必须为「开发服开放」。`);
    }

    const slug = slugify(name);
    if (!slug) {
      fail(`${context}：载具名称「${name}」无法生成稳定 ID（需要至少一个拉丁字母或数字）。`);
    }
    const id = `${version}-${slug}`;
    if (idSeen.has(id)) {
      fail(`${context}：生成的 ID「${id}」与第 ${idSeen.get(id) + 1} 行重复。`);
    } else {
      idSeen.set(id, rowIndex);
    }
    const nameVersionKey = `${version}::${name}`;
    if (nameVersionSeen.has(nameVersionKey)) {
      fail(`${context}：版本 ${version} 中载具「${name}」重复。`);
    }
    nameVersionSeen.add(nameVersionKey);

    vehicles.push({
      id,
      date,
      version,
      updateName: versionMeta?.name ?? '',
      name,
      category: category ?? 'ground',
      role,
      rank,
      acquisition: acquisitionRaw,
      acquisitionKey: acquisitionKey ?? 'research',
      acquisitionQualifier: qualifier,
      dateType,
      dateTypeKey: dateTypeKey ?? 'release',
      status: statusRaw,
      statusKey: statusKey ?? 'live',
      eventEnd,
      sources,
      sourceIndex: rowIndex,
      versionIndex: versionMeta?.index ?? 0,
    });
  });
}

/* ------------------------------------------------------------------ */
/* Stable ordering                                                      */
/* ------------------------------------------------------------------ */

const dateValue = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

vehicles.sort(
  (a, b) =>
    dateValue(a.date) - dateValue(b.date) ||
    a.versionIndex - b.versionIndex ||
    a.sourceIndex - b.sourceIndex,
);

/* ------------------------------------------------------------------ */
/* Computed statistics + cross-check the document's own stats table     */
/* ------------------------------------------------------------------ */

const stats = {
  totalVehicles: vehicles.length,
  totalVersions: versions.length,
  releaseVersions: releaseVersions.length,
  devVersions: devVersions.length,
  liveVehicles: vehicles.filter((v) => v.statusKey === 'live').length,
  endedVehicles: vehicles.filter((v) => v.statusKey === 'ended').length,
  activeVehicles: vehicles.filter((v) => v.statusKey === 'active').length,
  devVehicles: vehicles.filter((v) => v.statusKey === 'dev').length,
  categories: {
    ground: vehicles.filter((v) => v.category === 'ground').length,
    air: vehicles.filter((v) => v.category === 'air').length,
    helicopter: vehicles.filter((v) => v.category === 'helicopter').length,
  },
  years: [],
  firstDate: vehicles.length ? vehicles[0].date : '',
  lastDate: vehicles.length ? vehicles[vehicles.length - 1].date : '',
};

const yearMap = new Map();
for (const vehicle of vehicles) {
  const year = vehicle.date.slice(0, 4);
  if (!yearMap.has(year)) yearMap.set(year, { year, ground: 0, air: 0, helicopter: 0, total: 0 });
  const entry = yearMap.get(year);
  entry[vehicle.category] += 1;
  entry.total += 1;
}
stats.years = [...yearMap.values()].sort((a, b) => a.year.localeCompare(b.year));

const statsTable = sectionTable('统计（由上表计算）');
if (statsTable) {
  const expectedHeader = ['年份', '陆战', '空战', '直升机', '合计'];
  checkHeader(statsTable, expectedHeader, '统计（由上表计算）');
  let grandTotal = 0;
  let categoryTotals = { ground: 0, air: 0, helicopter: 0 };
  let tableTotalRow = null;

  statsTable.rows.forEach((row, rowIndex) => {
    if (row.length !== expectedHeader.length) {
      fail(`统计表第 ${rowIndex + 1} 行：单元格数量 ${row.length}，期望 ${expectedHeader.length}。`);
      return;
    }
    const label = cellText(row[0]);
    const numbers = [1, 2, 3, 4].map((i) => Number(cellText(row[i])));
    if (numbers.some((n) => !Number.isInteger(n) || n < 0)) {
      fail(`统计表第 ${rowIndex + 1} 行：存在非整数数值。`);
      return;
    }
    const [ground, air, helicopter, total] = numbers;
    if (ground + air + helicopter !== total) {
      fail(`统计表第 ${rowIndex + 1} 行（${label}）：分类合计 ${ground + air + helicopter} 与「合计」${total} 不一致。`);
    }
    if (label === '总计') {
      tableTotalRow = { ground, air, helicopter, total };
      return;
    }
    const year = label.match(/^(\d{4})/)?.[1];
    if (!year) {
      fail(`统计表第 ${rowIndex + 1} 行：无法从「${label}」解析年份。`);
      return;
    }
    const computed = yearMap.get(year);
    if (!computed) {
      fail(`统计表包含 ${year}，但载具记录中没有该年份的数据。`);
      return;
    }
    computed.label = label;
    if (computed.ground !== ground || computed.air !== air || computed.helicopter !== helicopter || computed.total !== total) {
      fail(
        `统计表 ${year} 年数据与记录不一致：表内 ${ground}/${air}/${helicopter}/${total}，` +
          `实际 ${computed.ground}/${computed.air}/${computed.helicopter}/${computed.total}。`,
      );
    }
    grandTotal += total;
    categoryTotals = {
      ground: categoryTotals.ground + ground,
      air: categoryTotals.air + air,
      helicopter: categoryTotals.helicopter + helicopter,
    };
  });

  if (!tableTotalRow) {
    fail('统计表缺少「总计」行。');
  } else {
    if (tableTotalRow.total !== grandTotal) {
      fail(`统计表「总计」${tableTotalRow.total} 与各年份合计 ${grandTotal} 不一致。`);
    }
    if (tableTotalRow.total !== vehicles.length) {
      fail(`统计表「总计」${tableTotalRow.total} 与解析出的载具记录数 ${vehicles.length} 不一致。`);
    }
    for (const key of ['ground', 'air', 'helicopter']) {
      if (tableTotalRow[key] !== stats.categories[key]) {
        fail(`统计表「总计」的 ${key} 数量 ${tableTotalRow[key]} 与实际 ${stats.categories[key]} 不一致。`);
      }
      if (categoryTotals[key] !== stats.categories[key]) {
        fail(`统计表各年份 ${key} 合计 ${categoryTotals[key]} 与实际 ${stats.categories[key]} 不一致。`);
      }
    }
  }

  const summaryText = sectionTokens('统计（由上表计算）')
    .filter((t) => t.type === 'list')
    .flatMap((t) => t.items.map(itemPlainText))
    .join(' ');
  const readCount = (label) => {
    const match = summaryText.match(new RegExp(`${label}[：:]\\s*(\\d+)`));
    return match ? Number(match[1]) : null;
  };
  const statedRecords = readCount('记录数');
  const statedDev = readCount('开发服');
  const statedActive = readCount('活动进行中');
  const statedRest = readCount('其余已上线或历史活动记录');

  if (statedRecords === null) warn('统计摘要中未找到「记录数」数值，跳过该项交叉校验。');
  else if (statedRecords !== vehicles.length) fail(`统计摘要「记录数」为 ${statedRecords}，实际解析 ${vehicles.length} 条。`);

  if (statedDev !== null && statedDev !== stats.devVehicles) {
    fail(`统计摘要「开发服」为 ${statedDev}，实际 ${stats.devVehicles} 条开发服记录。`);
  }
  if (statedActive !== null && statedActive !== stats.activeVehicles) {
    fail(`统计摘要「活动进行中」为 ${statedActive}，实际 ${stats.activeVehicles} 条。`);
  }
  if (statedRest !== null && statedRest !== vehicles.length - stats.devVehicles - stats.activeVehicles) {
    fail(
      `统计摘要「其余已上线或历史活动记录」为 ${statedRest}，实际 ${
        vehicles.length - stats.devVehicles - stats.activeVehicles
      } 条。`,
    );
  }
} else {
  warn('未找到「统计（由上表计算）」章节，跳过统计交叉校验。');
}

/* ------------------------------------------------------------------ */
/* Official links                                                       */
/* ------------------------------------------------------------------ */

const officialLinks = [];
for (const token of sectionTokens('官方资料入口')) {
  if (token.type !== 'list') continue;
  for (const item of token.items) {
    const links = flattenInline(item.tokens).filter((t) => t.type === 'link');
    if (!links.length) {
      fail(`官方资料入口：「${itemPlainText(item)}」缺少链接。`);
      continue;
    }
    const link = links[0];
    checkHttpsUrl(link.url, `官方资料入口「${link.label}」`);
    officialLinks.push({ label: link.label, url: link.url });
  }
}
if (!officialLinks.length) fail('「官方资料入口」章节中没有解析到链接。');

/* ------------------------------------------------------------------ */
/* Optional media manifest                                              */
/* ------------------------------------------------------------------ */

function validateMediaEntry(entry, context) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    fail(`${context}：条目必须是对象。`);
    return null;
  }
  const { src, width, height, alt, license, sourcePage } = entry;
  if (typeof src !== 'string' || !src.startsWith('/assets/')) {
    fail(`${context}：src 必须是本站 /assets/ 下的相对路径，禁止外链或热链。`);
    return null;
  }
  if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
    fail(`${context}：width/height 必须是正整数。`);
  }
  if (typeof alt !== 'string' || !alt.trim()) fail(`${context}：alt 不能为空。`);
  if (typeof license !== 'string' || !license.trim()) fail(`${context}：license 不能为空。`);
  if (typeof sourcePage !== 'string' || !checkHttpsUrl(sourcePage, context)) {
    fail(`${context}：sourcePage 必须是 http/https 来源页。`);
  }
  const publicRoot = path.join(ROOT, 'public');
  const localFile = path.resolve(publicRoot, src.replace(/^\/+/, ''));
  if (!localFile.startsWith(`${publicRoot}${path.sep}`) || !fs.existsSync(localFile)) {
    fail(`${context}：本地图片文件不存在（${src}）。`);
  }
  return { src, width, height, alt, license, sourcePage };
}

let mediaItems = {};
let mediaHero = null;
if (fs.existsSync(MEDIA_JSON)) {
  try {
    const manifest = JSON.parse(fs.readFileSync(MEDIA_JSON, 'utf8'));
    mediaItems = manifest.items ?? {};
    if (typeof mediaItems !== 'object' || Array.isArray(mediaItems)) {
      fail('data/media.json 的 items 必须是对象（key 为载具 ID）。');
      mediaItems = {};
    }
    if (manifest.hero !== undefined && manifest.hero !== null) {
      mediaHero = validateMediaEntry(manifest.hero, 'data/media.json「hero」');
    }
    const vehicleIds = new Set(vehicles.map((v) => v.id));
    const sanitizedItems = {};
    for (const [id, entry] of Object.entries(mediaItems)) {
      const context = `data/media.json「${id}」`;
      if (!vehicleIds.has(id)) fail(`${context}：没有对应的载具记录 ID。`);
      const validated = validateMediaEntry(entry, context);
      if (validated) sanitizedItems[id] = validated;
    }
    mediaItems = sanitizedItems;
  } catch (error) {
    fail(`无法解析 data/media.json：${error instanceof Error ? error.message : String(error)}`);
  }
} else {
  warn('未找到 data/media.json，所有载具将按缺图处理。');
}

/* ------------------------------------------------------------------ */
/* Report                                                               */
/* ------------------------------------------------------------------ */

const uniqueDates = new Set(vehicles.map((v) => v.date));
const duplicateIds = vehicles.length - new Set(vehicles.map((v) => v.id)).size;

if (issues.length) {
  console.error(`\n✖ 数据校验失败，共 ${issues.length} 个问题：\n`);
  issues.forEach((issue, i) => console.error(`  ${i + 1}. ${issue}`));
  console.error('\n构建终止。请修正 data/wt_china_vehicle_timeline.md 或 data/media.json 后重试。\n');
  process.exit(1);
}

const payload = {
  generatedAt: new Date().toISOString(),
  dataCutoff,
  title: documentTitle,
  platform,
  techTree,
  notes: rawNotes,
  versions,
  releaseVersions,
  vehicles,
  stats,
  officialLinks,
  media: mediaItems,
  heroMedia: mediaHero,
  source: {
    file: 'data/wt_china_vehicle_timeline.md',
    jsonDownload: '/data/timeline.json',
    sourceDownload: '/data/source.md',
    uniqueDates: uniqueDates.size,
    duplicateIds,
  },
};

if (!CHECK_ONLY) {
  fs.mkdirSync(path.dirname(OUT_APP_JSON), { recursive: true });
  fs.mkdirSync(path.dirname(OUT_PUBLIC_JSON), { recursive: true });
  fs.writeFileSync(OUT_APP_JSON, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  fs.writeFileSync(OUT_PUBLIC_JSON, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  fs.copyFileSync(SOURCE_MD, OUT_PUBLIC_SOURCE);
}

const yearSummary = stats.years
  .map((y) => `${y.year}:${y.total}`)
  .join('  ');
console.log(`\n✔ 数据校验通过${CHECK_ONLY ? '（--check，未写入文件）' : ''}`);
console.log(`  载具记录        ${stats.totalVehicles} 条（陆战 ${stats.categories.ground} / 空战 ${stats.categories.air} / 直升机 ${stats.categories.helicopter}）`);
console.log(`  版本            ${stats.totalVersions} 个（正式 ${stats.releaseVersions} + 开发服 ${stats.devVersions}）`);
console.log(`  状态            已上线 ${stats.liveVehicles} / 历史活动 ${stats.endedVehicles} / 进行中 ${stats.activeVehicles} / 开发服 ${stats.devVehicles}`);
console.log(`  年份            ${yearSummary}`);
console.log(`  日期范围        ${stats.firstDate} → ${stats.lastDate}（${uniqueDates.size} 个不同日期）`);
console.log(`  唯一 ID         ${new Set(vehicles.map((v) => v.id)).size} 个`);
console.log(`  官方资料入口    ${officialLinks.length} 个`);
console.log(`  图片清单        ${Object.keys(mediaItems).length} 条 + 首屏 ${mediaHero ? 1 : 0} 条`);
if (warnings.length) {
  console.log('\n  提示：');
  warnings.forEach((w) => console.log(`  · ${w}`));
}
if (!CHECK_ONLY) {
  console.log(`\n  写入 ${path.relative(ROOT, OUT_APP_JSON)}`);
  console.log(`  写入 ${path.relative(ROOT, OUT_PUBLIC_JSON)}`);
  console.log(`  写入 ${path.relative(ROOT, OUT_PUBLIC_SOURCE)}\n`);
}
