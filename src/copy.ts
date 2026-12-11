import copySource from '../content/site-copy.json';

export type CopyVars = Record<string, string | number>;

const COPY = copySource as Record<string, string>;
const missing = new Set<string>();

if (import.meta.env.DEV) {
  for (const [key, value] of Object.entries(COPY)) {
    if (typeof value !== 'string') console.warn(`[copy] ${key} is not a string`);
  }
}

/** Raw Markdown value from content/site-copy.json. */
export function copyRaw(key: string): string {
  const value = COPY[key];
  if (typeof value !== 'string') {
    if (!missing.has(key)) {
      missing.add(key);
      console.warn(`[copy] missing key: ${key}`);
    }
    return `[缺少文案 ${key}]`;
  }
  return value;
}

/** Replace {placeholders} with current values. Unknown placeholders are left visible. */
export function applyCopyVars(source: string, vars?: CopyVars): string {
  if (!vars) return source;
  return source.replace(/\{(\w+)\}/g, (match, name: string) => {
    if (!Object.prototype.hasOwnProperty.call(vars, name)) return match;
    return String(vars[name]);
  });
}

export function formatCopy(key: string, vars?: CopyVars): string {
  return applyCopyVars(copyRaw(key), vars);
}

export function copyKeys(): string[] {
  return Object.keys(COPY);
}
