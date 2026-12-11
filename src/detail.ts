import rawData from './generated/timeline.json';
import './dossier.css';
import { formatCopy } from './copy';
import { h, externalLink, type Child } from './dom';
import { translateCell, translateLabel, translateTableHeader, translateValue } from './i18n';
import { markdownToText } from './markdown';
import type {
  ConfigChange,
  ConfigCommit,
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
  VehicleConfigHistory,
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
  const direction = change.direction;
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
              h('code', { text: historyValue(change.oldValue, change.unit) }),
            ],
          }),
          h('span', { class: 'history-arrow', text: '→', attrs: { 'aria-hidden': 'true' } }),
          h('div', {
            class: 'history-value',
            children: [
              h('span', { class: 'history-value__label', copy: 'detail.history.new' }),
              h('code', { text: historyValue(change.newValue, change.unit) }),
            ],
          }),
        ],
      }),
      h('p', { class: 'history-interpretation', text: change.interpretation }),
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

const FOCUS_VALUES = new Set(['armor', 'weapon', 'sensor', 'mobility', 'flight', 'loadout']);

const CONFIG_CATEGORY_LABELS: Record<string, string> = {
  protection: '装甲与损伤模型',
  weapons: '武器与弹药',
  'sensors-firecontrol': '传感器与火控',
  mobility: '机动与物理',
  'flight-model': '飞行模型',
  progression: '改装件与进度',
  effects: '视觉特效',
  cosmetic: '外观',
  audio: '音效',
  unclassified: '未分类',
  format: '格式迁移',
};

function configChannelLabel(channel: 'dev' | 'live' | 'unknown'): string {
  if (channel === 'live') return formatCopy('detail.config.live');
  if (channel === 'dev') return formatCopy('detail.config.dev');
  return formatCopy('detail.config.unknown');
}

function renderConfigChange(change: ConfigChange): HTMLElement {
  const element = h('div', {
    class: `config-change config-change--${change.direction}`,
    attrs: { 'data-focus': change.focus ?? 'irrelevant' },
    children: [
      h('div', {
        class: 'config-change__head',
        children: [
          h('span', {
            class: `history-badge history-badge--${change.direction}`,
            copy: `detail.history.${change.direction}`,
          }),
          h('span', { class: 'config-change__label', text: change.fieldLabel }),
          h('code', { class: 'config-change__key', text: change.fieldKey }),
          change.impact
            ? h('span', { class: 'config-change__impact', text: change.impact })
            : null,
        ],
      }),
      h('div', {
        class: 'config-diff',
        children: [
          h('div', {
            class: 'config-diff__side config-diff__old',
            children: [
              h('span', { class: 'config-diff__label', copy: 'detail.history.old' }),
              h('code', { text: change.oldText, attrs: { title: change.oldText } }),
            ],
          }),
          h('span', { class: 'config-diff__arrow', text: '→', attrs: { 'aria-hidden': 'true' } }),
          h('div', {
            class: 'config-diff__side config-diff__new',
            children: [
              h('span', { class: 'config-diff__label', copy: 'detail.history.new' }),
              h('code', { text: change.newText, attrs: { title: change.newText } }),
            ],
          }),
          h('span', {
            class: 'config-diff__delta',
            text: change.deltaText ?? '',
            attrs: { title: formatCopy('detail.config.delta') },
          }),
        ],
      }),
      h('div', {
        class: 'config-change__ai',
        children: [
          h('div', {
            class: 'config-change__ai-head',
            children: [
              h('span', { class: 'config-change__ai-label', copy: 'detail.config.ai' }),
              change.aiConfidence
                ? h('span', {
                    class: `config-change__ai-confidence config-change__ai-confidence--${change.aiConfidence}`,
                    text: formatCopy(`detail.config.aiConfidence${change.aiConfidence[0].toUpperCase()}${change.aiConfidence.slice(1)}`),
                  })
                : null,
              h('span', { class: 'config-change__ai-note', copy: 'detail.config.aiNote' }),
            ],
          }),
          h('div', {
            class: 'config-change__ai-rows',
            children: [
              h('div', {
                class: 'config-change__ai-row',
                children: [
                  h('span', { class: 'config-change__ai-row-label', copy: 'detail.config.aiWhat' }),
                  h('p', { text: change.aiMeaning || formatCopy('detail.config.aiUnknown') }),
                ],
              }),
              h('div', {
                class: 'config-change__ai-row',
                children: [
                  h('span', { class: 'config-change__ai-row-label', copy: 'detail.config.aiChangeLabel' }),
                  h('p', { text: change.aiChange || change.interpretation }),
                ],
              }),
              h('div', {
                class: 'config-change__ai-row',
                children: [
                  h('span', { class: 'config-change__ai-row-label', copy: 'detail.config.aiEffectLabel' }),
                  h('p', {
                    children: [
                      change.aiEffect || '',
                      change.aiDirection ? h('strong', { text: ` ${change.aiDirection}` }) : null,
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      h('div', {
        class: 'config-change__meta',
        children: [
          h('span', { text: change.categoryLabel }),
          h('span', { class: 'config-change__path', text: change.fieldPath }),
          change.changeType ? h('span', { text: change.changeType }) : null,
        ],
      }),
    ],
  });
  (element as HTMLElement & { __search?: string }).__search = [
    change.fieldPath,
    change.fieldLabel,
    change.fieldKey,
    change.oldText,
    change.newText,
    change.aiMeaning,
    change.aiChange,
    change.aiEffect,
    change.interpretation,
  ].filter(Boolean).join(' ').toLocaleLowerCase();
  return element;
}

function renderConfigCommit(commit: ConfigCommit): HTMLElement {
  const visibleChanges = commit.changes.slice(0, 200);
  const truncated = commit.changes.length > visibleChanges.length;
  const searchText = commit.changes
    .map((change) =>
      [
        change.fieldPath,
        change.fieldLabel,
        change.fieldKey,
        change.oldText,
        change.newText,
        change.aiMeaning,
        change.aiChange,
        change.aiEffect,
        change.interpretation,
      ].filter(Boolean).join(' '))
    .join(' ');
  const categoryChips = Object.entries(commit.categories)
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) =>
      h('span', {
        class: 'config-category',
        text: `${CONFIG_CATEGORY_LABELS[category] ?? category} ${count}`,
        attrs: { title: category },
      }),
    );
  const source = externalLink(formatCopy('detail.history.sourceLink'), commit.sourceUrl, 'history-link');
  const element = h('details', {
    class: 'config-commit',
    attrs: {
      'data-channel': commit.channel,
      'data-cross': commit.comparisonType === 'cross-channel' ? '1' : '0',
      'data-focus': commit.changes.some((change) => FOCUS_VALUES.has(change.focus ?? '')) ? 'relevant' : 'irrelevant',
    },
    children: [
      h('summary', {
        class: 'config-commit__summary',
        children: [
          h('span', { class: 'config-commit__version', text: commit.version }),
          h('span', {
            class: `config-channel config-channel--${commit.channel}`,
            text: configChannelLabel(commit.channel),
          }),
          commit.fallbackCrossChannel
            ? h('span', { class: 'config-category', copy: 'detail.config.cross' })
            : null,
          commit.derived
            ? h('span', { class: 'config-category config-category--derived', copy: 'detail.config.derived', attrs: { title: commit.derivedNote ?? '' } })
            : null,
          commit.comparisonType === 'cross-channel' && !commit.fallbackCrossChannel
            ? h('span', { class: 'config-category config-category--cross', copy: 'detail.config.crossChannel', attrs: { title: formatCopy('detail.config.crossChannelNote') } })
            : null,
          commit.dependencyType
            ? h('span', {
                class: 'config-category',
                copy: commit.dependencyType === 'shared-weapon' ? 'detail.config.sharedWeaponBadge' : 'detail.config.sharedBadge',
                attrs: { title: commit.mappingNote ?? formatCopy('detail.config.mappingNote') },
              })
            : null,
          h('span', {
            class: 'config-commit__count',
            copy: 'detail.config.summary',
            vars: { count: commit.changeCount },
          }),
          h('span', { class: 'config-commit__categories', children: categoryChips }),
          commit.dependencyType === 'shared-weapon' && commit.dependencyPath
            ? h('code', { class: 'config-commit__dep', text: commit.dependencyPath.split('/').slice(-1)[0] ?? '' })
            : null,
        ],
      }),
      h('div', {
        class: 'config-commit__body',
        children: [
          h('div', {
            class: 'config-commit__meta',
            children: [
              h('span', { text: `${formatCopy('detail.history.commit')} ${commit.commitSha.slice(0, 12)}` }),
              h('span', { text: `${commit.previousVersion ?? '—'} → ${commit.version}` }),
              commit.dependencyPath ? h('code', { class: 'config-change__key', text: commit.dependencyPath }) : null,
              source,
              commit.officialSourceUrl
                ? externalLink(formatCopy('detail.changes.source'), commit.officialSourceUrl, 'history-link')
                : null,
            ],
          }),
          commit.derivedNote
            ? h('p', { class: 'config-commit__derived-note', text: commit.derivedNote })
            : null,
          h('div', {
            class: 'config-change-list',
            children: visibleChanges.map(renderConfigChange),
          }),
          truncated
            ? h('p', {
                class: 'history-small-note',
                copy: 'detail.config.truncated',
                vars: { shown: visibleChanges.length, total: commit.changes.length },
              })
            : null,
        ],
      }),
    ],
  });
  (element as HTMLElement & { __searchText?: string }).__searchText = searchText;
  return element;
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

function renderTimeline(
  history: VehicleHistory,
  officialChanges: DossierChange[],
  config: VehicleConfigHistory | null,
): HTMLElement {
  interface TimelineGroup {
    date: string | null;
    official: DossierChange[];
    field: HistoryChange[];
    config: ConfigCommit[];
    kinds: Set<TimelineDateKind>;
    versions: Set<string>;
  }

  const groups = new Map<string, TimelineGroup>();
  const ensureGroup = (date: string | null): TimelineGroup => {
    const key = date ?? 'unknown';
    if (!groups.has(key)) {
      groups.set(key, { date, official: [], field: [], config: [], kinds: new Set(), versions: new Set() });
    }
    return groups.get(key)!;
  };

  for (const change of officialChanges) {
    const group = ensureGroup(change.date || null);
    group.official.push(change);
    group.kinds.add('official');
    group.versions.add(change.version);
  }
  for (const change of history.changes) {
    const info = historyEventDate(change);
    const group = ensureGroup(info.date);
    group.field.push(change);
    group.kinds.add(info.kind);
    group.versions.add(change.major);
  }
  for (const commit of config?.commits ?? []) {
    const date = commit.date ? commit.date.slice(0, 10) : null;
    const group = ensureGroup(date);
    group.config.push(commit);
    group.kinds.add('config');
    group.versions.add(commit.version.split('.').slice(0, 2).join('.'));
  }
  const sharedCommits = config?.shared?.flightModels.flatMap((model) => model.commits) ?? [];
  for (const commit of sharedCommits) {
    const date = commit.date ? commit.date.slice(0, 10) : null;
    const group = ensureGroup(date);
    group.config.push(commit);
    group.kinds.add('config');
    group.versions.add(commit.version.split('.').slice(0, 2).join('.'));
  }
  for (const commit of config?.sharedWeaponsHistory ?? []) {
    const date = commit.date ? commit.date.slice(0, 10) : null;
    const group = ensureGroup(date);
    group.config.push(commit);
    group.kinds.add('config');
    group.versions.add(commit.version.split('.').slice(0, 2).join('.'));
  }

  const ordered = [...groups.values()].sort((a, b) => {
    if (!a.date && !b.date) return 0;
    if (!a.date) return 1;
    if (!b.date) return -1;
    return a.date < b.date ? 1 : -1;
  });

  for (const group of ordered) {
    group.official.sort((a, b) => compareVersions(b.version, a.version));
    group.field.sort((a, b) => compareVersions(b.toVersion, a.toVersion));
    group.config.sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')));
  }

  const railLinks = ordered.map((group) => {
    const anchor = `timeline-${group.date ? group.date.replace(/-/g, '') : 'unknown'}`;
    const dateLabel = group.date ?? formatCopy('detail.timeline.dateUnknown');
    const versions = [...group.versions].sort(compareVersions).reverse().join(' / ');
    return h('a', {
      class: 'timeline-rail__link',
      attrs: {
        href: `#${anchor}`,
        'aria-label': group.date
          ? formatCopy('detail.timeline.jump', { date: dateLabel })
          : formatCopy('detail.timeline.unknownJump'),
      },
      children: [
        h('span', { class: 'timeline-rail__date', text: dateLabel }),
        h('span', { class: 'timeline-rail__versions', text: versions }),
        h('span', {
          class: 'timeline-rail__counts',
          copy: 'detail.timeline.groupCounts',
          vars: { official: group.official.length, field: group.field.length, config: group.config.length },
        }),
      ],
    });
  });

  const days = ordered.map((group) => {
    const anchor = `timeline-${group.date ? group.date.replace(/-/g, '') : 'unknown'}`;
    const dateLabel = group.date ?? formatCopy('detail.timeline.dateUnknown');
    const versions = [...group.versions].sort(compareVersions).reverse().join(' / ');
    const kinds = (['official', 'major', 'git', 'unknown'] as TimelineDateKind[]).filter((kind) => group.kinds.has(kind));
    return h('article', {
      class: 'timeline-day',
      attrs: { id: anchor, 'data-date': group.date ?? 'unknown' },
      children: [
        h('header', {
          class: 'timeline-day__head',
          children: [
            h('div', {
              class: 'timeline-day__date-block',
              children: [
                group.date
                  ? h('time', { class: 'timeline-day__date', text: group.date, attrs: { datetime: group.date } })
                  : h('span', { class: 'timeline-day__date', text: dateLabel }),
                h('span', { class: 'timeline-day__versions', text: versions }),
              ],
            }),
            h('div', {
              class: 'timeline-day__kinds',
              children: kinds.map((kind) =>
                h('span', {
                  class: `timeline-kind timeline-kind--${kind}`,
                  text: timelineKindLabel(kind),
                }),
              ),
            }),
            h('span', {
              class: 'timeline-day__counts',
              copy: 'detail.timeline.groupCounts',
              vars: { official: group.official.length, field: group.field.length, config: group.config.length },
            }),
          ],
        }),
        group.official.length
          ? h('section', {
              class: 'timeline-day__group timeline-day__group--official',
              children: [
                h('h4', {
                  class: 'timeline-day__group-title',
                  children: [
                    h('span', { copy: 'detail.changes.title' }),
                    h('span', { class: 'timeline-day__group-count', text: String(group.official.length) }),
                  ],
                }),
                h('ul', {
                  class: 'change-list',
                  children: group.official.map((change) => renderChange(change)),
                }),
              ],
            })
          : null,
        group.field.length
          ? h('section', {
              class: 'timeline-day__group timeline-day__group--field',
              children: [
                h('h4', {
                  class: 'timeline-day__group-title',
                  children: [
                    h('span', { copy: 'detail.timeline.field' }),
                    h('span', { class: 'timeline-day__group-count', text: String(group.field.length) }),
                  ],
                }),
                h('div', {
                  class: 'history-change-list',
                  children: group.field.map(renderHistoryChange),
                }),
              ],
            })
          : null,
        group.config.length
          ? h('section', {
              class: 'timeline-day__group timeline-day__group--config',
              children: [
                h('h4', {
                  class: 'timeline-day__group-title',
                  children: [
                    h('span', { copy: 'detail.config.changes' }),
                    h('span', { class: 'timeline-day__group-count', text: String(group.config.length) }),
                  ],
                }),
                h('div', {
                  class: 'config-commit-list',
                  children: group.config.map(renderConfigCommit),
                }),
              ],
            })
          : null,
      ],
    });
  });

  if (!ordered.length) {
    return h('p', { class: 'dossier-empty', copy: 'detail.timeline.empty' });
  }

  const searchInput = h('input', {
    class: 'timeline-search__input',
    attrs: {
      type: 'search',
      placeholder: formatCopy('detail.timeline.filterSearch'),
      'aria-label': formatCopy('detail.timeline.filterSearchLabel'),
      autocomplete: 'off',
    },
  });
  const clearButton = h('button', {
    class: 'timeline-search__clear',
    attrs: { type: 'button', 'aria-label': formatCopy('detail.timeline.filterClear') },
    copy: 'detail.timeline.filterClear',
  });
  const resultCount = h('p', {
    class: 'timeline-filter-status',
    attrs: { 'aria-live': 'polite' },
  });
  const filterNote = h('p', {
    class: 'timeline-filter-note',
    copy: 'detail.timeline.filterNote',
  });
  const focusNote = h('p', {
    class: 'timeline-filter-note',
    copy: 'detail.timeline.filterRelevantNote',
  });
  const empty = h('p', {
    class: 'timeline-filter-empty',
    copy: 'detail.timeline.filterNone',
    attrs: { hidden: 'hidden' },
  });
  const firstMatch = h('p', { class: 'timeline-filter-first' });
  const factsNote = h('p', { class: 'timeline-filter-first' });
  const jumpButton = h('button', {
    class: 'timeline-filter-action',
    attrs: { type: 'button' },
    copy: 'detail.timeline.filterJump',
  });
  const resetButton = h('button', {
    class: 'timeline-filter-action',
    attrs: { type: 'button' },
    copy: 'detail.timeline.filterReset',
  });

  const state = { search: '', type: 'all', channel: 'all', focus: 'relevant' };
  const railByHref = new Map(railLinks.map((link) => [link.getAttribute('href'), link]));

  for (const day of days) {
    for (const entry of day.querySelectorAll<HTMLElement>('.change, .history-change, .config-commit')) {
      if (entry.classList.contains('change')) entry.dataset.kind = 'official';
      else if (entry.classList.contains('history-change')) entry.dataset.kind = 'field';
      else {
        entry.dataset.kind = 'config';
        entry.dataset.channel = entry.getAttribute('data-channel') ?? 'unknown';
        entry.dataset.cross = entry.getAttribute('data-cross') ?? '0';
      }
      (entry as HTMLElement & { __search?: string }).__search = `${(entry as HTMLElement & { __searchText?: string }).__searchText ?? ''} ${entry.textContent ?? ''}`.toLocaleLowerCase();
    }
  }

  const groupButtons = (group: string, options: Array<[string, string]>, activeValue = 'all') =>
    h('div', {
      class: 'timeline-filter-group',
      attrs: {
        role: 'group',
        'aria-label': formatCopy(
          group === 'type'
            ? 'detail.timeline.filterType'
            : group === 'channel'
              ? 'detail.timeline.filterChannel'
              : 'detail.timeline.filterScope',
        ),
      },
      children: [
        h('span', {
          class: 'timeline-filter-group__label',
          copy:
            group === 'type'
              ? 'detail.timeline.filterType'
              : group === 'channel'
                ? 'detail.timeline.filterChannel'
                : 'detail.timeline.filterScope',
        }),
        h('div', {
          class: 'timeline-filter-buttons',
          children: options.map(([value, copyKey]) => {
            const button = h('button', {
              class: 'timeline-filter-button',
              attrs: { type: 'button', 'data-value': value, 'aria-pressed': value === activeValue ? 'true' : 'false' },
              copy: copyKey,
            });
            button.addEventListener('click', () => {
              (state as Record<string, string>)[group] = value;
              for (const sibling of button.parentElement?.children ?? []) {
                if (sibling instanceof HTMLElement) {
                  sibling.classList.toggle('is-active', sibling === button);
                  sibling.setAttribute('aria-pressed', String(sibling === button));
                }
              }
              apply();
            });
            if (value === activeValue) button.classList.add('is-active');
            return button;
          }),
        }),
      ],
    });

  const focusFilter = groupButtons('focus', [
    ['relevant', 'detail.timeline.filterRelevant'],
    ['all', 'detail.timeline.filterEverything'],
  ], 'relevant');
  const typeFilter = groupButtons('type', [
    ['all', 'detail.timeline.filterAll'],
    ['official', 'detail.timeline.filterOfficial'],
    ['field', 'detail.timeline.filterField'],
    ['config', 'detail.timeline.filterConfig'],
  ]);
  const channelFilter = groupButtons('channel', [
    ['all', 'detail.timeline.filterAll'],
    ['live', 'detail.timeline.filterLive'],
    ['dev', 'detail.timeline.filterDev'],
    ['cross', 'detail.timeline.filterCross'],
  ]);

  const apply = () => {
    const query = state.search.trim().toLocaleLowerCase();
    const highlight = Boolean(query) || state.type !== 'all' || state.channel !== 'all';
    let shown = 0;
    let total = 0;
    let firstHit: HTMLElement | null = null;
    for (const element of document.querySelectorAll<HTMLElement>('.is-filter-hit')) {
      element.classList.remove('is-filter-hit');
    }
    for (const day of days) {
      let visible = 0;
      let visibleOfficial = 0;
      let visibleField = 0;
      let visibleConfig = 0;
      for (const entry of day.querySelectorAll<HTMLElement>('.change, .history-change, .config-commit')) {
        total += 1;
        const kind = entry.dataset.kind;
        if (kind === 'config') {
          const changeElements = [...entry.querySelectorAll<HTMLElement>('.config-change')];
          for (const changeElement of changeElements) {
            const focusMatch = state.focus !== 'relevant' || FOCUS_VALUES.has(changeElement.dataset.focus ?? '');
            changeElement.hidden = !focusMatch;
            changeElement.classList.remove('is-filter-hit');
            if (focusMatch && query && ((changeElement as HTMLElement & { __search?: string }).__search ?? '').includes(query)) {
              changeElement.classList.add('is-filter-hit');
              if (entry instanceof HTMLDetailsElement) entry.open = true;
              if (!firstHit) firstHit = changeElement;
            }
          }
          if (state.focus === 'relevant' && !changeElements.some((changeElement) => !changeElement.hidden)) {
            entry.hidden = true;
            continue;
          }
        }
        let match = state.type === 'all' || state.type === kind;
        if (match && state.channel !== 'all' && kind === 'config') {
          match = state.channel === 'cross'
            ? entry.dataset.cross === '1'
            : entry.dataset.channel === state.channel;
        }
        if (match && query) match = ((entry as HTMLElement & { __search?: string }).__search ?? '').includes(query);
        entry.hidden = !match;
        if (match) {
          visible += 1;
          shown += 1;
          if (kind === 'official') visibleOfficial += 1;
          else if (kind === 'field') visibleField += 1;
          else visibleConfig += 1;
          if (highlight) {
            entry.classList.add('is-filter-hit');
            if (!firstHit) firstHit = entry;
          }
          if (query && kind === 'config' && entry instanceof HTMLDetailsElement) entry.open = true;
        }
      }
      const dayCounts = day.querySelector('.timeline-day__counts');
      if (dayCounts) {
        dayCounts.textContent = formatCopy('detail.timeline.groupCounts', {
          official: visibleOfficial,
          field: visibleField,
          config: visibleConfig,
        });
      }
      for (const section of day.querySelectorAll<HTMLElement>('.timeline-day__group')) {
        const sectionEntries = [...section.querySelectorAll<HTMLElement>('.change, .history-change, .config-commit')];
        const sectionVisible = sectionEntries.filter((entry) => !entry.hidden).length;
        section.hidden = sectionEntries.length > 0 && sectionVisible === 0;
        const sectionCount = section.querySelector('.timeline-day__group-count');
        if (sectionCount) sectionCount.textContent = String(sectionVisible);
      }
      day.hidden = visible === 0;
      const link = railByHref.get(`#${day.id}`);
      if (link) link.hidden = visible === 0;
    }
    const factsCard = document.querySelector<HTMLDetailsElement>('.shared-weapons');
    const factFiles = factsCard ? [...factsCard.querySelectorAll<HTMLDetailsElement>('.shared-weapon-file')] : [];
    let firstFact: HTMLElement | null = null;
    if (factsCard && query) {
      const cardMatches = (factsCard.textContent ?? '').toLocaleLowerCase().includes(query);
      if (cardMatches) {
        const timelineHasHits = Boolean(document.querySelector('.timeline-feed .is-filter-hit'));
        if (!timelineHasHits) factsCard.open = true;
        for (const file of factFiles) {
          const match = (file.textContent ?? '').toLocaleLowerCase().includes(query);
          file.hidden = !match;
          file.classList.toggle('is-filter-hit', match);
          file.open = match;
          if (match && !firstFact) firstFact = file;
        }
        factsNote.textContent = formatCopy('detail.timeline.filterFactMatch', {
          name: firstFact?.querySelector('code')?.textContent ?? formatCopy('detail.sharedWeapons.title'),
        });
        factsNote.hidden = false;
      } else {
        for (const file of factFiles) file.hidden = false;
        factsNote.hidden = true;
      }
    } else if (factsCard) {
      for (const file of factFiles) {
        file.hidden = false;
        file.classList.remove('is-filter-hit');
      }
      factsNote.hidden = true;
    }
    jumpButton.disabled = shown === 0 && !firstFact;
    if (firstHit) {
      const entry = firstHit.closest<HTMLElement>('.timeline-day');
      const commit = firstHit.closest<HTMLElement>('.config-commit');
      const version = commit?.querySelector('.config-commit__version')?.textContent
        ?? firstHit.querySelector('.history-field')?.textContent
        ?? firstHit.querySelector('.config-change__label')?.textContent
        ?? firstHit.textContent?.trim().slice(0, 40)
        ?? '';
      const label = firstHit.querySelector('.config-change__label')?.textContent
        ?? firstHit.querySelector('.config-commit__version')?.parentElement?.textContent?.trim().slice(0, 40)
        ?? '';
      firstMatch.textContent = formatCopy('detail.timeline.filterFirstMatch', {
        date: entry?.dataset.date ?? '—',
        version: version || '—',
        label,
      });
      firstMatch.hidden = false;
    } else {
      firstMatch.hidden = true;
    }
    resultCount.textContent = formatCopy('detail.timeline.filterCount', { shown, total });
    empty.hidden = shown !== 0 || Boolean(firstFact);
  };

  const jumpToFirst = () => {
    const hit = document.querySelector<HTMLElement>('.timeline-feed .is-filter-hit')
      ?? document.querySelector<HTMLElement>('.shared-weapon-file.is-filter-hit');
    if (!hit) return;
    const scroll = () => hit.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.requestAnimationFrame(() => window.requestAnimationFrame(scroll));
  };

  let jumpTimer: number | undefined;
  searchInput.addEventListener('input', () => {
    state.search = searchInput.value;
    apply();
    window.clearTimeout(jumpTimer);
    if (state.search.trim().length >= 2) {
      jumpTimer = window.setTimeout(jumpToFirst, 320);
    }
  });
  searchInput.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      searchInput.value = '';
      state.search = '';
      apply();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      jumpToFirst();
    }
  });
  clearButton.addEventListener('click', () => {
    searchInput.value = '';
    state.search = '';
    apply();
    searchInput.focus();
  });
  jumpButton.addEventListener('click', jumpToFirst);
  resetButton.addEventListener('click', () => {
    searchInput.value = '';
    state.search = '';
    state.focus = 'relevant';
    state.type = 'all';
    state.channel = 'all';
    for (const group of [focusFilter, typeFilter, channelFilter]) {
      const buttons = [...group.querySelectorAll<HTMLButtonElement>('.timeline-filter-button')];
      for (const button of buttons) {
        const active = button.dataset.value === (group === focusFilter ? 'relevant' : 'all');
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
      }
    }
    apply();
    searchInput.focus();
  });

  const toolbar = h('div', {
    class: 'timeline-toolbar',
    children: [
      h('div', {
        class: 'timeline-search',
        children: [
          h('span', { class: 'timeline-search__label', copy: 'detail.timeline.filterSearchLabel' }),
          searchInput,
          clearButton,
        ],
      }),
      h('div', {
        class: 'timeline-filter-row',
        children: [focusFilter, typeFilter, channelFilter],
      }),
      h('div', {
        class: 'timeline-filter-meta',
        children: [
          h('div', {
            class: 'timeline-filter-meta__left',
            children: [resultCount, firstMatch, factsNote],
          }),
          h('div', {
            class: 'timeline-filter-actions',
            children: [jumpButton, resetButton],
          }),
          h('div', { class: 'timeline-filter-notes', children: [focusNote, filterNote] }),
        ],
      }),
    ],
  });

  apply();

  return h('div', {
    class: 'timeline-layout',
    attrs: { id: 'dossier-changes' },
    children: [
      h('aside', {
        class: 'timeline-rail',
        children: [
          h('p', { class: 'timeline-rail__title', copy: 'detail.timeline.rail' }),
          h('nav', {
            class: 'timeline-rail__nav',
            attrs: { 'aria-label': formatCopy('detail.timeline.rail') },
            children: railLinks,
          }),
        ],
      }),
      h('div', { class: 'timeline-feed', children: [toolbar, ...days, empty] }),
    ],
  });
}

function renderHistory(
  history: VehicleHistory | undefined,
  officialChanges: DossierChange[],
  config: VehicleConfigHistory | null,
): HTMLElement | null {
  if (!history) return null;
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
              config
                ? h('p', {
                    copy: 'detail.config.coverage',
                    vars: { commits: config.totals.commits, changes: config.totals.changes },
                  })
                : h('p', { copy: 'detail.config.noData' }),
              config?.shared?.totals.changes
                ? h('p', {
                    copy: 'detail.config.sharedCoverage',
                    vars: {
                      files: config.shared.totals.files,
                      commits: config.shared.totals.commits,
                      changes: config.shared.totals.changes,
                    },
                  })
                : null,
              config?.sharedWeaponsTotals?.changes
                ? h('p', {
                    copy: 'detail.config.sharedWeaponCoverage',
                    vars: {
                      files: config.sharedWeaponsTotals.files,
                      commits: config.sharedWeaponsTotals.commits,
                      changes: config.sharedWeaponsTotals.changes,
                    },
                  })
                : null,
            ],
          })
        : h('p', { copy: 'detail.history.datamineNoData' }),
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

  const sharedWeaponFiles = config?.sharedWeapons ?? [];
  const sharedWeaponFieldCount = sharedWeaponFiles.reduce((sum, file) => sum + file.fields.length, 0);
  const sharedWeaponsCard = sharedWeaponFiles.length
    ? h('details', {
        class: 'shared-weapons',
        children: [
          h('summary', {
            class: 'shared-weapons__summary',
            children: [
              h('span', { copy: 'detail.sharedWeapons.title' }),
              h('span', {
                class: 'shared-weapons__count',
                copy: 'detail.sharedWeapons.coverage',
                vars: { files: sharedWeaponFiles.length, fields: sharedWeaponFieldCount },
              }),
            ],
          }),
          h('p', { class: 'shared-weapons__note', copy: 'detail.sharedWeapons.note' }),
          h('div', {
            class: 'shared-weapons__files',
            children: sharedWeaponFiles.map((file) =>
              h('details', {
                class: 'shared-weapon-file',
                children: [
                  h('summary', {
                    class: 'shared-weapon-file__summary',
                    children: [
                      h('code', { text: file.name }),
                      h('span', { text: `${file.fields.length} 项` }),
                      externalLink(formatCopy('detail.sharedWeapons.source'), file.sourceUrl, 'history-link'),
                    ],
                  }),
                  h('dl', {
                    class: 'shared-weapon-file__fields',
                    children: file.fields.slice(0, 40).flatMap((field) => [
                      h('dt', { children: [h('span', { text: field.label }), h('code', { text: field.path })] }),
                      h('dd', { text: field.displayValue ?? String(field.value) }),
                    ]),
                  }),
                ],
              }),
            ),
          }),
        ],
      })
    : null;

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
                  config: (config?.totals.changes ?? 0) + (config?.shared?.totals.changes ?? 0) + (config?.sharedWeaponsTotals?.changes ?? 0),
                },
              }),
            ],
          }),
        ],
      }),
      h('div', { class: 'history-coverage-grid', children: [apiCard, datamineCard, officialCard] }),
      sharedWeaponsCard,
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
      renderTimeline(history, officialChanges, config),
      config && config.transitions.length
        ? h('div', {
            children: [
              h('p', {
                class: 'history-small-note',
                copy: 'detail.config.transitions',
                vars: { count: config.transitions.length },
              }),
              h('p', { class: 'history-small-note', copy: 'detail.config.crossNote' }),
            ],
          })
        : null,
      config
        ? h('p', { class: 'history-small-note', copy: 'detail.config.suppressed' })
        : null,
      config
        ? h('p', {
            class: 'history-small-note',
            children: [externalLink(formatCopy('detail.config.rawDownload'), `/data/history/${config.vehicleId}.json`, 'history-link')],
          })
        : null,
      h('p', { class: 'history-small-note', copy: 'detail.history.dateNote' }),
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

function renderDossier(
  vehicle: VehicleRelease,
  dossier: VehicleDossier,
  config: VehicleConfigHistory | null,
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

  const historySection = renderHistory(dossier.history, dossier.changes, config);

  return h('div', {
    class: 'dossier',
    children: [breadcrumb, head, paramsSection, historySection],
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
      const [response, configResponse] = await Promise.all([
        fetch(`/data/vehicles/${encodeURIComponent(vehicle.id)}.json`, {
          headers: { Accept: 'application/json' },
        }),
        fetch(`/data/history/${encodeURIComponent(vehicle.id)}.json`, {
          headers: { Accept: 'application/json' },
        }).catch(() => null),
      ]);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const dossier = (await response.json()) as VehicleDossier;
      if (dossier.id !== vehicle.id) throw new Error('Dossier id mismatch');
      let config: VehicleConfigHistory | null = null;
      if (configResponse?.ok) {
        const candidate = (await configResponse.json()) as VehicleConfigHistory;
        if (candidate.vehicleId === vehicle.id) config = candidate;
      }
      const rendered = renderDossier(vehicle, dossier, config);
      container.replaceChildren(rendered);
      setupTimelineRail(rendered);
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
