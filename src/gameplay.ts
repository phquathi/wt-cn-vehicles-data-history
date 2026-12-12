import { formatCopy } from './copy';
import { externalLink, h } from './dom';

type Channel = 'live' | 'dev';
export type GameplayGroup = 'reload' | 'armor' | 'mobility' | 'missile';

interface Snapshot {
  date: string;
  version: string;
  channel: Channel;
  commit: string;
}

interface Evidence {
  url: string;
  file: string;
  field: string;
}

interface Value extends Evidence {
  value: number | null;
  mount?: Evidence;
  inputs?: Array<{ value: number; field: string }>;
}

interface Change {
  id: string;
  label: string;
  unit: string;
  group: GameplayGroup;
  scope: string;
  before: Value | null;
  after: Value | null;
  direction: 'buff' | 'nerf' | 'neutral';
}

export interface GameplayEvent extends Snapshot {
  previousVersion: string;
  changes: Change[];
}

export interface Mount extends Snapshot {
  vehicleId: string;
  vehicleName: string;
  baseline: boolean;
}

type MountProof = Mount & { evidence: Evidence[] };

export interface MissileListing {
  id: string;
  name: string;
  variant?: string;
  firstSeen: Mount;
  firstLive: Mount | null;
  updates: number;
}

export interface MissileIndex {
  missiles: MissileListing[];
}

interface GameplayHistory {
  id: string;
  bounds: { from: Snapshot; through: Snapshot };
  events: GameplayEvent[];
}

export interface VehicleGameplay extends GameplayHistory {
  lastVersion: string | null;
  missiles: Array<{ id: string; name: string }>;
}

export interface MissileHistory extends GameplayHistory {
  name: string;
  variant?: string;
  firstSeen: MountProof;
  firstLive: MountProof | null;
  mounts: Array<{ first: MountProof; live?: MountProof }>;
  launchLimits?: Array<Snapshot & { carrierId: string; carrierName: string; setting: Value }>;
}

export const missileHref = (id: string): string => `/missile/${encodeURIComponent(id)}/`;

export function mountChannel(mount: Mount): string {
  return formatCopy(`gameplay.channel.${mount.channel}${mount.baseline ? 'Baseline' : ''}`);
}

const number = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 3, useGrouping: false });
const coefficient = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 6, useGrouping: false });

function formatValue(value: number, unit: string): string {
  return unit ? `${number.format(value)} ${unit}` : coefficient.format(value);
}

function valueText(value: Value | null, unit: string): string {
  if (!value) return formatCopy('gameplay.missingValue');
  return value.value === null ? formatCopy('gameplay.unsetMountLimit') : formatValue(value.value, unit);
}

function evidenceLink(evidence: Evidence): HTMLAnchorElement {
  return externalLink(evidence.file.slice(evidence.file.lastIndexOf('/') + 1), evidence.url);
}

function valueEvidence(label: string, value: Value | null): HTMLElement | null {
  if (!value) return null;
  return h('div', { class: 'gameplay-proof', children: [
    h('span', { text: label }), evidenceLink(value), h('code', { text: value.field }),
    value.inputs && h('span', { children: value.inputs.flatMap((input, index) => [index ? ' × ' : '', h('code', {
      text: `${number.format(input.value)} (${input.field})`,
    })]) }),
    value.mount && h('span', { children: [h('span', { copy: 'gameplay.mountSource' }), ' ', evidenceLink(value.mount)] }),
  ] });
}

function changeRow(change: Change): HTMLElement {
  const before = change.before?.value;
  const after = change.after?.value;
  const delta = typeof before === 'number' && typeof after === 'number' ? after - before : null;
  const direction = change.direction !== 'neutral' ? change.direction : 'changed';
  return h('li', { class: 'gameplay-change', children: [
    h('div', { class: 'gameplay-change__identity', children: [
      h('strong', { text: change.label }),
      change.scope && h('span', { class: 'gameplay-subtle', text: change.scope }),
    ] }),
    h('div', { class: 'gameplay-change__values', children: [
      h('span', { text: valueText(change.before, change.unit) }),
      h('span', { text: '→', attrs: { 'aria-hidden': 'true' } }),
      h('strong', { text: valueText(change.after, change.unit) }),
    ] }),
    h('span', { class: `gameplay-direction gameplay-direction--${direction}`, children: [
      h('span', { copy: `gameplay.direction.${direction}` }),
      delta !== null && h('span', { text: ` ${delta >= 0 ? '+' : ''}${formatValue(delta, change.unit)}` }),
    ] }),
    h('details', { class: 'gameplay-change__sources', children: [
      h('summary', { copy: 'gameplay.evidence' }),
      valueEvidence(formatCopy('gameplay.before'), change.before), valueEvidence(formatCopy('gameplay.after'), change.after),
    ] }),
  ] });
}

function eventBlock(event: GameplayEvent, changes: Change[]): HTMLElement {
  return h('article', { class: 'gameplay-event', attrs: { 'data-version': event.version }, children: [
    h('header', { class: 'timeline-day__head', children: [
      h('time', { class: 'timeline-day__date', text: event.date, attrs: { datetime: event.date } }),
      h('strong', { text: event.version }),
      h('span', { class: 'gameplay-subtle', copy: `gameplay.channel.${event.channel}` }),
      h('span', { class: 'gameplay-subtle', copy: 'gameplay.comparedVersion', vars: { version: event.previousVersion } }),
    ] }),
    h('ul', { class: 'gameplay-changes', children: changes.map(changeRow) }),
  ] });
}

function renderMissileTimeline(history: MissileHistory): HTMLElement {
  const feed = h('div', { class: 'gameplay-feed' });
  const output = h('p', { class: 'gameplay-subtle', attrs: { 'aria-live': 'polite' } });
  const options = (values: string[], prefix: string) => values.map((value) => h('option', { attrs: { value }, copy: `${prefix}.${value}` }));
  const available = new Set(history.events.flatMap(({ changes }) => changes.map(({ group }) => group)));
  const groups = ['all', ...available];
  const group = h('select', { attrs: { id: 'gameplay-metric' }, children: options(groups, 'gameplay.group') });
  const channel = h('select', { attrs: { id: 'gameplay-channel' }, children: options(['all', 'live', 'dev'], 'gameplay.channel') });
  if (history.events.some((event) => event.channel === 'live')) channel.value = 'live';
  const pageSize = 24;
  let limit = pageSize;
  const more = h('button', { class: 'btn btn--ghost', copy: 'gameplay.more', attrs: { type: 'button' } });

  const render = () => {
    const events = history.events
      .filter((event) => channel.value === 'all' || event.channel === channel.value)
      .map((event) => ({ event, changes: event.changes.filter((entry) => group.value === 'all' || group.value === entry.group) }))
      .filter(({ changes }) => changes.length);
    feed.replaceChildren(...events.slice(0, limit).map(({ event, changes }) => eventBlock(event, changes)));
    more.hidden = events.length <= limit;
    output.textContent = formatCopy(events.length ? 'gameplay.count' : 'gameplay.empty', { count: events.length });
  };
  const reset = () => { limit = pageSize; render(); };
  for (const input of [group, channel]) input.addEventListener('change', reset);
  more.addEventListener('click', () => { limit += pageSize; render(); });
  render();

  return h('section', { class: 'dossier-block gameplay', attrs: { id: 'gameplay', 'aria-labelledby': 'gameplay-heading' }, children: [
    h('div', { class: 'dossier-block__head', children: [
      h('h2', { class: 'dossier-block__title', copy: 'gameplay.missileTitle', attrs: { id: 'gameplay-heading' } }),
      h('p', { class: 'dossier-block__note', copy: 'gameplay.missileNote' }),
    ] }),
    h('p', { class: 'gameplay-subtle', copy: 'gameplay.coverage', vars: {
      first: history.bounds.from.version, last: history.bounds.through.version,
    } }),
    Boolean(history.events.length) && h('div', { class: 'gameplay-filters', children: [
      groups.length > 2 && h('label', { class: 'field', children: [h('span', { copy: 'gameplay.filterMetric' }), group] }),
      h('label', { class: 'field', children: [h('span', { copy: 'gameplay.filterChannel' }), channel] }),
    ] }),
    output, feed, more,
  ] });
}

export function renderVehicleParameterChange(event: GameplayEvent, change: Change): HTMLElement {
  const direction = change.direction === 'neutral' ? 'changed' : change.direction;
  const value = (key: string, entry: Value | null) => h('div', {
    class: 'history-value', children: [
      h('span', { class: 'history-value__label', copy: key }),
      h('code', { text: valueText(entry, change.unit) }),
    ],
  });
  return h('article', {
    class: `history-change history-change--${change.direction} timeline-parameter`,
    attrs: { 'data-channel': event.channel, 'data-category': change.group, 'data-version': event.version },
    children: [
      h('div', { class: 'history-change__head', children: [
        h('span', { class: `history-badge history-badge--${change.direction}`, copy: `gameplay.direction.${direction}` }),
        h('span', { class: 'history-field', text: change.label }),
        change.scope && h('span', { class: 'history-field-code', text: change.scope }),
      ] }),
      h('div', { class: 'history-values', children: [
        value('detail.history.old', change.before),
        h('span', { class: 'history-arrow', text: '→', attrs: { 'aria-hidden': 'true' } }),
        value('detail.history.new', change.after),
      ] }),
      h('div', { class: 'history-meta', children: [
        h('span', { class: 'history-meta__source', copy: `gameplay.channel.${event.channel}` }),
        h('span', { text: `${event.previousVersion} → ${event.version}` }),
        h('span', { copy: `gameplay.group.${change.group}` }),
        h('code', { text: event.commit.slice(0, 10) }),
      ] }),
      h('details', { class: 'gameplay-change__sources', children: [
        h('summary', { copy: 'gameplay.evidence' }),
        valueEvidence(formatCopy('gameplay.before'), change.before),
        valueEvidence(formatCopy('gameplay.after'), change.after),
      ] }),
    ],
  });
}

function proofBlock(label: string, mount: MountProof): HTMLElement {
  return h('article', { class: 'history-card', children: [
    h('h3', { copy: label }),
    h('p', { children: [h('time', { text: mount.date, attrs: { datetime: mount.date } }), ` · ${mount.version} · ${mountChannel(mount)}`] }),
    h('a', { class: 'source-link', text: mount.vehicleName, attrs: { href: `/vehicle/${encodeURIComponent(mount.vehicleId)}/` } }),
    h('details', { class: 'gameplay-change__sources', children: [
      h('summary', { copy: 'gameplay.mountEvidence' }),
      ...mount.evidence.map((entry) => h('div', { class: 'gameplay-proof', children: [evidenceLink(entry), h('code', { text: entry.field })] })),
    ] }),
  ] });
}

export function renderMissile(history: MissileHistory): HTMLElement {
  return h('div', { class: 'dossier', children: [
    h('nav', { class: 'breadcrumb', attrs: { 'aria-label': '面包屑' }, children: [
      h('a', { copy: 'gameplay.backToMissiles', attrs: { href: '/?type=missile#timeline' } }),
      h('span', { text: '/', attrs: { 'aria-hidden': 'true' } }), h('span', { text: history.name }),
    ] }),
    h('section', { class: 'dossier-block', children: [
      h('div', { class: 'dossier-block__head', children: [
        h('h1', { class: 'dossier-block__title missile-title', text: history.name }),
        history.variant && h('p', { class: 'gameplay-subtle', copy: 'gameplay.variant', vars: { id: history.variant } }),
        h('p', { class: 'dossier-block__note', copy: 'gameplay.firstSeenNote' }),
      ] }),
      h('div', { class: 'history-coverage-grid', children: [
        proofBlock('gameplay.firstSeen', history.firstSeen),
        history.firstLive && history.firstLive.commit !== history.firstSeen.commit && proofBlock('gameplay.firstLive', history.firstLive),
      ] }),
      history.launchLimits?.length ? h('details', { class: 'gameplay-change__sources', attrs: { open: true }, children: [
        h('summary', { copy: 'gameplay.launchLimitTitle' }),
        h('ul', { class: 'gameplay-mounts', children: history.launchLimits.map(({ carrierId, carrierName, channel, version, setting }) => h('li', {
          class: 'gameplay-proof', children: [
            h('a', { class: 'source-link', text: carrierName, attrs: { href: `/vehicle/${encodeURIComponent(carrierId)}/` } }),
            h('strong', { text: valueText(setting, 'Mach') }),
            h('span', { class: 'gameplay-subtle', text: `${formatCopy(`gameplay.channel.${channel}`)} · ${version}` }),
            externalLink(formatCopy('detail.history.sourceLink'), setting.url, 'history-link'),
          ],
        })) }),
      ] }) : null,
      h('details', { class: 'gameplay-change__sources', children: [
        h('summary', { copy: 'gameplay.carrierList', vars: { count: history.mounts.length } }),
        h('ul', { class: 'gameplay-mounts', children: history.mounts.map(({ first }) => h('li', { children: [
          h('a', { class: 'source-link', text: first.vehicleName, attrs: { href: `/vehicle/${encodeURIComponent(first.vehicleId)}/` } }),
          ` ${first.date} · ${first.version} · ${mountChannel(first)}`,
        ] })) }),
      ] }),
    ] }),
    renderMissileTimeline(history),
  ] });
}

export function renderMountedMissiles(history: VehicleGameplay | null): HTMLElement | null {
  if (!history?.missiles.length) return null;
  return h('details', { class: 'dossier-block gameplay-carriers', children: [
    h('summary', { copy: 'gameplay.linkedMissiles', vars: { count: history.missiles.length } }),
    h('ul', { class: 'gameplay-mounts gameplay-mounts--links', children: history.missiles.map(({ id, name }) => h('li', {
      children: [h('a', { class: 'source-link', text: name, attrs: { href: missileHref(id) } })],
    })) }),
  ] });
}
