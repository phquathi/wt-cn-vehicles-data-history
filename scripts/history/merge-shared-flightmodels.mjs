#!/usr/bin/env node
/**
 * Merge substantive, same-channel shared flight-model changes into each
 * vehicle's standardized config history. Attribution uses the explicit
 * current-reference mapping from the shared manifest, not a guess.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { interpretChange, valueSummary } from './lib/interpret.mjs';
import { classifyFocus } from './lib/focus.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHARED = path.join(ROOT, 'data', 'history', 'shared', 'flightmodels', 'changes');
const CONFIG = path.join(ROOT, 'public', 'data', 'history');
const LABELS = {
  Aerodynamics: '气动',
  EngineType0: '发动机 0',
  EngineType1: '发动机 1',
  Engine0: '发动机 0',
  Engine1: '发动机 1',
  Mass: '质量',
  Autopilot: '自动驾驶',
  Instructor: '飞行 Instructor',
  Focus: '重心',
  Gear: '起落架',
  Areas: '面积',
  Passport: '飞行护照',
  Flaps: '襟翼',
  Wingspan: '翼展',
  Length: '长度',
  Vne: '最大速度限制',
  VneMach: '最大马赫限制',
  PropellerType0: '螺旋桨 0',
  PropellerType1: '螺旋桨 1',
  AvailableControls: '可用操纵面',
  FlyByWire: '电传操纵',
};

function label(field) {
  if (!field) return '飞行模型文件';
  const parts = field.split('.');
  const root = LABELS[parts[0]] ?? parts[0];
  const tail = parts.at(-1) ?? '';
  return `${root} / ${tail}`;
}

function text(value) {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'true（是）' : 'false（否）';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'object') {
    if ('present' in value && value.present === false) return '缺失';
    if ('present' in value && value.present === true) return `存在（${value.bytes ?? '?'} bytes）`;
    return valueSummary(value);
  }
  return String(value);
}

const byVehicle = new Map();
const summary = { paths: 0, changes: 0, substantive: 0, vehicles: 0, commits: 0 };
for (const file of fs.readdirSync(SHARED).filter((name) => name.endsWith('.json')).sort()) {
  const data = JSON.parse(fs.readFileSync(path.join(SHARED, file), 'utf8'));
  summary.paths += 1;
  const substantive = data.changes.filter((change) =>
    !change.crossChannel &&
    !(change.noiseFlags || []).includes('cross-channel-comparison') &&
    !['file-created', 'file-absent'].includes(change.changeType),
  );
  summary.changes += data.changes.length;
  summary.substantive += substantive.length;
  if (!substantive.length) continue;
  const commits = new Map();
  for (const change of substantive) {
    const key = change.commitSha;
    if (!commits.has(key)) {
      commits.set(key, {
        commitSha: key,
        version: change.version,
        previousVersion: change.fromVersion,
        date: change.date,
        channel: change.channel,
        previousChannel: change.fromChannel,
        comparisonType: 'same-channel',
        sourceUrl: change.sourceUrl,
        previousSourceUrl: change.rawFromUrl,
        officialSourceUrl: null,
        changeCount: 0,
        categories: {},
        changes: [],
        dependencyType: 'shared-flight-model',
        dependencyPath: data.path,
        mappingNote: data.vehicleMapping?.note ?? null,
      });
    }
    const commit = commits.get(key);
    const fieldLabel = label(change.field);
    commit.changeCount += 1;
    commit.categories['flight-model'] = (commit.categories['flight-model'] ?? 0) + 1;
    commit.__allChanges ??= [];
    const semantic = interpretChange({
      fieldPath: change.field || '/',
      fieldKey: change.field ? change.field.split('.').at(-1) : 'file',
      fieldLabel,
      unit: '',
      changeType: change.changeType,
      oldValue: change.oldValue,
      newValue: change.newValue,
      oldText: text(change.oldValue),
      newText: text(change.newValue),
      direction: 'neutral',
      category: 'flight-model',
    });
    commit.__allChanges.push({
      fieldPath: change.field || '/',
      fieldLabel,
      fieldKey: change.field ? change.field.split('.').at(-1) : 'file',
      unit: '',
      changeType: change.changeType,
      oldValue: change.oldValue,
      newValue: change.newValue,
      oldText: text(change.oldValue),
      newText: text(change.newValue),
      category: 'mobility',
      categoryLabel: '飞行模型',
      subcategory: 'flight-model',
      direction: 'neutral',
      focus: classifyFocus({ fieldPath: change.field || '/', fieldKey: change.field ? change.field.split('.').at(-1) : 'file', fieldLabel, category: 'mobility' }),
      interpretation: semantic.interpretation,
      impact: semantic.impact,
      deltaText: semantic.delta,
      classificationStatus: 'classified',
      noiseFlags: change.noiseFlags || [],
      sourceUrl: change.sourceUrl,
    });
  }
  for (const commit of commits.values()) {
    const all = commit.__allChanges ?? [];
    delete commit.__allChanges;
    commit.changes = all;
  }
  for (const vehicleId of data.vehicles) {
    if (!byVehicle.has(vehicleId)) byVehicle.set(vehicleId, []);
    byVehicle.get(vehicleId).push({
      path: data.path,
      coverage: data.coverage,
      vehicles: data.vehicles,
      mappingBasis: data.vehicleMapping?.basis ?? null,
      note: data.vehicleMapping?.note ?? null,
      commits: [...commits.values()].sort((a, b) => String(b.date).localeCompare(String(a.date))),
    });
  }
}

for (const [vehicleId, models] of byVehicle) {
  const file = path.join(CONFIG, `${vehicleId}.json`);
  if (!fs.existsSync(file)) continue;
  const config = JSON.parse(fs.readFileSync(file, 'utf8'));
  const allCommits = models.flatMap((model) => model.commits);
  config.shared = {
    flightModels: models,
    totals: {
      files: models.length,
      commits: allCommits.length,
      changes: allCommits.reduce((sum, commit) => sum + commit.changeCount, 0),
    },
  };
  fs.writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  summary.vehicles += 1;
  summary.commits += allCommits.length;
}
fs.writeFileSync(path.join(ROOT, 'data', 'history', 'shared', 'flightmodels', 'merged-summary.json'), `${JSON.stringify({ ...summary, generatedAt: new Date().toISOString() }, null, 2)}\n`, 'utf8');
console.log(summary);
