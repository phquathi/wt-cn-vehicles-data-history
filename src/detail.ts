import rawData from './generated/timeline.json';
import './dossier.css';
import { formatCopy } from './copy';
import { h, externalLink, type Child } from './dom';
import { translateCell, translateLabel, translateTableHeader, translateValue } from './i18n';
import { markdownToText } from './markdown';
import { renderMissile, renderMountedMissiles, renderParameterChange, type GameplayEvent, type GameplayGroup, type MissileHistory, type VehicleGameplay } from './gameplay';
import type {
  DossierCell,
  DossierChange,
  DossierRow,
  DossierSection,
  DossierSpecTable,
  DossierTable,
  DossierWeapon,
  HistoryChange,
  HistorySnapshot,
  HistoryValue,
  TimelineData,
  VehicleDossier,
  VehicleHistory,
  VehicleRelease,
} from './types';

const data = rawData as unknown as TimelineData;

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

const SECTION_COPY: Record<string, string> = {
  'survivability-and-armour': 'detail.section.survivability',
  mobility: 'detail.section.mobility',
  optics: 'detail.section.optics',
  armaments: 'detail.section.armaments',
  economy: 'detail.section.economy',
  'flight-performance': 'detail.section.flight',
  'general-characteristics': 'detail.section.general',
  'offensive-armament': 'detail.section.offensive',
  'suspended-armament': 'detail.section.suspended',
  'defensive-armament': 'detail.section.defensive',
};

const TAG_ORDER = ['survivability', 'mobility', 'optics', 'armaments', 'economy', 'other'];

function buildTopline(): HTMLElement {
  return h('div', {
    class: 'topline',
    children: [
      h('div', {
        class: 'container topline__inner',
        children: [
          h('span', {
            class: 'topline__left',
            children: [
              h('span', { copy: 'topline.unofficial' }),
              h('span', { class: 'topline__en', copy: 'topline.english' }),
            ],
          }),
          h('span', {
            class: 'topline__cutoff',
            copy: 'topline.cutoff',
            vars: { date: data.dataCutoff },
          }),
        ],
      }),
    ],
  });
}

function buildHeader(): HTMLElement {
  const nav = h('nav', { class: 'nav', attrs: { 'aria-label': '主导航' } });
  const navDefs: ReadonlyArray<readonly [string, string]> = [
    ['timeline', 'nav.timeline'],
    ['all-vehicles', 'nav.all'],
    ['sources', 'nav.sources'],
  ];
  for (const [id, labelKey] of navDefs) {
    nav.append(
      h('a', {
        class: 'nav__link',
        copy: labelKey,
        attrs: { href: `/#${id}` },
      }),
    );
  }
  return h('header', {
    class: 'site-header',
    children: [
      h('div', {
        class: 'container site-header__inner',
        children: [
          h('div', {
            class: 'brand',
            children: [
              h('span', { class: 'brand__name', copy: 'brand.name' }),
              h('span', { class: 'brand__sub', copy: 'brand.sub' }),
            ],
          }),
          nav,
        ],
      }),
    ],
  });
}

function buildFooter(): HTMLElement {
  const footerLinkLabels = ['官方版本档案总览', '官方活动档案', '中文更新日志'];
  const footerLinks = footerLinkLabels.flatMap((label) => {
    const link = data.officialLinks.find((item) => item.label === label);
    return link ? [link] : [];
  });
  return h('footer', {
    class: 'site-footer',
    children: [
      h('div', {
        class: 'container',
        children: [
          h('div', {
            class: 'site-footer__links',
            children: footerLinks.map((link) => externalLink(link.label, link.url, 'site-footer__link')),
          }),
          h('div', {
            class: 'site-footer__inner',
            children: [
              h('span', { class: 'site-footer__brand', copy: 'footer.brand' }),
              h('span', {
                class: 'site-footer__line',
                copy: 'footer.line',
                vars: { date: data.dataCutoff },
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function changeMap(dossier: VehicleDossier): Map<string, DossierChange> {
  return new Map(dossier.changes.map((change) => [change.id, change]));
}

function renderChange(change: DossierChange, compact = false): HTMLElement {
  const children: Child[] = [
    h('p', {
      class: 'change__text change__text--en',
      attrs: { lang: 'en' },
      children: [
        h('span', { class: 'change__lang', copy: 'detail.change.original' }),
        h('span', { text: change.text }),
      ],
    }),
    h('p', {
      class: 'change__text change__text--zh',
      children: [
        h('span', { class: 'change__lang', copy: 'detail.change.translation' }),
        h('span', {
          text: change.textZh || markdownToText(formatCopy('detail.change.missing')),
        }),
      ],
    }),
    h('div', {
      class: 'change__tags',
      children: [...change.tags]
        .sort((a, b) => TAG_ORDER.indexOf(a) - TAG_ORDER.indexOf(b))
        .map((tag) =>
          h('span', {
            class: `tag tag--topic tag--topic-${tag}`,
            copy: `detail.tag.${tag}`,
          }),
        ),
    }),
  ];
  if (!compact) {
    children.unshift(
      h('div', {
        class: 'change__meta',
        children: [
          h('span', { class: 'change__version', text: `${change.version} ${change.updateName}` }),
          h('time', { text: change.date, attrs: { datetime: change.date } }),
          externalLink(formatCopy('detail.changes.source'), change.sourceUrl, 'change__source'),
        ],
      }),
    );
  }
  return h('li', { class: 'change', children });
}

function renderChangeList(
  ids: string[],
  changes: Map<string, DossierChange>,
  compact = false,
): HTMLElement {
  return h('ul', {
    class: 'change-list',
    children: ids
      .map((id) => changes.get(id))
      .filter((change): change is DossierChange => Boolean(change))
      .map((change) => renderChange(change, compact)),
  });
}

function renderRow(row: DossierRow, changes: Map<string, DossierChange>): HTMLElement {
  const label = row.label || '';
  const labelZh = translateLabel(label);
  const valueZh = translateValue(row.value);
  const children: Child[] = [
    h('div', {
      class: `spec-row__label${label ? '' : ' spec-row__label--empty'}`,
      text: labelZh,
      attrs: labelZh !== label ? { title: label, lang: 'zh-CN' } : undefined,
    }),
    h('div', {
      class: 'spec-row__value',
      text: valueZh,
      attrs: valueZh !== row.value ? { title: row.value } : undefined,
    }),
  ];
  if (row.changeIds?.length) {
    const details = h('details', {
      class: 'row-changes',
      children: [
        h('summary', {
          copy: 'detail.changes.row',
          vars: { count: row.changeIds.length },
        }),
        renderChangeList(row.changeIds, changes),
      ],
    });
    children.push(details);
  }
  return h('div', {
    class: `spec-row${label ? '' : ' spec-row--wide'}`,
    children,
  });
}

function renderRows(rows: DossierRow[], changes: Map<string, DossierChange>): HTMLElement {
  const children: Child[] = [];
  let currentGroup = '';
  for (const row of rows) {
    if (row.group && row.group !== currentGroup) {
      const groupZh = translateLabel(row.group);
      children.push(
        h('p', {
          class: 'spec-group',
          text: groupZh,
          attrs: groupZh !== row.group ? { title: row.group } : undefined,
        }),
      );
      currentGroup = row.group;
    } else if (!row.group) {
      currentGroup = '';
    }
    children.push(renderRow(row, changes));
  }
  return h('div', { class: 'spec-list', children });
}

function renderFeatures(features: string[]): HTMLElement | null {
  if (!features.length) return null;
  return h('div', {
    class: 'feature-block',
    children: [
      h('p', { class: 'feature-block__label', copy: 'detail.feature' }),
      h('div', {
        class: 'feature-list',
        children: features.map((feature) => {
          const zh = translateLabel(feature);
          return h('span', {
            class: 'feature',
            text: zh,
            attrs: zh !== feature ? { title: feature } : undefined,
          });
        }),
      }),
    ],
  });
}

function renderSpecTables(tables: DossierSpecTable[]): HTMLElement | null {
  if (!tables.length) return null;
  return h('div', {
    class: 'spec-matrix-list',
    children: tables.map((table) =>
      h('div', {
        class: 'spec-matrix',
        children: [
          table.label
            ? h('p', {
                class: 'spec-matrix__label',
                text: translateLabel(table.label),
                attrs: translateLabel(table.label) !== table.label ? { title: table.label } : undefined,
              })
            : null,
          h('table', {
            children: [
              h('tbody', {
                children: table.rows.map((row) =>
                  h('tr', {
                    children: row.map((cell) => {
                      const zh = translateCell(cell);
                      return h('td', {
                        text: zh,
                        attrs: zh !== cell ? { title: cell } : undefined,
                      });
                    }),
                  }),
                ),
              }),
            ],
          }),
        ],
      }),
    ),
  });
}

function renderTableCell(cell: DossierCell, header: boolean): HTMLElement {
  const node = document.createElement(header ? 'th' : 'td');
  const original = cell.text;
  node.textContent = header ? translateTableHeader(original) : translateCell(original);
  if (node.textContent !== original) node.title = original;
  if (cell.colspan > 1) node.setAttribute('colspan', String(cell.colspan));
  if (cell.rowspan > 1) node.setAttribute('rowspan', String(cell.rowspan));
  if (header) node.setAttribute('scope', 'col');
  return node;
}

function renderTable(table: DossierTable): HTMLElement {
  return h('div', {
    class: 'table-scroll dossier-table',
    attrs: { role: 'region', 'aria-label': '参数表格（可横向滚动）', tabindex: '0' },
    children: [
      h('table', {
        children: [
          table.headers.length
            ? h('thead', {
                children: table.headers.map((row) =>
                  h('tr', {
                    children: row.map((cell) => renderTableCell(cell, true)),
                  }),
                ),
              })
            : null,
          h('tbody', {
            children: table.rows.map((row) =>
              h('tr', {
                children: row.map((cell) => renderTableCell(cell, cell.header)),
              }),
            ),
          }),
        ],
      }),
    ],
  });
}

function renderTables(tables: DossierTable[]): HTMLElement | null {
  if (!tables.length) return null;
  return h('div', {
    class: 'dossier-tables',
    children: tables.map(renderTable),
  });
}

function renderWeapon(weapon: DossierWeapon, changes: Map<string, DossierChange>): HTMLElement {
  const titleZh = translateLabel(weapon.title);
  return h('div', {
    class: 'weapon-block',
    children: [
      h('h3', {
        class: 'weapon-block__title',
        text: titleZh,
        attrs: titleZh !== weapon.title ? { title: weapon.title } : undefined,
      }),
      renderFeatures(weapon.features),
      renderRows(weapon.rows, changes),
      renderSpecTables(weapon.specTables),
      renderTables(weapon.tables),
    ],
  });
}

function renderSection(section: DossierSection, changes: Map<string, DossierChange>): HTMLElement {
  const labelKey = SECTION_COPY[section.id];
  const title = h('h2', {
    class: 'dossier-section__title',
    attrs: { title: section.title },
    children: [labelKey ? h('span', { copy: labelKey }) : h('span', { text: translateLabel(section.title) })],
  });

  return h('section', {
    class: 'dossier-section',
    attrs: { id: `dossier-${section.id}` },
    children: [
      title,
      section.changeIds?.length
        ? h('details', {
            class: 'section-changes',
            children: [
              h('summary', {
                copy: 'detail.changes.section',
                vars: { count: section.changeIds.length },
              }),
              renderChangeList(section.changeIds, changes),
            ],
          })
        : null,
      renderFeatures(section.features),
      section.rows.length ? renderRows(section.rows, changes) : null,
      renderSpecTables(section.specTables),
      ...section.weapons.map((weapon) => renderWeapon(weapon, changes)),
      renderTables(section.tables),
    ],
  });
}

function metaItem(labelKey: string, value: Child): HTMLElement {
  return h('div', {
    class: 'dossier-meta__item',
    children: [h('dt', { copy: labelKey }), h('dd', { children: [value] })],
  });
}

function versionParts(version: string): number[] {
  return version.split('.').map((part) => Number.parseInt(part, 10) || 0);
}

function compareVersions(a: string, b: string): number {
  const aa = versionParts(a);
  const bb = versionParts(b);
  for (let index = 0; index < Math.max(aa.length, bb.length); index += 1) {
    if ((aa[index] ?? 0) !== (bb[index] ?? 0)) return (aa[index] ?? 0) - (bb[index] ?? 0);
  }
  return 0;
}

function historyValue(value: HistoryValue, unit: string): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'true（是）' : 'false（否）';
  if (typeof value === 'number') {
    const formatted = Number.isInteger(value) ? value.toLocaleString('zh-CN') : String(value);
    return unit ? `${formatted} ${unit}` : formatted;
  }
  if (Array.isArray(value) || typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function historySourceLabel(source: string): string {
  return source === 'wt-vehicles-api' ? formatCopy('detail.history.api') : formatCopy('detail.history.datamine');
}

function renderHistoryChange(change: HistoryChange): HTMLElement {
  const { oldValue, newValue, unit } = change;
  const isReverseSpeed = /^(?:engine\.max_reverse_speed(?:_ab|_rb_sb)?|\/?maxRevSpeed)$/i.test(change.field);
  const reverseDelta = isReverseSpeed && typeof oldValue === 'number' && typeof newValue === 'number'
    ? Math.abs(newValue) - Math.abs(oldValue)
    : null;
  const direction = reverseDelta === null ? change.direction : reverseDelta === 0 ? 'neutral' : reverseDelta > 0 ? 'buff' : 'nerf';
  const valueNode = (value: HistoryValue) => {
    const signed = isReverseSpeed && typeof value === 'number' && value < 0;
    return h('code', {
      text: historyValue(signed ? Math.abs(value) : value, unit),
      attrs: { title: signed ? formatCopy('detail.history.rawValue', { value: historyValue(value, unit) }) : undefined },
    });
  };
  const sourceLink = externalLink(formatCopy('detail.history.sourceLink'), change.sourceUrl, 'history-link');
  const commitLink = change.commitSha
    ? externalLink(change.commitSha.slice(0, 10), change.commitUrl ?? change.sourceUrl, 'history-link')
    : null;
  return h('article', {
    class: `history-change history-change--${direction}`,
    children: [
      h('div', {
        class: 'history-change__head',
        children: [
          h('span', {
            class: `history-badge history-badge--${direction}`,
            copy: `detail.history.${direction}`,
          }),
          h('span', { class: 'history-field', text: change.fieldLabel }),
          h('code', { class: 'history-field-code', text: change.field }),
        ],
      }),
      h('div', {
        class: 'history-values',
        children: [
          h('div', {
            class: 'history-value',
            children: [
              h('span', { class: 'history-value__label', copy: 'detail.history.old' }),
              valueNode(oldValue),
            ],
          }),
          h('span', { class: 'history-arrow', text: '→', attrs: { 'aria-hidden': 'true' } }),
          h('div', {
            class: 'history-value',
            children: [
              h('span', { class: 'history-value__label', copy: 'detail.history.new' }),
              valueNode(newValue),
            ],
          }),
        ],
      }),
      reverseDelta === null
        ? h('p', { class: 'history-interpretation', text: change.interpretation })
        : h('p', { class: 'history-interpretation', copy: 'detail.history.reverseSpeed' }),
      h('div', {
        class: 'history-meta',
        children: [
          h('span', { class: 'history-meta__source', text: historySourceLabel(change.source) }),
          h('span', { text: `${change.fromVersion} → ${change.toVersion}` }),
          change.officialUpdateDate
            ? h('span', { text: `${formatCopy('detail.history.officialDate')} ${change.officialUpdateDate}` })
            : null,
          change.commitSha
            ? h('span', {
                children: [
                  h('span', { text: `${formatCopy('detail.history.commit')} ` }),
                  commitLink,
                  h('span', { text: change.commitDate ? ` · ${change.commitDate}` : '' }),
                ],
              })
            : null,
          sourceLink,
        ],
      }),
    ],
  });
}

type TimelineDateKind = 'official' | 'major' | 'git' | 'config' | 'unknown';

function historyEventDate(change: HistoryChange): { date: string | null; kind: TimelineDateKind } {
  if (change.source === 'war-thunder-datamine' && change.commitDate) {
    return { date: change.commitDate.slice(0, 10), kind: 'git' };
  }
  if (change.officialUpdateDate) {
    return { date: change.officialUpdateDate, kind: 'major' };
  }
  if (change.commitDate) {
    return { date: change.commitDate.slice(0, 10), kind: 'git' };
  }
  return { date: null, kind: 'unknown' };
}

function timelineKindLabel(kind: TimelineDateKind): string {
  if (kind === 'official') return formatCopy('detail.timeline.dateTypeOfficial');
  if (kind === 'major') return formatCopy('detail.timeline.dateTypeMajor');
  if (kind === 'git') return formatCopy('detail.timeline.dateTypeGit');
  if (kind === 'config') return formatCopy('detail.config.badge');
  return formatCopy('detail.timeline.dateUnknown');
}

function markTimelineMatches(root: HTMLElement, pattern: RegExp, marks: HTMLElement[]): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);

  // Match across inline elements, then mark each text node without replacing its parent.
  const ranges: Array<{ start: number; end: number }> = [];
  for (const match of nodes.map((node) => node.data).join('').matchAll(pattern)) {
    const start = match.index ?? 0;
    const end = start + match[1].length;
    const last = ranges[ranges.length - 1];
    if (last && start <= last.end) last.end = Math.max(last.end, end);
    else ranges.push({ start, end });
  }
  if (!ranges.length) return;

  let offset = 0;
  let rangeIndex = 0;
  for (const node of nodes) {
    const text = node.data;
    if (!text.length) continue;
    const nodeEnd = offset + text.length;
    if (ranges[rangeIndex]?.start < nodeEnd) {
      const fragment = document.createDocumentFragment();
      let cursor = 0;
      for (; rangeIndex < ranges.length; rangeIndex++) {
        const { start, end } = ranges[rangeIndex];
        if (start >= nodeEnd) break;
        const from = Math.max(0, start - offset);
        const to = Math.min(text.length, end - offset);
        if (from > cursor) fragment.append(text.slice(cursor, from));
        const mark = h('mark', { class: 'timeline-search-match', text: text.slice(from, to) });
        marks.push(mark);
        fragment.append(mark);
        cursor = to;
        if (end > nodeEnd) break;
      }
      if (cursor < text.length) fragment.append(text.slice(cursor));
      node.replaceWith(fragment);
    }
    offset = nodeEnd;
  }
}

function renderTimeline(
  officialChanges: DossierChange[],
  historicalChanges: HistoryChange[],
  events: GameplayEvent[],
  view: 'vehicle' | 'missile',
): HTMLElement {
  type Kind = 'official' | 'field' | 'config';
  type Counts = Record<Kind, number>;
  interface Entry {
    kind: Kind;
    version: string;
    label: string;
    node: HTMLElement;
    channel?: GameplayEvent['channel'];
    category?: GameplayGroup;
    search: string;
  }
  interface Day {
    date: string | null;
    entries: Entry[];
    kinds: Set<TimelineDateKind>;
  }

  const kinds: Kind[] = ['official', 'config', 'field'];
  const vehicleView = view === 'vehicle';
  const days = new Map<string, Day>();
  const add = (date: string | null, dateKind: TimelineDateKind, entry: Omit<Entry, 'search'>) => {
    const key = date ?? 'unknown';
    const day = days.get(key) ?? { date, entries: [], kinds: new Set<TimelineDateKind>() };
    const links = Array.from(entry.node.querySelectorAll('a'), (link) => link.getAttribute('href') ?? '');
    const search = [date, entry.version, entry.label, entry.node.textContent, ...links].join(' ').toLocaleLowerCase();
    day.entries.push({ ...entry, search });
    day.kinds.add(dateKind);
    days.set(key, day);
  };

  for (const change of officialChanges) {
    add(change.date || null, 'official', {
      kind: 'official', version: change.version, label: change.textZh || change.text, node: renderChange(change),
    });
  }
  for (const change of historicalChanges) {
    const { date, kind } = historyEventDate(change);
    add(date, kind, {
      kind: 'field', version: change.toVersion, label: change.fieldLabel, node: renderHistoryChange(change),
    });
  }
  const categories = new Set<GameplayGroup>();
  for (const event of events) {
    for (const change of event.changes) {
      categories.add(change.group);
      add(event.date, 'config', {
        kind: 'config', version: event.version, label: change.label, node: renderParameterChange(event, change, vehicleView),
        channel: event.channel, category: change.group,
      });
    }
  }
  if (!days.size) return h('p', { class: 'dossier-empty', copy: 'detail.timeline.empty' });

  const sectionTitles = {
    official: 'detail.changes.title',
    config: 'detail.config.changes',
    field: 'detail.timeline.field',
  };
  const countsCopy = vehicleView ? 'detail.timeline.groupCounts' : 'detail.timeline.parameterCounts';
  const countElement = (counts: Counts, className: string) =>
    h('span', { class: className, copy: countsCopy, vars: counts });
  const sorted = [...days.values()].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  const cards = sorted.map((day) => {
    const anchor = 'timeline-' + (day.date?.replace(/-/g, '') ?? 'unknown');
    const date = day.date ?? formatCopy('detail.timeline.dateUnknown');
    day.entries.sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind) || compareVersions(b.version, a.version));
    const versions = [...new Set(day.entries.map(({ version }) => version))].sort(compareVersions).reverse().join(' / ');
    const counts: Counts = { official: 0, field: 0, config: 0 };
    for (const entry of day.entries) counts[entry.kind] += 1;
    const railCount = countElement(counts, 'timeline-rail__counts');
    const dayCount = countElement(counts, 'timeline-day__counts');
    const rail = h('a', {
      class: 'timeline-rail__link',
      attrs: { href: '#' + anchor, 'aria-label': formatCopy(day.date ? 'detail.timeline.jump' : 'detail.timeline.unknownJump', { date }) },
      children: [h('span', { class: 'timeline-rail__date', text: date }),
        h('span', { class: 'timeline-rail__versions', text: versions }), railCount],
    });
    const sections = kinds.filter((kind) => counts[kind] > 0).map((kind) => {
      const count = h('span', { class: 'timeline-day__group-count', text: String(counts[kind]) });
      const entries = day.entries.filter((entry) => entry.kind === kind).map(({ node }) => node);
      const section = h('section', {
        class: 'timeline-day__group timeline-day__group--' + kind,
        children: [
          h('h4', { class: 'timeline-day__group-title', children: [h('span', { copy: sectionTitles[kind] }), count] }),
          kind === 'official' ? h('ul', { class: 'change-list', children: entries })
            : h('div', { class: 'history-change-list', children: entries }),
        ],
      });
      return { kind, section, count };
    });
    const article = h('article', {
      class: 'timeline-day',
      attrs: { id: anchor, 'data-date': day.date ?? 'unknown' },
      children: [h('header', {
        class: 'timeline-day__head',
        children: [
          h('div', { class: 'timeline-day__date-block', children: [
            day.date ? h('time', { class: 'timeline-day__date', text: date, attrs: { datetime: date } })
              : h('span', { class: 'timeline-day__date', text: date }),
            h('span', { class: 'timeline-day__versions', text: versions }),
          ] }),
          h('div', { class: 'timeline-day__kinds', children: [...day.kinds].map((kind) =>
            h('span', { class: 'timeline-kind timeline-kind--' + kind, text: timelineKindLabel(kind) })) }),
          dayCount,
        ],
      }), ...sections.map(({ section }) => section)],
    });
    return { day, article, rail, railCount, dayCount, sections };
  });

  const searchInput = h('input', { class: 'timeline-search__input', attrs: {
    id: 'detail-timeline-query', type: 'search', placeholder: formatCopy('detail.timeline.filterSearch'), autocomplete: 'off',
  } });
  const clearButton = h('button', { class: 'timeline-search__clear', copy: 'detail.timeline.filterClear', attrs: { type: 'button' } });
  const resultCount = h('p', { class: 'timeline-filter-status', attrs: { 'aria-live': 'polite' } });
  const firstMatch = h('p', { class: 'timeline-filter-first', attrs: { hidden: 'hidden' } });
  const jumpButton = h('button', { class: 'timeline-filter-action', copy: 'detail.timeline.filterJump', attrs: { type: 'button' } });
  const resetButton = h('button', { class: 'timeline-filter-action', copy: 'detail.timeline.filterReset', attrs: { type: 'button' } });
  const empty = h('p', { class: 'timeline-filter-empty', copy: 'detail.timeline.filterNone', attrs: { hidden: 'hidden' } });
  const state = { type: 'all', channel: 'all', category: 'all' };
  const searchMarks: HTMLElement[] = [];
  let firstHit: Entry | undefined;

  function groupButtons(group: keyof typeof state, title: string, options: Array<[string, string]>): HTMLElement {
    const buttons = options.map(([value, copy]) => h('button', {
      class: 'timeline-filter-button',
      attrs: { type: 'button', 'data-value': value, 'aria-pressed': String(value === 'all') }, copy,
    }));
    for (const [index, [value]] of options.entries()) buttons[index].addEventListener('click', () => {
      state[group] = value;
      apply();
    });
    return h('div', { class: 'timeline-filter-group', attrs: {
      role: 'group', 'aria-label': formatCopy(title), 'data-filter': group,
    }, children: [
      h('span', { class: 'timeline-filter-group__label', copy: title }),
      h('div', { class: 'timeline-filter-buttons', children: buttons }),
    ] });
  }

  const typeOptions: Array<[string, string]> = [['all', 'detail.timeline.filterAll'], ['official', 'detail.timeline.filterOfficial'],
    ['field', 'detail.timeline.filterField']];
  if (categories.size) typeOptions.push(['config', 'detail.timeline.filterConfig']);
  const typeFilter = vehicleView ? groupButtons('type', 'detail.timeline.filterType', typeOptions) : null;
  const channelFilter = categories.size ? groupButtons('channel', 'detail.timeline.filterChannel', [
    ['all', 'detail.timeline.filterAll'], ['live', 'gameplay.channel.live'], ['dev', 'gameplay.channel.dev'],
  ]) : null;
  const categoryFilter = categories.size > 1 ? groupButtons('category', 'gameplay.filterMetric', [
    ['all', 'gameplay.group.all'],
    ...(['reload', 'armor', 'mobility', 'missile'] as GameplayGroup[]).filter((category) => categories.has(category))
      .map((category): [string, string] => [category, 'gameplay.group.' + category]),
  ]) : null;

  const total = cards.reduce((sum, { day }) => sum + day.entries.length, 0);
  function apply() {
    const parents = new Set<Node>();
    for (const mark of searchMarks) {
      if (mark.parentNode) parents.add(mark.parentNode);
      mark.replaceWith(...mark.childNodes);
    }
    for (const parent of parents) parent.normalize();
    searchMarks.length = 0;

    const terms = searchInput.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    const filtered = terms.length > 0 || Object.values(state).some((value) => value !== 'all');
    const literals = terms.sort((a, b) => b.length - a.length).map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const pattern = literals.length ? new RegExp(`(?=(${literals.join('|')}))`, 'giu') : null;
    let shown = 0;
    firstHit = undefined;
    for (const { day, article, rail, railCount, dayCount, sections } of cards) {
      const counts: Counts = { official: 0, field: 0, config: 0 };
      for (const entry of day.entries) {
        const match = (state.type === 'all' || entry.kind === state.type) &&
          (entry.kind !== 'config' || (state.channel === 'all' || entry.channel === state.channel) &&
            (state.category === 'all' || entry.category === state.category)) &&
          terms.every((term) => entry.search.includes(term));
        entry.node.hidden = !match;
        if (!match) continue;
        counts[entry.kind] += 1;
        if (filtered && !firstHit) firstHit = entry;
        if (pattern) markTimelineMatches(entry.node, pattern, searchMarks);
      }
      const visible = counts.official + counts.field + counts.config;
      shown += visible;
      article.hidden = visible === 0;
      rail.hidden = visible === 0;
      dayCount.textContent = formatCopy(countsCopy, counts);
      railCount.textContent = dayCount.textContent;
      for (const { kind, section, count } of sections) {
        section.hidden = counts[kind] === 0;
        count.textContent = String(counts[kind]);
      }
      if (visible && pattern) {
        for (const target of article.querySelectorAll<HTMLElement>('.timeline-day__date-block')) {
          markTimelineMatches(target, pattern, searchMarks);
        }
        for (const target of rail.querySelectorAll<HTMLElement>('.timeline-rail__date, .timeline-rail__versions')) {
          markTimelineMatches(target, pattern, searchMarks);
        }
      }
    }
    for (const group of [typeFilter, channelFilter, categoryFilter]) {
      if (!group) continue;
      const name = group.dataset.filter as keyof typeof state;
      group.hidden = name !== 'type' && state.type !== 'all' && state.type !== 'config';
      for (const button of group.querySelectorAll('button')) {
        const active = state[name] === button.dataset.value;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
      }
    }
    resultCount.textContent = formatCopy('detail.timeline.filterCount', { shown, total });
    firstMatch.hidden = !firstHit;
    if (firstHit) firstMatch.textContent = formatCopy('detail.timeline.filterFirstMatch', {
      date: firstHit.node.closest('.timeline-day')?.getAttribute('data-date') ?? '?',
      version: firstHit.version, label: firstHit.label,
    });
    jumpButton.disabled = !firstHit;
    empty.hidden = shown > 0;
  }

  let jumpTimer: number;
  const jumpToFirst = () => firstHit?.node.scrollIntoView({ block: 'center' });
  searchInput.addEventListener('input', () => {
    apply();
    window.clearTimeout(jumpTimer);
    if (searchInput.value.trim().length >= 2) jumpTimer = window.setTimeout(jumpToFirst, 320);
  });
  const clear = () => {
    window.clearTimeout(jumpTimer);
    searchInput.value = '';
    apply();
    searchInput.focus();
  };
  searchInput.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); clear(); }
    if (event.key === 'Enter') { event.preventDefault(); jumpToFirst(); }
  });
  clearButton.addEventListener('click', clear);
  jumpButton.addEventListener('click', jumpToFirst);
  resetButton.addEventListener('click', () => {
    state.type = state.channel = state.category = 'all';
    clear();
  });

  const toolbar = h('div', { class: 'timeline-toolbar', attrs: { id: 'gameplay' }, children: [
    h('div', { class: 'timeline-search', children: [
      h('label', { class: 'timeline-search__label', copy: 'detail.timeline.filterSearchLabel', attrs: { for: 'detail-timeline-query' } }),
      searchInput, clearButton,
    ] }),
    h('div', { class: 'timeline-filter-row', children: [typeFilter, channelFilter, categoryFilter] }),
    h('div', { class: 'timeline-filter-meta', children: [
      h('div', { class: 'timeline-filter-meta__left', children: [resultCount, firstMatch] }),
      h('div', { class: 'timeline-filter-actions', children: [jumpButton, resetButton] }),
      vehicleView && channelFilter && h('p', { class: 'timeline-filter-note', copy: 'detail.timeline.filterNote' }),
    ] }),
  ] });
  apply();
  return h('div', { class: 'timeline-layout', attrs: { id: 'dossier-changes' }, children: [
    h('aside', { class: 'timeline-rail', children: [
      h('p', { class: 'timeline-rail__title', copy: 'detail.timeline.rail' }),
      h('nav', { class: 'timeline-rail__nav', attrs: { 'aria-label': formatCopy('detail.timeline.rail') },
        children: cards.map(({ rail }) => rail) }),
    ] }),
    h('div', { class: 'timeline-feed', children: [toolbar, ...cards.map(({ article }) => article), empty] }),
  ] });
}

function renderHistory(
  history: VehicleHistory | undefined,
  officialChanges: DossierChange[],
  gameplay: VehicleGameplay | null,
): HTMLElement {
  const timeline = renderTimeline(officialChanges, history?.changes ?? [], gameplay?.events ?? [], 'vehicle');
  if (!history) return h('section', {
    class: 'dossier-block history-block',
    attrs: { id: 'dossier-history', 'aria-labelledby': 'dossier-history-title' },
    children: [h('h2', { class: 'dossier-block__title', copy: 'detail.timeline.title', attrs: { id: 'dossier-history-title' } }), timeline],
  });
  const parameterCount = gameplay?.events.reduce((count, event) => count + event.changes.length, 0) ?? 0;
  const { coverage, summary } = history;
  const api = coverage.api;
  const datamine = coverage.datamine;

  const apiCard = h('div', {
    class: 'history-card',
    children: [
      h('h3', { copy: 'detail.history.api' }),
      api.mapped
        ? h('div', {
            class: 'history-card__facts',
            children: [
              h('code', { text: api.apiId ?? '' }),
              h('p', { copy: 'detail.history.apiCoverage', vars: { count: api.versionCount } }),
              h('p', {
                copy: 'detail.history.covers217',
                vars: { value: api.covers217 ? formatCopy('detail.history.yes') : formatCopy('detail.history.no') },
              }),
              h('p', { text: `${formatCopy('detail.history.first')}: ${api.firstVersion ?? '—'} · ${formatCopy('detail.history.last')}: ${api.lastVersion ?? '—'}` }),
            ],
          })
        : h('p', { copy: 'detail.history.apiNoData' }),
    ],
  });

  const datamineCard = h('div', {
    class: 'history-card',
    children: [
      h('h3', { copy: 'detail.history.datamine' }),
      datamine.available
        ? h('div', {
            class: 'history-card__facts',
            children: [
              h('code', { text: datamine.path ?? '' }),
              h('p', { copy: 'detail.history.datamineCoverage', vars: { count: datamine.snapshotCount } }),
              h('p', {
                copy: 'detail.history.covers217',
                vars: { value: datamine.covers217 ? formatCopy('detail.history.yes') : formatCopy('detail.history.no') },
              }),
              h('p', {
                text: `${formatCopy('detail.history.first')}: ${datamine.firstGameVersion ?? '—'} / ${datamine.firstCommitDate ?? '—'} · ${formatCopy('detail.history.last')}: ${datamine.lastGameVersion ?? '—'} / ${datamine.lastCommitDate ?? '—'}`,
              }),
            ],
          })
        : h('p', { copy: 'detail.history.datamineNoData' }),
      gameplay ? h('p', { copy: 'gameplay.coverage', vars: { first: gameplay.bounds.from.version, last: gameplay.bounds.through.version } })
        : h('p', { copy: 'gameplay.unavailable' }),
    ],
  });

  const officialCard = h('div', {
    class: 'history-card',
    children: [
      h('h3', { copy: 'detail.history.official' }),
      h('div', {
        class: 'history-card__facts',
        children: [
          h('p', {
            copy: 'detail.history.officialDates',
            vars: {
              date: history.official.timelineDate,
              type: history.official.dateType,
              apiDate: history.official.apiReleaseDate ?? '—',
            },
          }),
          h('p', { text: `${formatCopy('detail.history.devAppearance')}: ${history.official.devFirstAppearance ?? formatCopy('detail.history.notRecorded')}` }),
          h('p', { text: `${formatCopy('detail.history.releaseDate')}: ${history.official.releaseDate ?? formatCopy('detail.history.notRecorded')}` }),
          h('p', { text: `${formatCopy('detail.history.eventOpen')}: ${history.official.eventOpenDate ?? formatCopy('detail.history.notRecorded')}` }),
          h('p', { text: `${formatCopy('detail.history.clientDataDate')}: ${history.official.clientDataDate ?? formatCopy('detail.history.clientDateUnavailable')}` }),
          h('p', { text: `${formatCopy('detail.history.status')}: ${history.official.status}${history.official.eventEnd ? ` · ${formatCopy('detail.history.eventEnd')}: ${history.official.eventEnd}` : ''}` }),
        ],
      }),
    ],
  });

  const majorStrip = h('div', {
    class: 'major-coverage',
    children: coverage.majors.map((major) => {
      const className = [
        'major-chip',
        major.api ? 'major-chip--api' : '',
        major.datamine ? 'major-chip--datamine' : '',
        !major.api && !major.datamine ? 'major-chip--gap' : '',
      ].filter(Boolean).join(' ');
      return h('span', {
        class: className,
        text: major.version,
        attrs: {
          title: `${major.version}${major.date ? ` · ${major.date}` : ''}${major.api ? ' · API' : ''}${major.datamine ? ' · Datamine' : ''}${!major.api && !major.datamine ? ' · 无数据' : ''}`,
        },
      });
    }),
  });

  const snapshotRows = history.snapshots.map((snapshot: HistorySnapshot) => {
    const source = snapshot.source === 'wt-vehicles-api' ? formatCopy('detail.history.api') : formatCopy('detail.history.datamine');
    const commit = snapshot.commitSha
      ? externalLink(snapshot.commitSha.slice(0, 10), snapshot.commitUrl ?? snapshot.sourceUrl ?? '', 'history-link')
      : h('span', { text: '—' });
    return h('tr', {
      children: [
        h('td', { text: source }),
        h('td', { children: [h('code', { text: snapshot.gameVersion })] }),
        h('td', {
          children: [
            commit,
            snapshot.commitDate ? h('span', { text: ` · ${snapshot.commitDate}` }) : null,
          ],
        }),
        h('td', { text: snapshot.officialUpdateDate ?? '—' }),
        h('td', { text: snapshot.snapshotDate ?? '—' }),
      ],
    });
  });

  const countText = h('p', {
    class: 'history-summary__counts',
    copy: 'detail.history.counts',
    vars: summary,
  });

  return h('section', {
    class: 'dossier-block history-block',
    attrs: { id: 'dossier-history', 'aria-labelledby': 'dossier-history-title' },
    children: [
      h('div', {
        class: 'dossier-block__head',
        children: [
          h('h2', { class: 'dossier-block__title', copy: 'detail.timeline.title', attrs: { id: 'dossier-history-title' } }),
          h('div', {
            class: 'dossier-block__notes',
            children: [
              h('p', { class: 'dossier-block__note', copy: 'detail.timeline.note' }),
              h('p', { class: 'dossier-block__note', copy: 'detail.history.translationNote' }),
              h('p', { class: 'dossier-block__note', copy: 'detail.history.dateNote' }),
              h('p', { class: 'dossier-block__note', copy: 'detail.history.ruleNote' }),
              h('p', {
                class: 'dossier-block__count timeline-summary',
                copy: 'detail.timeline.summary',
                vars: {
                  official: officialChanges.length,
                  field: history.changes.length,
                  config: parameterCount,
                },
              }),
            ],
          }),
        ],
      }),
      h('div', { class: 'history-coverage-grid', children: [apiCard, datamineCard, officialCard] }),
      h('div', {
        class: 'history-coverage-meta',
        children: [
          h('div', { class: 'history-coverage-meta__head', children: [h('h3', { copy: 'detail.history.coverage' }), countText] }),
          majorStrip,
          h('div', {
            class: 'history-legend',
            children: [
              h('span', { copy: 'detail.history.legend' }),
              h('span', { class: 'major-chip major-chip--api', copy: 'detail.history.legendApiShort' }),
              h('span', { class: 'major-chip major-chip--datamine', copy: 'detail.history.legendDatamineShort' }),
              h('span', { class: 'major-chip major-chip--gap', copy: 'detail.history.legendGapShort' }),
            ],
          }),
          h('p', { class: 'history-gaps', copy: 'detail.history.method', vars: { method: coverage.method } }),
          h('p', {
            class: 'history-gaps',
            copy: coverage.gaps.length ? 'detail.history.gapList' : 'detail.history.noGaps',
            vars: coverage.gaps.length ? { versions: coverage.gaps.join('、') } : undefined,
          }),
          h('p', { class: 'history-small-note', copy: 'detail.history.coverageNote' }),
          h('p', { class: 'history-small-note', copy: 'detail.history.noiseNote' }),
          h('p', {
            class: 'history-small-note',
            children: [externalLink(formatCopy('detail.history.coverageJson'), '/data/history-coverage.json', 'history-link')],
          }),
        ],
      }),
      h('details', {
        class: 'history-snapshots',
        children: [
          h('summary', {
            copy: 'detail.history.snapshots',
            vars: { count: history.snapshots.length },
          }),
          h('div', {
            class: 'table-scroll history-table-scroll',
            children: [
              h('table', {
                children: [
                  h('thead', {
                    children: [
                      h('tr', {
                        children: [
                          h('th', { copy: 'detail.history.snapshotSource', attrs: { scope: 'col' } }),
                          h('th', { copy: 'detail.history.version', attrs: { scope: 'col' } }),
                          h('th', { copy: 'detail.history.commitDate', attrs: { scope: 'col' } }),
                          h('th', { copy: 'detail.history.officialDate', attrs: { scope: 'col' } }),
                          h('th', { copy: 'detail.history.snapshotDate', attrs: { scope: 'col' } }),
                        ],
                      }),
                    ],
                  }),
                  h('tbody', { children: snapshotRows }),
                ],
              }),
            ],
          }),
        ],
      }),
      timeline,
    ],
  });
}

function setupTimelineRail(root: HTMLElement): void {
  const links = new Map(
    [...root.querySelectorAll<HTMLAnchorElement>('.timeline-rail__link')].map((link) => [
      link.hash.slice(1),
      link,
    ]),
  );
  const days = [...root.querySelectorAll<HTMLElement>('.timeline-day')];
  if (!links.size || !days.length || typeof IntersectionObserver === 'undefined') return;
  const setActive = (id: string): void => {
    for (const [anchor, link] of links) {
      link.classList.toggle('is-active', anchor === id);
    }
  };
  setActive(days[0].id);
  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]) setActive(visible[0].target.id);
    },
    { rootMargin: '-100px 0px -65% 0px', threshold: 0 },
  );
  for (const day of days) observer.observe(day);
}

function showDossier(container: HTMLElement, rendered: HTMLElement): void {
  container.replaceChildren(rendered);
  setupTimelineRail(rendered);
  const target = document.getElementById(window.location.hash.slice(1));
  if (target && rendered.contains(target)) target.scrollIntoView({ block: 'start' });
}

function renderDossier(
  vehicle: VehicleRelease,
  dossier: VehicleDossier,
  gameplay: VehicleGameplay | null,
): HTMLElement {
  const changes = changeMap(dossier);
  const identity = dossier.identity;
  const image = dossier.image;
  const rankValue = identity?.rank || (vehicle.rank === null ? formatCopy('vehicle.rankUnknown') : ROMAN[vehicle.rank] ?? String(vehicle.rank));
  const brItems = identity ? Object.entries(identity.br) : [];
  const backLink = h('a', {
    class: 'btn btn--ghost dossier__back',
    copy: 'detail.back',
    attrs: { href: '/#timeline' },
  });
  const imageNode = image
    ? h('img', {
        class: 'dossier__image',
        attrs: {
          src: image.src,
          alt: image.alt,
          width: image.width,
          height: image.height,
          decoding: 'async',
        },
      })
    : h('div', {
        class: 'dossier__image dossier__image--empty',
        attrs: { 'aria-hidden': 'true' },
      });

  const head = h('header', {
    class: 'dossier-head',
    children: [
      h('div', { class: 'dossier-head__media', children: [imageNode] }),
      h('div', {
        class: 'dossier-head__body',
        children: [
          h('p', {
            class: 'dossier-head__kicker',
            children: [
              h('span', { copy: 'detail.kicker' }),
              h('span', { text: `${vehicle.version} · ${vehicle.updateName} · ${vehicle.date}` }),
            ],
          }),
          h('h1', { class: 'dossier-head__title', text: vehicle.name }),
          h('p', { class: 'dossier-head__sub', copy: 'detail.subtitle' }),
          h('div', {
            class: 'dossier-head__badges',
            children: [
              h('span', { class: 'dossier-badge', children: [h('span', { copy: 'detail.meta.rank' }), h('strong', { text: rankValue })] }),
              ...brItems.map(([mode, value]) =>
                h('span', {
                  class: 'dossier-badge dossier-badge--br',
                  children: [h('span', { text: translateLabel(mode) }), h('strong', { text: value })],
                }),
              ),
              h('span', { class: 'dossier-badge', children: [h('span', { copy: 'detail.meta.category' }), h('strong', { copy: `category.${vehicle.category}` })] }),
            ],
          }),
          h('dl', {
            class: 'dossier-meta',
            children: [
              metaItem('detail.meta.role', vehicle.role),
              metaItem(
                'detail.meta.acquisition',
                vehicle.acquisitionQualifier
                  ? h('span', {
                      children: [
                        h('span', { copy: `filters.acquisition.${vehicle.acquisitionKey}` }),
                        `（${vehicle.acquisitionQualifier}）`,
                      ],
                    })
                  : h('span', { copy: `filters.acquisition.${vehicle.acquisitionKey}` }),
              ),
              identity?.research ? metaItem('detail.meta.research', identity.research) : null,
              identity?.purchase ? metaItem('detail.meta.purchase', identity.purchase) : null,
              metaItem('detail.meta.status', h('span', { class: `status status--${vehicle.statusKey}`, copy: `status.${vehicle.statusKey}` })),
            ],
          }),
          h('div', {
            class: 'dossier-head__actions',
            children: [
              backLink,
              dossier.wiki
                ? h('a', {
                    class: 'btn',
                    copy: 'detail.wikiLink',
                    attrs: {
                      href: dossier.wiki.url,
                      target: '_blank',
                      rel: 'noopener noreferrer',
                    },
                  })
                : null,
            ],
          }),
          dossier.wiki
            ? h('p', {
                class: 'dossier-head__wiki-version',
                copy: 'detail.wikiVersion',
                vars: {
                  version: dossier.wiki.specVersion || markdownToText(formatCopy('detail.specVersionMissing')),
                  date: dossier.wiki.retrievedAt,
                },
              })
            : null,
          h('div', {
            class: 'dossier-head__sources',
            children: [
              h('span', { class: 'dossier-head__sources-label', copy: 'detail.officialSource' }),
              ...vehicle.sources.map((source) => externalLink(source.label, source.url, 'source-link')),
            ],
          }),
        ],
      }),
    ],
  });

  const breadcrumb = h('nav', {
    class: 'breadcrumb',
    attrs: { 'aria-label': '面包屑' },
    children: [
      h('a', { copy: 'detail.breadcrumb.timeline', attrs: { href: '/#timeline' } }),
      h('span', { text: '/', attrs: { 'aria-hidden': 'true' } }),
      h('span', { text: vehicle.name }),
    ],
  });

  const paramsSection = h('section', {
    class: 'dossier-block',
    attrs: { id: 'dossier-params', 'aria-labelledby': 'dossier-params-title' },
    children: [
      h('div', {
        class: 'dossier-block__head',
        children: [
          h('h2', { class: 'dossier-block__title', copy: 'detail.params.title', attrs: { id: 'dossier-params-title' } }),
          h('p', { class: 'dossier-block__note', copy: 'detail.params.note' }),
        ],
      }),
      h('details', {
        class: 'params-collapse',
        attrs: { id: 'params-collapse', ...(dossier.sections.length ? {} : { open: true }) },
        children: [
          h('summary', { copy: 'detail.params.toggle' }),
          dossier.sections.length
            ? h('div', {
                class: 'dossier-sections',
                children: dossier.sections.map((section) => renderSection(section, changes)),
              })
            : h('div', {
                class: 'dossier-missing',
                children: [
                  h('h3', { copy: 'detail.missingTitle' }),
                  h('p', { text: dossier.notice ?? markdownToText(formatCopy('detail.missingNote')) }),
                ],
              }),
        ],
      }),
    ],
  });

  const historySection = renderHistory(dossier.history, dossier.changes, gameplay);

  return h('div', {
    class: 'dossier',
    children: [breadcrumb, head, renderMountedMissiles(gameplay), paramsSection, historySection],
  });
}

function renderEmpty(vehicle: VehicleRelease | null, error: boolean): HTMLElement {
  const titleKey = error ? 'detail.errorTitle' : vehicle ? 'detail.missingTitle' : 'detail.notFoundTitle';
  const noteKey = error ? 'detail.errorNote' : vehicle ? 'detail.missingNote' : 'detail.notFoundNote';
  return h('div', {
    class: 'dossier dossier--empty',
    children: [
      h('a', { class: 'btn btn--ghost dossier__back', copy: 'detail.back', attrs: { href: '/#timeline' } }),
      h('h1', { copy: titleKey }),
      h('p', { copy: noteKey }),
      error
        ? h('button', {
            class: 'btn',
            copy: 'detail.retry',
            attrs: { type: 'button' },
          })
        : null,
    ],
  });
}

export async function bootVehiclePage(vehicleId: string): Promise<void> {
  const app = document.getElementById('app');
  if (!app) return;
  const vehicle = data.vehicles.find((item) => item.id === vehicleId) ?? null;
  const main = h('main', { attrs: { id: 'main', tabindex: '-1' } });
  app.replaceChildren(buildTopline(), buildHeader(), main, buildFooter());
  if (!vehicle) {
    main.append(h('div', { class: 'container', children: [renderEmpty(null, false)] }));
    document.title = `${formatCopy('detail.notFoundTitle')} — ${formatCopy('brand.name')}`;
    return;
  }

  document.title = `${vehicle.name} · ${vehicle.version} ${vehicle.updateName} — ${formatCopy('brand.name')}`;
  const description = `${vehicle.name}（${vehicle.version} ${vehicle.updateName}，${vehicle.date}）的官方 Wiki 参数、Rank、战斗评分与官方更新日志变更记录。`;
  document.querySelector('meta[name="description"]')?.setAttribute('content', description);
  document.querySelector('meta[property="og:title"]')?.setAttribute('content', document.title);
  document.querySelector('meta[property="og:description"]')?.setAttribute('content', description);

  const container = h('div', { class: 'container' });
  main.append(container);
  const loading = h('div', {
    class: 'container dossier-loading',
    attrs: { role: 'status', 'aria-live': 'polite' },
    children: [h('p', { copy: 'detail.loading' })],
  });
  container.append(loading);
  main.setAttribute('aria-busy', 'true');

  const load = async (): Promise<void> => {
    container.replaceChildren(loading);
    main.setAttribute('aria-busy', 'true');
    try {
      const [response, gameplay] = await Promise.all([
        fetch(`/data/vehicles/${encodeURIComponent(vehicle.id)}.json`, {
          headers: { Accept: 'application/json' },
        }),
        fetch(`/data/gameplay/vehicles/${encodeURIComponent(vehicle.id)}.json`)
          .then(async (result) => result.ok ? await result.json() as VehicleGameplay : null)
          .catch(() => null),
      ]);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const dossier = (await response.json()) as VehicleDossier;
      if (dossier.id !== vehicle.id) throw new Error('Dossier id mismatch');
      const rendered = renderDossier(vehicle, dossier, gameplay?.id === vehicle.id ? gameplay : null);
      showDossier(container, rendered);
      main.removeAttribute('aria-busy');
    } catch (error) {
      console.error(error);
      const empty = renderEmpty(vehicle, true);
      const retry = empty.querySelector<HTMLButtonElement>('button');
      retry?.addEventListener('click', () => void load());
      container.replaceChildren(empty);
      main.removeAttribute('aria-busy');
    }
  };

  await load();
  document.querySelectorAll<HTMLAnchorElement>('a.dossier__back').forEach((link) => {
    link.addEventListener('click', (event) => {
      if (history.length > 1 && document.referrer.startsWith(window.location.origin)) {
        event.preventDefault();
        history.back();
      }
    });
  });
  if (import.meta.env.DEV) {
    void import('./editor').then(({ mountCopyEditor }) => mountCopyEditor());
  }
}

export async function bootMissilePage(id: string): Promise<void> {
  const app = document.getElementById('app');
  if (!app) return;
  const content = h('div', { class: 'container' });
  const main = h('main', { attrs: { id: 'main', tabindex: '-1' }, children: [content] });
  app.replaceChildren(buildTopline(), buildHeader(), main, buildFooter());
  const load = async () => {
    main.setAttribute('aria-busy', 'true');
    content.replaceChildren(h('p', { copy: 'gameplay.loadingMissile', attrs: { role: 'status' } }));
    try {
      const response = await fetch(`/data/gameplay/missiles/${encodeURIComponent(id)}.json`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const missile = await response.json() as MissileHistory;
      if (missile.id !== id) throw new Error('Missile ID mismatch');
      document.title = `${missile.name} · ${formatCopy('gameplay.missileTitle')} — ${formatCopy('brand.name')}`;
      showDossier(content, renderMissile(missile, renderTimeline([], [], missile.events, 'missile')));
    } catch {
      const retry = h('button', { class: 'btn', copy: 'detail.retry', attrs: { type: 'button' } });
      retry.addEventListener('click', () => void load());
      content.replaceChildren(h('div', { class: 'empty', children: [
        h('p', { copy: 'gameplay.missileUnavailable' }), retry,
        h('a', { class: 'source-link', copy: 'gameplay.backToMissiles', attrs: { href: '/?type=missile#timeline' } }),
      ] }));
    } finally {
      main.removeAttribute('aria-busy');
    }
  };
  await load();
  if (import.meta.env.DEV) void import('./editor').then(({ mountCopyEditor }) => mountCopyEditor());
}
