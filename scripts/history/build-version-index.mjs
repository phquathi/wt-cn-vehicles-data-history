#!/usr/bin/env node
/** Build the shared version / commit index from all fetched path histories. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyCommit, officialVersions } from './lib/channels.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const COMMITS = path.join(ROOT, 'data', 'history', 'commits');
const OUT = path.join(ROOT, 'data', 'history');

const versionMap = new Map();
const commitMap = new Map();
let fileCount = 0;
for (const file of fs.readdirSync(COMMITS).filter((name) => name.endsWith('.json')).sort()) {
  const history = JSON.parse(fs.readFileSync(path.join(COMMITS, file), 'utf8'));
  fileCount += 1;
  for (const commit of history.commits) {
    const versionMatch = String(commit.message || '').match(/(\d+\.\d+\.\d+\.\d+)/);
    const version = versionMatch ? versionMatch[0] : null;
    const channel = classifyCommit(version, commit.committerDate || commit.authorDate);
    if (version) {
      if (!versionMap.has(version)) {
        versionMap.set(version, {
          version,
          major: version.split('.').slice(0, 2).join('.'),
          commits: new Set(),
          paths: new Set(),
          firstDate: commit.committerDate || commit.authorDate,
          lastDate: commit.committerDate || commit.authorDate,
          channels: new Set(),
          channelEvidence: new Set(),
          messages: new Set(),
        });
      }
      const entry = versionMap.get(version);
      entry.commits.add(commit.sha);
      entry.paths.add(history.path);
      entry.firstDate = [entry.firstDate, commit.committerDate || commit.authorDate].filter(Boolean).sort()[0];
      entry.lastDate = [entry.lastDate, commit.committerDate || commit.authorDate].filter(Boolean).sort().at(-1);
      entry.channels.add(channel.channel);
      entry.channelEvidence.add(channel.evidence);
      entry.messages.add(commit.message);
    }
    if (!commitMap.has(commit.sha)) {
      commitMap.set(commit.sha, {
        sha: commit.sha,
        parents: commit.parents,
        authorDate: commit.authorDate,
        committerDate: commit.committerDate,
        message: commit.message,
        version,
        channel: channel.channel,
        cycle: channel.cycle,
        channelEvidence: channel.evidence,
        paths: [],
        vehicles: [],
      });
    }
    const commitEntry = commitMap.get(commit.sha);
    if (!commitEntry.paths.includes(history.path)) commitEntry.paths.push(history.path);
    if (!commitEntry.vehicles.includes(history.vehicleId)) commitEntry.vehicles.push(history.vehicleId);
  }
}

const versions = [...versionMap.values()].map((entry) => ({
  version: entry.version,
  major: entry.major,
  firstDate: entry.firstDate,
  lastDate: entry.lastDate,
  commitCount: entry.commits.size,
  pathCount: entry.paths.size,
  channels: [...entry.channels],
  channelEvidence: [...entry.channelEvidence],
  messages: [...entry.messages],
  officialMajor: officialVersions.get(entry.major) ?? null,
})).sort((a, b) => a.version.localeCompare(b.version, undefined, { numeric: true }));

const commits = [...commitMap.values()].sort((a, b) => String(a.committerDate).localeCompare(String(b.committerDate)));
const versionIndex = {
  generatedAt: new Date().toISOString(),
  repository: 'gszabi99/War-Thunder-Datamine',
  scope: 'Chinese vehicles with mapped Datamine config files',
  files: fileCount,
  uniqueCommits: commits.length,
  uniqueVersions: versions.length,
  versionRange: { first: versions[0]?.version ?? null, last: versions.at(-1)?.version ?? null },
  commitDateRange: { first: commits[0]?.committerDate ?? null, last: commits.at(-1)?.committerDate ?? null },
  formatConversions: commits.filter((commit) => String(commit.message).includes('_new_format')).length,
  versions,
  officialMajors: [...officialVersions.values()].map((entry) => ({
    version: entry.version,
    date: entry.date,
    dateType: entry.dateType,
    isDevServer: entry.isDevServer,
    name: entry.name,
  })),
};
fs.writeFileSync(path.join(OUT, 'version-index.json'), `${JSON.stringify(versionIndex, null, 2)}\n`, 'utf8');
fs.writeFileSync(path.join(OUT, 'commit-index.jsonl'), `${commits.map((commit) => JSON.stringify(commit)).join('\n')}\n`, 'utf8');
console.log({
  files: fileCount,
  uniqueCommits: commits.length,
  uniqueVersions: versions.length,
  range: versionIndex.versionRange,
  dates: versionIndex.commitDateRange,
  formatConversions: versionIndex.formatConversions,
});
