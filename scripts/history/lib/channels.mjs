/**
 * Classify commit versions into release/dev channels without pretending the
 * commit date is an official release date. Official major dates come from the
 * project's timeline; even minor versions are dev branches by convention.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const timeline = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'generated', 'timeline.json'), 'utf8'));
const versions = new Map(timeline.versions.map((version) => [version.version, version]));

export function parseGameVersion(value) {
  if (!value) return null;
  const match = String(value).match(/(\d+)\.(\d+)\.(\d+)\.(\d+)/);
  if (!match) return null;
  return {
    raw: match[0],
    major: `${match[1]}.${match[2]}`,
    majorNumber: Number(`${match[1]}${String(match[2]).padStart(2, '0')}`),
    minor: Number(match[2]),
    build: Number(match[3]),
    patch: Number(match[4]),
  };
}

export function classifyCommit(versionValue, commitDate) {
  const version = parseGameVersion(versionValue);
  if (!version) {
    return {
      channel: 'unknown',
      cycle: 'unknown',
      evidence: 'version-not-parsed',
      version: null,
    };
  }
  const official = versions.get(version.major);
  const day = commitDate ? commitDate.slice(0, 10) : null;
  if (!official) {
    return {
      channel: version.minor % 2 === 0 ? 'dev' : 'unknown',
      cycle: `dev:${version.major}`,
      evidence: 'major-not-in-timeline',
      version,
    };
  }
  if (official.isDevServer) {
    return { channel: 'dev', cycle: `dev:${version.major}`, evidence: 'timeline-dev-version', version };
  }
  if (version.minor % 2 === 0) {
    return { channel: 'dev', cycle: `dev:${version.major}`, evidence: 'even-minor-dev-series', version };
  }
  if (day && day < official.date) {
    return { channel: 'dev', cycle: `dev:${version.major}`, evidence: 'before-official-major-date', version };
  }
  return { channel: 'live', cycle: 'live', evidence: 'on-or-after-official-major-date', version };
}

export const officialVersions = versions;
