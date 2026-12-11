/**
 * Parse historical War Thunder Datamine .blkx payloads.
 *
 * Modern files are JSON objects. Early files are arrays of single-key objects,
 * e.g. [{"model":"x"},{"mass":50000}]. Both are normalized to a JSON object,
 * while the legacy shape is recorded so a format migration can be flagged.
 */
import crypto from 'node:crypto';

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function stripComments(text) {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (inString) {
      out += char;
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
      out += char;
      continue;
    }
    if (char === '/' && next === '/') {
      while (index < text.length && text[index] !== '\n') index += 1;
      out += '\n';
      continue;
    }
    if (char === '/' && next === '*') {
      index += 2;
      while (index < text.length && !(text[index] === '*' && text[index + 1] === '/')) index += 1;
      index += 1;
      continue;
    }
    out += char;
  }
  return out;
}

function tolerantJson(text) {
  const cleaned = stripComments(text)
    .replace(/\bNaN\b/g, 'null')
    .replace(/-?\bInfinity\b/g, 'null')
    .replace(/,\s*([}\]])/g, '$1');
  return JSON.parse(cleaned);
}

function legacyMap(value) {
  if (!Array.isArray(value) || value.length === 0) return null;
  if (!value.every((item) => isPlainObject(item) && Object.keys(item).length === 1)) return null;
  return value.map((item) => Object.keys(item)[0]);
}

function normalize(value, pointer, flags) {
  if (Array.isArray(value)) {
    const keys = legacyMap(value);
    if (keys) {
      flags.legacyMapPointers.push(pointer || '/');
      const grouped = new Map();
      for (const item of value) {
        const [key, child] = Object.entries(item)[0];
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key).push(normalize(child, `${pointer}/${key.replaceAll('~', '~0').replaceAll('/', '~1')}`, flags));
      }
      const object = {};
      for (const [key, values] of grouped) {
        if (values.length > 1) {
          flags.duplicateLegacyKeys.push(`${pointer || '/'}/${key}`);
          const unique = [...new Map(values.map((entry) => [JSON.stringify(entry), entry])).values()];
          object[key] = unique.length === 1 ? unique[0] : unique;
        } else {
          object[key] = values[0];
        }
      }
      return object;
    }
    return value.map((item, index) => normalize(item, `${pointer}/${index}`, flags));
  }
  if (isPlainObject(value)) {
    const object = {};
    for (const [key, child] of Object.entries(value)) {
      object[key] = normalize(child, `${pointer}/${key.replaceAll('~', '~0').replaceAll('/', '~1')}`, flags);
    }
    return object;
  }
  return value;
}

export function parseBlkx(text) {
  const flags = { legacyMapPointers: [], duplicateLegacyKeys: [], parseMode: 'json', error: null };
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    try {
      raw = tolerantJson(text);
      flags.parseMode = 'tolerant-json';
    } catch (error) {
      flags.parseMode = 'failed';
      flags.error = error.message;
      return { value: null, flags };
    }
  }
  const value = normalize(raw, '', flags);
  flags.format = Array.isArray(raw) && flags.legacyMapPointers.includes('/') ? 'legacy-map-array' : 'object';
  flags.sha256 = crypto.createHash('sha256').update(text, 'utf8').digest('hex');
  return { value, flags };
}

export function stableHash(value) {
  return crypto.createHash('sha1').update(stableStringify(value), 'utf8').digest('hex');
}

export function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
}
