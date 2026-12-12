import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseBlkx } from './lib/blkx.mjs';
import { classifyCommit } from './lib/channels.mjs';
import { compareMetrics, describeConfig, game, namesPath, reloadMetric } from './lib/gameplay.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const [, , checkout, through] = process.argv;
if (!checkout) throw new Error('Usage: npm run data:gameplay -- <Datamine Git repository> [end commit]');
const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const git = (args, options = {}) => execFileSync('git', ['-C', checkout, ...args], {
  encoding: 'utf8', maxBuffer: 192 * 1024 * 1024, env: { ...process.env, GIT_NO_LAZY_FETCH: '1' }, ...options,
});
const archive = read('data/history/version-index-full.json');
const timeline = read('src/generated/timeline.json');
const records = new Map(archive.versions.map((version) => [version.commitSha, version]));
const first = archive.versions.find(({ version }) => version === archive.range.firstVersion);
const archivedLast = archive.versions.find(({ version }) => version === archive.range.lastVersion);
const endingSha = through ? git(['rev-parse', '--verify', `${through}^{commit}`]).trim() : archivedLast.commitSha;
for (const line of git(['log', '--first-parent', '--format=%H%x09%cI%x09%s', `${archivedLast.commitSha}..${endingSha}`]).trim().split('\n')) {
  const [commitSha, date, version] = line.split('\t');
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(version ?? '')) continue;
  const commitDate = new Date(date).toISOString();
  const { channel, cycle } = classifyCommit(version, commitDate);
  records.set(commitSha, { version, commitSha, commitDate, channel, channelCycle: cycle });
}
const last = records.get(endingSha);
if (!last) throw new Error('The selected end commit must identify a client version.');
const vehiclePaths = new Map(timeline.vehicles.map((vehicle) => {
  const mapping = read(`data/history/commits/${vehicle.id}.json`);
  return [mapping.path.toLowerCase(), vehicle.category === 'ground' ? 'ground' : 'air'];
}));
const filesOfInterest = [`${game}weapons`, `${game}flightmodels/fm`, `${game}flightmodels/weaponpresets`,
  `${game}units/tankmodels/weaponpresets`, ...vehiclePaths.keys(), namesPath];
const snapshots = git(['rev-list', '--first-parent', '--reverse', `${first.commitSha}^..${last.commitSha}`]).trim().split('\n');
if (snapshots[0] !== first.commitSha || snapshots.at(-1) !== last.commitSha) throw new Error('Datamine range is unavailable or has a different ancestry.');
const indexBySha = new Map(snapshots.map((sha, index) => [sha, index]));
const histories = new Map();

function fileVersion(index, filename, sha) {
  const lookup = filename.toLowerCase();
  if (!lookup.endsWith('.blkx') && lookup !== namesPath) return;
  if (!histories.has(lookup)) histories.set(lookup, []);
  histories.get(lookup).push({ index, path: filename, sha });
}

for (const entry of git(['ls-tree', '-r', first.commitSha, '--', ...filesOfInterest]).trim().split('\n')) {
  const [header, filename] = entry.split('\t');
  if (filename) fileVersion(0, filename, header.split(' ')[2]);
}
let index = 0;
for (const row of git(['log', '--first-parent', '--reverse', '--format=@%H', '--raw', '--no-renames', '--no-abbrev',
  `${first.commitSha}..${last.commitSha}`, '--', ...filesOfInterest]).split('\n')) {
  if (row.startsWith('@')) index = indexBySha.get(row.slice(1));
  if (!row.startsWith(':')) continue;
  const [header, filename] = row.split('\t');
  if (filename) fileVersion(index, filename, header.split(' ')[3].replace(/^0+$/, '') || null);
}
const byFile = new Map();
const missingPaths = new Set();
let invalidBlobs = 0;

function kindOf(filename) {
  if (filename === namesPath) return 'names';
  return vehiclePaths.get(filename) ?? (filename.startsWith(`${game}flightmodels/fm/`) ? 'flight' : 'weapon');
}

function atomicWrite(filename, data) {
  const output = path.join(root, 'public/data/gameplay', filename);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(`${output}.tmp`, `${JSON.stringify(data)}\n`, 'utf8');
  fs.renameSync(`${output}.tmp`, output);
}

function readBlobs(shas, visit) {
  if (!shas.length) return;
  const missing = git(['cat-file', '--batch-check'], { input: `${shas.join('\n')}\n` }).trim().split('\n')
    .filter((row) => row.endsWith(' missing')).map((row) => row.split(' ')[0]);
  for (let start = 0; start < missing.length; start += 1000) {
    const group = missing.slice(start, start + 1000);
    git(['fetch', '--quiet', '--no-tags', '--no-write-fetch-head', 'origin', '--stdin'], { input: `${group.join('\n')}\n` });
  }
  for (let start = 0; start < shas.length; start += 64) {
    const group = shas.slice(start, start + 64);
    const bytes = git(['cat-file', '--batch'], { input: `${group.join('\n')}\n`, encoding: null });
    let offset = 0;
    for (const sha of group) {
      const end = bytes.indexOf(10, offset);
      const [received, type, size] = bytes.toString('ascii', offset, end).split(' ');
      if (received !== sha || type !== 'blob' || !Number.isSafeInteger(Number(size))) throw new Error(`Cannot read Datamine blob ${sha}`);
      offset = end + 1;
      visit(sha, bytes.toString('utf8', offset, offset + Number(size)));
      offset += Number(size) + 1;
    }
  }
}

const names = new Map();
const latestNames = histories.get(namesPath)?.at(-1)?.sha;
if (latestNames) readBlobs([latestNames], (_, contents) => {
  for (const line of contents.split('\n')) {
    const match = line.match(/^"((?:[^"]|"")*)";"((?:[^"]|"")*)"/);
    if (!match) continue;
    const id = match[1].toLowerCase().replace(/^weapons\//, '');
    names.set(id, match[2].replaceAll('""', '"'));
  }
});

let toScan = new Set(vehiclePaths.keys());
while (toScan.size) {
  const bySha = new Map();
  for (const filename of toScan) {
    const history = histories.get(filename);
    if (!history) {
      missingPaths.add(filename);
      continue;
    }
    const configs = new Map();
    byFile.set(filename, configs);
    for (const entry of history) {
      if (!entry.sha) continue;
      if (!bySha.has(entry.sha)) bySha.set(entry.sha, new Map());
      bySha.get(entry.sha).set(filename, configs);
    }
  }
  console.log(`Datamine pass: ${toScan.size} paths, ${bySha.size} unique blobs`);
  const next = new Set();
  readBlobs([...bySha.keys()], (sha, contents) => {
    const targets = bySha.get(sha);
    const emptyPreset = !contents.length && [...targets.keys()].every((filename) => filename.includes('/weaponpresets/'));
    const { value, flags } = emptyPreset ? { value: {}, flags: null } : parseBlkx(contents);
    if (!value) {
      invalidBlobs++;
      console.warn(`Unparsed ${sha}: ${[...bySha.get(sha).keys()].join(', ')} (${flags.error})`);
      return;
    }
    for (const [filename, configs] of bySha.get(sha)) {
      const descriptor = describeConfig(value, filename, kindOf(filename));
      configs.set(sha, descriptor);
      const targets = [...(descriptor.refs ?? []), ...(descriptor.mainGuns ?? [])].map(({ target }) => target);
      if (descriptor.fm) targets.push(descriptor.fm);
      for (const target of targets) if (!byFile.has(target) && !missingPaths.has(target)) next.add(target);
    }
  });
  toScan = next;
}

function lookup(filename, snapshot) {
  const history = histories.get(filename);
  const configs = byFile.get(filename);
  if (!history || !configs) return null;
  let lo = 0;
  let hi = history.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (history[mid].index <= snapshot) lo = mid + 1;
    else hi = mid;
  }
  const hit = history[lo - 1];
  const data = configs.get(hit?.sha);
  return data ? { ...hit, data } : null;
}

const source = (sha, entry) => ({ ...entry, url: `https://github.com/${archive.repository}/blob/${sha}/${entry.file}` });
const eventMeta = (version) => ({ date: version.commitDate.slice(0, 10), version: version.version,
  channel: version.channel, commit: version.commitSha });
const extractSource = (entry, sha) => entry ? {
  value: entry.value, ...source(sha, { file: entry.file, field: entry.field }),
  ...(entry.inputs ? { inputs: entry.inputs } : {}),
  ...(entry.mount ? { mount: source(sha, entry.mount) } : {}),
} : null;

function extractChanges(before, after, version, allowArmorParts) {
  const changes = compareMetrics(before.metrics, after, allowArmorParts).map((change) => ({
    ...change, before: extractSource(change.before, before.version.commitSha), after: extractSource(change.after, version.commitSha),
    missileId: (change.after ?? change.before)?.missileId,
  }));
  const unique = new Map();
  for (const change of changes) {
    const key = change.group === 'missile' ? JSON.stringify([change.missileId ?? change.scope, change.label, change.before?.value, change.after?.value]) : change.id;
    if (!unique.has(key)) unique.set(key, change);
  }
  const priority = { reload: 0, mobility: 1, missile: 2, armor: 3 };
  return [...unique.values()].sort((a, b) => priority[a.group] - priority[b.group]);
}

const vehicleStates = timeline.vehicles.map((vehicle) => ({ vehicle, file: read(`data/history/commits/${vehicle.id}.json`).path.toLowerCase(),
  events: [], baselines: new Map(), mounts: new Map(), lastVersion: null }));
const missiles = new Map();
const lastByChannel = new Map();
const latestChannelSnapshot = new Map();
const latestLaunchLimits = new Map();
for (const sha of snapshots) {
  const version = records.get(sha);
  if (version && version.channel !== 'unknown') latestChannelSnapshot.set(version.channel, sha);
}

function mounted(rootFile, find) {
  const results = [];
  const marked = new Set();
  function visit(config, evidence) {
    for (const profile of config.data.missiles ?? []) results.push({ profile, config, evidence });
    for (const link of config.data.refs) {
      if (marked.has(link.target)) continue;
      marked.add(link.target);
      const used = find(link.target);
      if (used) visit(used, [...evidence, { file: config.path, field: link.field }]);
    }
  }
  visit(rootFile, []);
  return results;
}

function labelFor(id) {
  return names.get(`${id}/short`) || names.get(id);
}

function missileIdentity(profile, filename) {
  const basename = profile.id.replace(/_default$/, '');
  const alias = basename !== profile.id && labelFor(basename) && labelFor(basename) === labelFor(profile.id);
  const id = alias ? basename : profile.id;
  const fileId = path.posix.basename(filename, '.blkx').replace(/_default$/, '');
  const designation = (value) => value.replace(/^(?:su|cn|us|fr|il|ch)_/, '').replaceAll('_', '');
  // A bare projectile name sometimes omits the country prefix and separators used by its own file.
  if (id !== fileId && /^\/rocket$/i.test(profile.field) && !labelFor(id) && labelFor(fileId) && designation(id) === designation(fileId)) return fileId;
  return id;
}

function launchMetrics(vehicle, config, find, targetMissiles) {
  const output = [];
  for (const limit of config.data.launchLimits) {
    if (!targetMissiles.has(limit.target)) {
      const target = find(limit.target);
      const profiles = target ? mounted(target, find) : [];
      targetMissiles.set(limit.target, new Map(profiles.map(({ profile, config: weapon }) => {
        const id = missileIdentity(profile, weapon.path);
        return [id, labelFor(id) || labelFor(path.posix.basename(weapon.path, '.blkx')) || id];
      })));
    }
    for (const [id, scope] of targetMissiles.get(limit.target)) {
      output.push({ missileId: id, metric: {
        id: `launch-speed:${vehicle.id}:${id}:${limit.target}`, label: '挂载发射限速', scope, missileId: id,
        unit: 'Mach', group: 'missile', value: limit.value, field: limit.field, file: config.path, direction: 1,
      } });
    }
  }
  return output;
}

for (const [position, sha] of snapshots.entries()) {
  const version = records.get(sha);
  if (!version || version.channel === 'unknown') continue;
  const event = eventMeta(version);
  const featured = new Map();
  const resolved = new Map();
  const targetMissiles = new Map();
  const launchUpdates = [];
  const latestInChannel = latestChannelSnapshot.get(version.channel) === sha;
  const find = (filename) => {
    if (!resolved.has(filename)) resolved.set(filename, lookup(filename, position));
    return resolved.get(filename);
  };
  for (const state of vehicleStates) {
    const rootConfig = find(state.file);
    if (!rootConfig || (version.channel === 'live' && (state.vehicle.statusKey === 'dev' || state.vehicle.date > event.date))) {
      state.baselines.delete(version.channelCycle);
      continue;
    }
    const flight = rootConfig.data.fm && find(rootConfig.data.fm);
    const reload = state.vehicle.category === 'ground' ? reloadMetric(rootConfig.data, find, rootConfig.path) : null;
    const loadout = mounted(rootConfig, find);
    const old = state.baselines.get(version.channelCycle);
    const signature = `${rootConfig.sha}|${flight?.sha ?? ''}|${JSON.stringify(reload)}|${loadout.map(({ config }) => config.sha).join(',')}`;
    const launches = latestInChannel || old?.signature !== signature ? launchMetrics(state.vehicle, rootConfig, find, targetMissiles) : [];
    if (latestInChannel) {
      for (const { metric, missileId } of launches) {
        if (metric.value === null) continue;
        if (!latestLaunchLimits.has(missileId)) latestLaunchLimits.set(missileId, new Map());
        const limits = latestLaunchLimits.get(missileId);
        const key = `${state.vehicle.id}:${version.channel}:${metric.value}`;
        if (!limits.has(key)) limits.set(key, { ...event, carrierId: state.vehicle.id, carrierName: state.vehicle.name,
          setting: extractSource(metric, sha) });
      }
    }
    if (old?.signature !== signature) {
      const metrics = new Map();
      for (const item of rootConfig.data.direct) metrics.set(item.id, { ...item, file: rootConfig.path });
      for (const item of flight?.data.metrics ?? []) metrics.set(item.id, { ...item, file: flight.path });
      if (reload) metrics.set(reload.id, reload);
      const launchMissileById = new Map(launches.map(({ metric, missileId }) => [metric.id, missileId]));
      for (const { metric } of launches) metrics.set(metric.id, metric);
      for (const { profile, config, evidence } of loadout) {
        const id = missileIdentity(profile, config.path);
        for (const item of profile.metrics) {
          const metricKey = `missile:${id}|${config.path}|${profile.field}|${item.id}`;
          metrics.set(metricKey, { ...item, id: metricKey, file: config.path, scope: labelFor(id) || labelFor(path.posix.basename(config.path, '.blkx')) || id,
            missileId: id, mount: evidence[0] });
        }
      }
      if (old) {
        const changes = extractChanges(old, metrics, version, true);
        if (changes.length) state.events.push({ ...event, previousVersion: old.version.version, changes });
        for (const change of changes) {
          const missileId = launchMissileById.get(change.id);
          if (missileId) launchUpdates.push({ missileId, ...event, previousVersion: old.version.version,
            changes: [{ ...change, scope: state.vehicle.name }] });
        }
      }
      state.baselines.set(version.channelCycle, { version, metrics, signature });
    } else {
      old.version = version;
    }
    state.lastVersion = version.version;

    for (const { profile, config, evidence } of loadout) {
      const id = missileIdentity(profile, config.path);
      const name = labelFor(id) || labelFor(path.posix.basename(config.path, '.blkx')) || id;
      if (!missiles.has(id)) missiles.set(id, { id, name, firstSeen: null, firstLive: null,
        files: new Map(), loadouts: new Map(), events: [] });
      const missile = missiles.get(id);
      if (!missile.loadouts.has(state.vehicle.id) || version.channel === 'live' && !missile.loadouts.get(state.vehicle.id).live) {
        const proof = { ...event, vehicleId: state.vehicle.id, vehicleName: state.vehicle.name,
          baseline: position === 0,
          evidence: [...evidence, { file: config.path, field: profile.field }].map((entry) => source(sha, entry)) };
        const known = missile.loadouts.get(state.vehicle.id) ?? { first: proof };
        if (version.channel === 'live') known.live = proof;
        missile.loadouts.set(state.vehicle.id, known);
      }
      const mount = missile.loadouts.get(state.vehicle.id);
      if (!missile.firstSeen) missile.firstSeen = mount.first;
      if (!missile.firstLive && mount.live) missile.firstLive = mount.live;
      if (!state.mounts.has(id)) state.mounts.set(id, { id, name: missile.name, firstSeen: mount.first });
      const identity = `${id}|${config.path}`;
      const other = featured.get(identity);
      if (!other) featured.set(identity, { missile, config, profile, conflict: false });
      else if (other.profile.field !== profile.field && JSON.stringify(other.profile.metrics.map(({ id, value }) => [id, value])) !==
        JSON.stringify(profile.metrics.map(({ id, value }) => [id, value]))) other.conflict = true;
    }
  }
  for (const { missileId, ...update } of launchUpdates) missiles.get(missileId)?.events.push(update);
  for (const [identity, { missile, config, profile, conflict }] of featured) {
    if (conflict) continue;
    const file = missile.files.get(identity) ?? { baselines: new Map() };
    missile.files.set(identity, file);
    const old = file.baselines.get(version.channelCycle);
    // A profile must be mounted on both compared snapshots in the same channel.
    if (old && old.previousIndex === lastByChannel.get(version.channelCycle) && old.sha !== config.sha) {
      const metrics = new Map(profile.metrics.map((item) => [item.id, { ...item, file: config.path }]));
      const changes = extractChanges(old, metrics, version, false);
      if (changes.length) missile.events.push({ ...event, previousVersion: old.version.version, changes });
    }
    const metrics = old?.sha === config.sha ? old.metrics : new Map(profile.metrics.map((item) => [item.id, { ...item, file: config.path }]));
    file.baselines.set(version.channelCycle, { version, metrics, sha: config.sha, previousIndex: position });
  }
  lastByChannel.set(version.channelCycle, position);
  if (position % 500 === 0) console.log(`Resolved ${position}/${snapshots.length} snapshots; ${missiles.size} named missile profiles`);
}

const bounds = { from: eventMeta(first), through: eventMeta(last), versionSnapshots: snapshots.filter((sha) => records.has(sha)).length };
for (const state of vehicleStates) {
  atomicWrite(`vehicles/${state.vehicle.id}.json`, { id: state.vehicle.id, bounds, lastVersion: state.lastVersion,
    events: sortEvents(state.events), missiles: [...state.mounts.values()].sort((a, b) => a.name.localeCompare(b.name)) });
}

const catalogue = [];
const namesInCatalogue = new Map();
for (const { name } of missiles.values()) namesInCatalogue.set(name, (namesInCatalogue.get(name) ?? 0) + 1);
for (const { id, name, firstSeen, firstLive, loadouts, events } of missiles.values()) {
  const byVersion = new Map();
  for (const update of events) {
    if (!byVersion.has(update.version)) byVersion.set(update.version, { ...update, changes: [] });
    const changes = byVersion.get(update.version).changes;
    for (const change of update.changes) {
      if (!changes.some((item) => item.id === change.id && item.before.value === change.before.value && item.after.value === change.after.value)) {
        changes.push(change);
      }
    }
  }
  const sorted = sortEvents([...byVersion.values()]);
  const variant = namesInCatalogue.get(name) > 1 ? id : undefined;
  const launchLimits = [...(latestLaunchLimits.get(id)?.values() ?? [])];
  atomicWrite(`missiles/${id}.json`, { id, name, variant, firstSeen, firstLive, bounds, mounts: [...loadouts.values()],
    ...(launchLimits.length ? { launchLimits } : {}), events: sorted });
  catalogue.push({ id, name, variant, firstSeen: summary(firstSeen), firstLive: firstLive ? summary(firstLive) : null, updates: sorted.length });
}
catalogue.sort((a, b) => a.firstSeen.date.localeCompare(b.firstSeen.date) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
const generatedMissileDir = path.join(root, 'public/data/gameplay/missiles');
const nextIds = new Set(catalogue.map(({ id }) => id));
for (const filename of fs.readdirSync(generatedMissileDir)) {
  const match = filename.match(/^([a-z\d][a-z\d_-]*)\.json$/);
  if (!match || match[1] === 'index' || nextIds.has(match[1])) continue;
  const stale = path.join(generatedMissileDir, filename);
  const previous = JSON.parse(fs.readFileSync(stale, 'utf8'));
  if (previous.id === match[1] && previous.bounds && previous.firstSeen) {
    fs.unlinkSync(stale);
  }
}
atomicWrite('missiles/index.json', { bounds, missiles: catalogue });
console.log(`Generated ${vehicleStates.length} vehicle histories, ${catalogue.length} missiles, ${invalidBlobs} unparsed blobs, ${missingPaths.size} references without history.`);
console.log([...missingPaths].sort().join('\n'));

function summary({ evidence, ...entry }) { return entry; }
function sortEvents(events) {
  return events.sort((a, b) => b.date.localeCompare(a.date) || b.version.localeCompare(a.version, 'en', { numeric: true }));
}
