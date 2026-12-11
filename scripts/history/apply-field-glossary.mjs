#!/usr/bin/env node
/**
 * Apply the cached field glossary to every standardized config change.
 * The concrete numeric/text delta is generated per change; the field meaning
 * and general effect are reused from the glossary.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { valueSummary } from './lib/interpret.mjs';
import { classifyFocus } from './lib/focus.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const HISTORY = path.join(ROOT, 'public', 'data', 'history');
const glossary = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'history', 'field-glossary', 'glossary.json'), 'utf8'));
const byId = new Map(glossary.entries.map((entry) => [entry.id, entry]));

function normalize(fieldPath) {
  const normalized = String(fieldPath || '')
    .replace(/\/\d+(?=\/|$)/g, '/[]')
    .replace(/\[\d+\]/g, '[]')
    .replace(/#\d+$/g, '#[]');
  const parts = normalized.split(/[./]/).filter(Boolean);
  return { root: parts[0] || '(root)', key: parts.at(-1) || '(root)' };
}

function directionSentence(direction) {
  if (direction === 'buff') return '按当前字段方向规则，这是增强向。';
  if (direction === 'nerf') return '按当前字段方向规则，这是削弱向。';
  return '';
}

function changeSentence(change, entry) {
  if (change.changeType === 'added') {
    const summary = valueSummary(change.newValue);
    return /^(对象|数组)/.test(summary)
      ? `本次新增「${entry.label}」，${summary}。`
      : `本次新增「${entry.label}」（${summary}）。`;
  }
  if (change.changeType === 'removed') {
    const summary = valueSummary(change.oldValue);
    return /^(对象|数组)/.test(summary)
      ? `本次移除「${entry.label}」，${summary}。`
      : `本次移除「${entry.label}」（${summary}）。`;
  }
  if (change.changeType === 'type_changed') {
    return `本次「${entry.label}」由 ${change.oldText} 变为 ${change.newText}，类型/结构发生变化。`;
  }
  if (typeof change.oldValue === 'number' && typeof change.newValue === 'number') {
    const delta = change.deltaText ? `，变化 ${change.deltaText}` : '';
    return `本次由 ${change.oldText} 变为 ${change.newText}${delta}。`;
  }
  if (typeof change.oldValue === 'boolean' && typeof change.newValue === 'boolean') {
    return `本次由 ${change.oldValue ? '开启' : '关闭'} 变为 ${change.newValue ? '开启' : '关闭'}。`;
  }
  return `本次由 ${change.oldText} 变为 ${change.newText}。`;
}

const stats = { total: 0, matched: 0, fallback: 0, byConfidence: {}, byImpact: {} };
function applyList(changes) {
  for (const change of changes) {
    stats.total += 1;
    const { root, key } = normalize(change.fieldPath);
    const entry = byId.get(`${root}|${key}`);
    if (!entry) {
      stats.fallback += 1;
      change.aiMeaning = '该字段尚未建立专用解释。';
      change.aiEffect = '保留原始配置，不自动判断强弱。';
      change.aiChange = changeSentence(change, { label: change.fieldLabel || change.fieldKey || '字段' });
      change.aiDirection = directionSentence(change.direction);
      change.aiConfidence = 'low';
      change.interpretation = `${change.aiMeaning} ${change.aiChange} ${change.aiEffect} ${change.aiDirection}`.trim();
      change.glossaryId = null;
      change.focus = classifyFocus({
        fieldPath: change.fieldPath,
        fieldKey: change.fieldKey,
        fieldLabel: change.fieldLabel,
        category: change.category,
      });
      continue;
    }
    stats.matched += 1;
    stats.byConfidence[entry.confidence] = (stats.byConfidence[entry.confidence] ?? 0) + 1;
    stats.byImpact[entry.impactKind] = (stats.byImpact[entry.impactKind] ?? 0) + 1;
    change.fieldLabel = entry.label;
    change.aiMeaning = entry.plain;
    change.aiEffect = entry.effect;
    change.aiChange = changeSentence(change, entry);
    change.aiDirection = directionSentence(change.direction);
    change.aiConfidence = entry.confidence;
    change.interpretation = `${entry.plain} ${change.aiChange} ${entry.effect} ${change.aiDirection}`.replace(/\s+/g, ' ').trim();
    change.glossaryId = entry.id;
    if (!change.focus) {
      change.focus = classifyFocus({
        fieldPath: change.fieldPath,
        fieldKey: change.fieldKey,
        fieldLabel: change.fieldLabel,
        category: change.category,
      });
    }
  }
}

for (const file of fs.readdirSync(HISTORY).filter((name) => name.endsWith('.json') && name !== 'index.json' && name !== 'field-glossary.json')) {
  const target = path.join(HISTORY, file);
  const config = JSON.parse(fs.readFileSync(target, 'utf8'));
  for (const commit of config.commits) applyList(commit.changes);
  for (const model of config.shared?.flightModels ?? []) {
    for (const commit of model.commits) applyList(commit.changes);
  }
  fs.writeFileSync(target, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
}

fs.writeFileSync(path.join(ROOT, 'data', 'history', 'field-glossary', 'apply-summary.json'), `${JSON.stringify({ ...stats, generatedAt: new Date().toISOString() }, null, 2)}\n`, 'utf8');
console.log(stats);
