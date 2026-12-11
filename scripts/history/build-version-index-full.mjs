#!/usr/bin/env node
/** Build the complete tag/commit version index for the Datamine master branch. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyCommit, officialVersions } from './lib/channels.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SOURCE = path.join(ROOT, 'data', 'history', 'source');
const OUT = path.join(ROOT, 'data', 'history');
const tags = JSON.parse(fs.readFileSync(path.join(SOURCE, 'tags.json'), 'utf8')).tags;
const commits = JSON.parse(fs.readFileSync(path.join(SOURCE, 'commits.json'), 'utf8')).commits;
const bySha = new Map(commits.map((commit) => [commit.sha, commit]));

const versions = [];
const missingTags = [];
const nonsemver = [];
for (const tag of tags) {
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(tag.name)) { nonsemver.push(tag); continue; }
  const commit = bySha.get(tag.sha);
  if (!commit) { missingTags.push(tag); continue; }
  const [major, minor] = tag.name.split('.');
  if (Number(major) < 2 || (Number(major) === 2 && Number(minor) < 17)) continue;
  const channel = classifyCommit(tag.name, commit.committerDate);
  versions.push({
    version: tag.name,
    major: `${major}.${minor}`,
    tag: tag.name,
    commitSha: tag.sha,
    parents: commit.parents,
    commitDate: commit.committerDate,
    authorDate: commit.authorDate,
    message: commit.message,
    channel: channel.channel,
    channelCycle: channel.cycle,
    channelEvidence: channel.evidence,
    officialMajor: officialVersions.get(`${major}.${minor}`) ?? null,
    sourceUrl: commit.url,
  });
}
versions.sort((a, b) => a.version.localeCompare(b.version, undefined, { numeric: true }));
const versionNames = new Set(versions.map((version) => version.version));
const untagged = commits.filter((commit) => !tags.some((tag) => tag.sha === commit.sha));
const majorMap = new Map();
for (const version of versions) {
  if (!majorMap.has(version.major)) {
    majorMap.set(version.major, {
      major: version.major,
      versions: 0,
      firstVersion: version.version,
      lastVersion: version.version,
      firstCommitDate: version.commitDate,
      lastCommitDate: version.commitDate,
      channels: new Set(),
      official: version.officialMajor,
    });
  }
  const major = majorMap.get(version.major);
  major.versions += 1;
  major.firstVersion = version.version;
  major.lastVersion = version.version;
  major.firstCommitDate = [major.firstCommitDate, version.commitDate].filter(Boolean).sort()[0];
  major.lastCommitDate = [major.lastCommitDate, version.commitDate].filter(Boolean).sort().at(-1);
  major.channels.add(version.channel);
}

const index = {
  generatedAt: new Date().toISOString(),
  repository: 'gszabi99/War-Thunder-Datamine',
  branch: 'master',
  scope: '2.17 Danger Zone through current client tag',
  tagIndex: {
    totalTags: tags.length,
    semverTags: tags.filter((tag) => /^\d+\.\d+\.\d+\.\d+$/.test(tag.name)).length,
    versionsInScope: versions.length,
    missingFromMaster: missingTags,
    nonSemver: nonsemver,
  },
  commitIndex: {
    totalMasterCommits: commits.length,
    untaggedCommits: untagged.length,
    firstCommit: commits.at(-1)?.committerDate ?? null,
    lastCommit: commits[0]?.committerDate ?? null,
    formatConversions: commits.filter((commit) => String(commit.message).includes('_new_format')).length,
  },
  range: {
    firstVersion: versions[0]?.version ?? null,
    lastVersion: versions.at(-1)?.version ?? null,
    firstCommitDate: versions[0]?.commitDate ?? null,
    lastCommitDate: versions.at(-1)?.commitDate ?? null,
  },
  channels: {
    dev: versions.filter((version) => version.channel === 'dev').length,
    live: versions.filter((version) => version.channel === 'live').length,
    unknown: versions.filter((version) => version.channel === 'unknown').length,
  },
  latest: {
    release: versions.filter((version) => version.channel === 'live').at(-1) ?? null,
    dev: versions.filter((version) => version.channel === 'dev').at(-1) ?? null,
  },
  majors: [...majorMap.values()].map((major) => ({ ...major, channels: [...major.channels] })),
  versions,
};
fs.writeFileSync(path.join(OUT, 'version-index-full.json'), `${JSON.stringify(index, null, 2)}\n`, 'utf8');
fs.writeFileSync(
  path.join(OUT, 'commit-index-full.jsonl'),
  `${commits.map((commit) => JSON.stringify({
    sha: commit.sha,
    parents: commit.parents,
    authorDate: commit.authorDate,
    committerDate: commit.committerDate,
    message: commit.message,
    url: commit.url,
    taggedVersion: versions.find((version) => version.commitSha === commit.sha)?.version ?? null,
  })).join('\n')}\n`,
  'utf8',
);
console.log({
  tags: tags.length,
  versions: versions.length,
  range: index.range,
  channels: index.channels,
  latest: { release: index.latest.release?.version, dev: index.latest.dev?.version },
  missing: missingTags.length,
  nonsemver: nonsemver.length,
  untagged: untagged.length,
});
