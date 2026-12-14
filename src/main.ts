import './styles.css';
import rawData from './generated/timeline.json';
import { formatCopy, type CopyVars } from './copy';
import { h, externalLink, setCopyContent, type Child } from './dom';
import { markdownToText } from './markdown';
import { missileHref, mountChannel, type MissileIndex, type MissileListing, type Mount } from './gameplay';
import { DEFAULT_HIDDEN_VEHICLE_COUNT, isDefaultHiddenVehicle } from './vehicle-origin';
import type {
  AcquisitionFilter,
  Category,
  CategoryFilter,
  FilterState,
  MediaEntry,
  Scope,
  SortOrder,
  StatusFilter,
  TimelineData,
  VehicleDateTypeKey,
  VehicleRelease,
  VersionRelease,
} from './types';

const data = rawData as unknown as TimelineData;
const vehicles = data.vehicles;
const versionByNumber = new Map<string, VersionRelease>(data.versions.map((v) => [v.version, v]));

const CATEGORY_ORDER: Category[] = ['ground', 'air', 'helicopter'];
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

const RANK_CHOICES = [9, 8, 7, 6, 5, 4, 3, 1] as const;
const AVAILABLE_YEARS = data.stats.years.map((year) => year.year);
const DEFAULT_STATE: FilterState = {
  type: 'all',
  includeHidden: false,
  scope: 'high',
  rankMin: 7,
  category: 'all',
  acquisition: 'all',
  year: 'all',
  status: 'all',
  q: '',
  sort: 'asc',
};

const ACQUISITION_OPTIONS: ReadonlyArray<readonly [AcquisitionFilter, string]> = [
  ['all', 'filters.acquisition.all'],
  ['research', 'filters.acquisition.research'],
  ['premium', 'filters.acquisition.premium'],
  ['pack', 'filters.acquisition.pack'],
  ['squadron', 'filters.acquisition.squadron'],
  ['event', 'filters.acquisition.event'],
  ['battlepass', 'filters.acquisition.battlepass'],
];
const STATUS_OPTIONS: ReadonlyArray<readonly [StatusFilter, string]> = [
  ['all', 'filters.status.all'],
  ['served', 'filters.status.served'],
  ['active', 'filters.status.active'],
  ['dev', 'filters.status.dev'],
];

/* ------------------------------------------------------------------ */
/* Domain helpers                                                       */
/* ------------------------------------------------------------------ */

const categoryText = (category: Category): string =>
  markdownToText(formatCopy(`category.${category}`));

const acquisitionNode = (vehicle: VehicleRelease): HTMLElement => {
  const node = h('span', {
    children: [h('span', { copy: `filters.acquisition.${vehicle.acquisitionKey}` })],
  });
  if (vehicle.acquisitionQualifier) node.append(`（${vehicle.acquisitionQualifier}）`);
  return node;
};

const normalize = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[\s\-_/.,()（）"'“”·]/g, '');

function withSeparators(parts: Array<string | HTMLElement>): Child[] {
  const out: Child[] = [];
  parts.forEach((part, index) => {
    if (index > 0) out.push(h('span', { class: 'sep', text: '·', attrs: { 'aria-hidden': 'true' } }));
    out.push(part);
  });
  return out;
}

/* ------------------------------------------------------------------ */
/* URL state                                                            */
/* ------------------------------------------------------------------ */

function readState(): FilterState {
  const params = new URLSearchParams(window.location.search);
  const requestedType = params.get('type');
  const type = requestedType === 'vehicle' || requestedType === 'missile' ? requestedType : 'all';
  const includeHidden = params.get('restore') === '1';
  const scope: Scope = params.get('scope') === 'all' ? 'all' : 'high';

  const rankRaw = Number(params.get('rank'));
  const rankMin = (RANK_CHOICES as readonly number[]).includes(rankRaw) ? rankRaw : 7;

  const categoryRaw = params.get('cat');
  const category: CategoryFilter =
    categoryRaw === 'ground' || categoryRaw === 'air' || categoryRaw === 'helicopter'
      ? categoryRaw
      : 'all';

  const acquisitionRaw = params.get('acq');
  const acquisition: AcquisitionFilter =
    acquisitionRaw && ACQUISITION_OPTIONS.some(([value]) => value === acquisitionRaw)
      ? (acquisitionRaw as AcquisitionFilter)
      : 'all';

  const yearRaw = params.get('year');
  const year = yearRaw && AVAILABLE_YEARS.includes(yearRaw) ? yearRaw : 'all';

  const statusRaw = params.get('status');
  const status: StatusFilter =
    statusRaw === 'served' || statusRaw === 'active' || statusRaw === 'dev' ? statusRaw : 'all';

  const q = (params.get('q') ?? '').trim().slice(0, 80);
  const sort: SortOrder = params.get('sort') === 'desc' ? 'desc' : 'asc';

  return { type, includeHidden, scope, rankMin, category, acquisition, year, status, q, sort };
}

function stateToQuery(state: FilterState): string {
  const params = new URLSearchParams();
  if (state.type !== 'all') params.set('type', state.type);
  if (state.includeHidden) params.set('restore', '1');
  if (state.scope !== DEFAULT_STATE.scope) params.set('scope', state.scope);
  if (state.scope === 'high' && state.rankMin !== DEFAULT_STATE.rankMin) {
    params.set('rank', String(state.rankMin));
  }
  if (state.category !== 'all') params.set('cat', state.category);
  if (state.acquisition !== 'all') params.set('acq', state.acquisition);
  if (state.year !== 'all') params.set('year', state.year);
  if (state.status !== 'all') params.set('status', state.status);
  if (state.q) params.set('q', state.q);
  if (state.sort !== 'asc') params.set('sort', state.sort);
  return params.toString();
}

function writeState(state: FilterState, mode: 'push' | 'replace'): void {
  const query = stateToQuery(state);
  const url = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
  if (mode === 'push') window.history.pushState({ filters: state }, '', url);
  else window.history.replaceState({ filters: state }, '', url);
}

function isDefaultState(state: FilterState): boolean {
  return (
    state.type === 'all' &&
    !state.includeHidden &&
    state.scope === DEFAULT_STATE.scope &&
    state.rankMin === DEFAULT_STATE.rankMin &&
    state.category === 'all' &&
    state.acquisition === 'all' &&
    state.year === 'all' &&
    state.status === 'all' &&
    state.q === '' &&
    state.sort === 'asc'
  );
}

function activeFilterCount(state: FilterState): number {
  let count = 0;
  if (state.type !== 'all') count += 1;
  if (state.includeHidden) count += 1;
  if (state.scope !== DEFAULT_STATE.scope) count += 1;
  if (state.scope === 'high' && state.rankMin !== DEFAULT_STATE.rankMin) count += 1;
  if (state.category !== 'all') count += 1;
  if (state.acquisition !== 'all') count += 1;
  if (state.year !== 'all') count += 1;
  if (state.status !== 'all') count += 1;
  if (state.q) count += 1;
  if (state.sort !== 'asc') count += 1;
  return count;
}

/* ------------------------------------------------------------------ */
/* Filtering + grouping                                                 */
/* ------------------------------------------------------------------ */

function matchesStatus(vehicle: VehicleRelease, filter: StatusFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'served') return vehicle.statusKey === 'live' || vehicle.statusKey === 'ended';
  if (filter === 'active') return vehicle.statusKey === 'active';
  return vehicle.statusKey === 'dev';
}

function filterVehicles(state: FilterState): VehicleRelease[] {
  if (state.type === 'missile') return [];
  const query = normalize(state.q);
  const filtered = vehicles.filter((vehicle) => {
    if (!state.includeHidden && isDefaultHiddenVehicle(vehicle.id)) return false;
    if (state.scope === 'high' && vehicle.rank !== null && vehicle.rank < state.rankMin) return false;
    if (state.category !== 'all' && vehicle.category !== state.category) return false;
    if (state.acquisition !== 'all' && vehicle.acquisitionKey !== state.acquisition) return false;
    if (state.year !== 'all' && vehicle.date.slice(0, 4) !== state.year) return false;
    if (!matchesStatus(vehicle, state.status)) return false;
    if (query) {
      const haystack = normalize(`${vehicle.name} ${vehicle.version} ${vehicle.updateName}`);
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
  return state.sort === 'desc' ? [...filtered].reverse() : filtered;
}

interface TimelineEvent {
  key: string;
  date: string;
  version: string;
  dateType: string;
  dateTypeKey: VehicleDateTypeKey | 'missile';
  vehicles: VehicleRelease[];
  missiles: TimelineMissile[];
}

interface TimelineMissile {
  listing: MissileListing;
  mount: Mount;
}

function filterMissiles(missiles: MissileListing[], state: FilterState): TimelineMissile[] {
  if (state.type === 'vehicle' || state.status === 'active') return [];
  const query = normalize(state.q);
  const results: TimelineMissile[] = [];
  for (const listing of missiles) {
    const mount = state.status === 'served' ? listing.firstLive : listing.firstSeen;
    if (!mount || state.status === 'dev' && mount.channel !== 'dev') continue;
    if (!state.includeHidden && isDefaultHiddenVehicle(mount.vehicleId)) continue;
    const carrier = vehicles.find(({ id }) => id === mount.vehicleId);
    if (state.category !== 'all' && carrier?.category !== state.category) continue;
    if (state.year !== 'all' && !mount.date.startsWith(state.year)) continue;
    if (query && !normalize(`${listing.name} ${listing.id} ${mount.vehicleName} ${mount.version}`).includes(query)) continue;
    results.push({ listing, mount });
  }
  return results;
}

function buildEvents(list: VehicleRelease[], missiles: TimelineMissile[], sort: SortOrder): TimelineEvent[] {
  const map = new Map<string, TimelineEvent>();
  for (const vehicle of list) {
    const key = `${vehicle.date}|${vehicle.version}|${vehicle.dateType}`;
    let event = map.get(key);
    if (!event) {
      event = {
        key,
        date: vehicle.date,
        version: vehicle.version,
        dateType: vehicle.dateType,
        dateTypeKey: vehicle.dateTypeKey,
        vehicles: [],
        missiles: [],
      };
      map.set(key, event);
    }
    event.vehicles.push(vehicle);
  }
  for (const missile of missiles) {
    const { date, version, channel } = missile.mount;
    const major = version.split('.').slice(0, 2).join('.');
    const matching = [...map.values()].find((event) => event.date === date && event.version === major &&
      (channel === 'live' ? event.dateTypeKey === 'release' : event.dateTypeKey === 'devserver'));
    const key = matching?.key ?? `${date}|${version}|missile`;
    const event = map.get(key) ?? { key, date, version, dateType: '', dateTypeKey: 'missile', vehicles: [], missiles: [] };
    event.missiles.push(missile);
    map.set(key, event);
  }
  return [...map.values()].sort((a, b) => (sort === 'asc' ? 1 : -1) * a.date.localeCompare(b.date));
}

function groupByYear(events: TimelineEvent[]): Array<[string, TimelineEvent[]]> {
  const map = new Map<string, TimelineEvent[]>();
  for (const event of events) {
    const year = event.date.slice(0, 4);
    const list = map.get(year);
    if (list) list.push(event);
    else map.set(year, [event]);
  }
  return [...map.entries()];
}

/* ------------------------------------------------------------------ */
/* Shell + filter UI                                                    */
/* ------------------------------------------------------------------ */

interface SelectField {
  field: HTMLElement;
  select: HTMLSelectElement;
}

interface SelectOption {
  value: string;
  labelKey?: string;
  vars?: CopyVars;
  text?: string;
}

function selectField(
  id: string,
  labelKey: string,
  options: readonly SelectOption[],
  extraClass = '',
): SelectField {
  const select = h('select', {
    class: 'control__select',
    attrs: { id, name: id.replace(/^f-/, '') },
    children: options.map((option) => {
      const node = h('option', { attrs: { value: option.value } });
      if (option.labelKey) {
        node.dataset.copyId = option.labelKey;
        node.textContent = markdownToText(formatCopy(option.labelKey, option.vars));
      } else {
        node.textContent = option.text ?? option.value;
      }
      return node;
    }),
  });
  const field = h('div', {
    class: `field${extraClass ? ` ${extraClass}` : ''}`,
    children: [
      h('label', { copy: labelKey, attrs: { for: id } }),
      h('div', { class: 'control control--select', children: [select] }),
    ],
  });
  return { field, select };
}

function sectionHead(id: string, titleKey: string, noteKey: string, vars?: CopyVars): HTMLElement {
  return h('div', {
    class: 'section__head',
    children: [
      h('h2', { class: 'section__title', copy: titleKey, attrs: { id } }),
      h('p', { class: 'section__note', copy: noteKey, vars }),
    ],
  });
}

interface ShellRefs {
  typeSelect: HTMLSelectElement;
  scopeSelect: HTMLSelectElement;
  rankSelect: HTMLSelectElement;
  categorySelect: HTMLSelectElement;
  acquisitionSelect: HTMLSelectElement;
  yearSelect: HTMLSelectElement;
  statusSelect: HTMLSelectElement;
  sortSelect: HTMLSelectElement;
  searchInput: HTMLInputElement;
  includeHiddenInput: HTMLInputElement;
  clearButton: HTMLButtonElement;
  filtersForm: HTMLFormElement;
  filtersBody: HTMLElement;
  filtersToggle: HTMLButtonElement;
  filtersToggleLabel: HTMLElement;
  rankField: HTMLElement;
  rankNote: HTMLElement;
  resultLine: HTMLElement;
  yearJump: HTMLElement;
  timelineRoot: HTMLElement;
  tableRegion: HTMLElement;
  navLinks: Map<string, HTMLAnchorElement>;
}

function buildShell(app: HTMLElement): ShellRefs {
  const firstYear = AVAILABLE_YEARS[0] ?? '';
  const lastYear = AVAILABLE_YEARS[AVAILABLE_YEARS.length - 1] ?? '';
  const totalRecords = data.stats.totalVehicles;

  const topline = h('div', {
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

  const navLinks = new Map<string, HTMLAnchorElement>();
  const nav = h('nav', { class: 'nav', attrs: { 'aria-label': '主导航' } });
  const navDefs: ReadonlyArray<readonly [string, string]> = [
    ['timeline', 'nav.timeline'],
    ['all-vehicles', 'nav.all'],
    ['sources', 'nav.sources'],
  ];
  for (const [id, labelKey] of navDefs) {
    const link = h('a', {
      class: 'nav__link',
      copy: labelKey,
      attrs: { href: `#${id}` },
    });
    navLinks.set(id, link);
    nav.append(link);
  }

  const header = h('header', {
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

  const heroMedia: MediaEntry | null = data.heroMedia;
  const hero = h('section', {
    class: `hero${heroMedia ? ' hero--media' : ''}`,
    attrs: { 'aria-labelledby': 'page-title' },
    children: [
      heroMedia
        ? h('div', {
            class: 'hero__media',
            children: [
              h('img', {
                class: 'hero__image',
                attrs: {
                  src: heroMedia.src,
                  alt: heroMedia.alt,
                  width: heroMedia.width,
                  height: heroMedia.height,
                  fetchpriority: 'high',
                  decoding: 'async',
                },
              }),
            ],
          })
        : null,
      heroMedia ? h('div', { class: 'hero__overlay', attrs: { 'aria-hidden': 'true' } }) : null,
      h('div', {
        class: 'container hero__inner',
        children: [
          h('div', { class: 'hero__rule', attrs: { 'aria-hidden': 'true' } }),
          h('p', { class: 'hero__eyebrow', copy: 'hero.eyebrow' }),
          h('h1', {
            class: 'hero__title',
            attrs: { id: 'page-title' },
            children: [
              h('span', { class: 'hero__title-part', copy: 'hero.title1' }),
              h('span', { class: 'hero__title-part', copy: 'hero.title2' }),
            ],
          }),
          h('div', {
            class: 'hero__meta',
            children: [
              h('span', {
                class: 'hero__range',
                copy: 'hero.range',
                vars: { first: firstYear, last: lastYear },
              }),
              h('span', { class: 'hero__sep', text: '/', attrs: { 'aria-hidden': 'true' } }),
              h('span', { copy: 'hero.cutoff', vars: { date: data.dataCutoff } }),
            ],
          }),
        ],
      }),
    ],
  });

  const type = selectField('f-type', 'gameplay.filterRelease', ['all', 'vehicle', 'missile'].map((value) => ({ value, labelKey: `gameplay.release.${value}` })), 'field--type');
  const scope = selectField(
    'f-scope',
    'filters.scope.label',
    [
      { value: 'high', labelKey: 'filters.scope.high' },
      { value: 'all', labelKey: 'filters.scope.all' },
    ],
    'field--scope',
  );
  const rank = selectField(
    'f-rank',
    'filters.rank.label',
    RANK_CHOICES.map((rankValue) => ({
      value: String(rankValue),
      labelKey: 'filters.rank.option',
      vars: { rank: ROMAN[rankValue] ?? String(rankValue) },
    })),
    'field--rank',
  );
  const category = selectField(
    'f-category',
    'filters.category.label',
    [
      { value: 'all', labelKey: 'filters.category.all' },
      { value: 'ground', labelKey: 'filters.category.ground' },
      { value: 'air', labelKey: 'filters.category.air' },
      { value: 'helicopter', labelKey: 'filters.category.helicopter' },
    ],
    'field--category',
  );
  const acquisition = selectField(
    'f-acquisition',
    'filters.acquisition.label',
    ACQUISITION_OPTIONS.map(([value, labelKey]) => ({ value, labelKey })),
    'field--acq',
  );
  const year = selectField(
    'f-year',
    'filters.year.label',
    [
      { value: 'all', labelKey: 'filters.year.all' },
      ...AVAILABLE_YEARS.map((yearValue) => ({ value: yearValue, text: yearValue })),
    ],
    'field--year',
  );
  const status = selectField(
    'f-status',
    'filters.status.label',
    STATUS_OPTIONS.map(([value, labelKey]) => ({ value, labelKey })),
    'field--status',
  );
  const sort = selectField(
    'f-sort',
    'filters.sort.label',
    [
      { value: 'asc', labelKey: 'filters.sort.asc' },
      { value: 'desc', labelKey: 'filters.sort.desc' },
    ],
    'field--sort',
  );

  const searchInput = h('input', {
    class: 'control__input',
    attrs: {
      id: 'f-q',
      name: 'q',
      type: 'search',
      placeholder: markdownToText(formatCopy('filters.search.placeholder')),
      autocomplete: 'off',
      spellcheck: 'false',
      maxlength: '80',
    },
  });
  searchInput.dataset.copyId = 'filters.search.placeholder';
  const searchField = h('div', {
    class: 'field field--search',
    children: [
      h('label', { copy: 'filters.search.label', attrs: { for: 'f-q' } }),
      h('div', { class: 'control', children: [searchInput] }),
    ],
  });

  const includeHiddenInput = h('input', {
    class: 'control__checkbox',
    attrs: { id: 'f-include-hidden', name: 'restore', type: 'checkbox' },
  });
  const includeHiddenField = h('div', {
    class: 'field field--restore',
    children: [
      h('label', {
        class: 'checkbox-control',
        attrs: { for: 'f-include-hidden' },
        children: [includeHiddenInput, h('span', { copy: 'filters.includeHidden' })],
      }),
      h('p', {
        class: 'filters__note',
        copy: 'filters.includeHiddenNote',
        vars: { count: DEFAULT_HIDDEN_VEHICLE_COUNT },
      }),
    ],
  });

  const clearButton = h('button', {
    class: 'btn btn--ghost',
    copy: 'filters.clear',
    attrs: { type: 'button', id: 'f-clear' },
  });
  const actions = h('div', { class: 'filters__actions', children: [clearButton] });

  const rankNote = h('p', { class: 'filters__note', attrs: { id: 'filters-rank-note' } });
  const acquisitionNote = h('p', {
    class: 'filters__note',
    copy: 'filters.acquisitionNote',
  });

  const grid = h('div', {
    class: 'filters__grid',
    children: [
      type.field,
      scope.field,
      rank.field,
      category.field,
      acquisition.field,
      year.field,
      status.field,
      sort.field,
      searchField,
      includeHiddenField,
      actions,
    ],
  });
  const filtersBody = h('div', {
    class: 'filters__body',
    attrs: { id: 'filters-body' },
    children: [grid],
  });
  const filtersNotes = h('div', {
    class: 'filters__notes',
    children: [rankNote, acquisitionNote],
  });

  const filtersToggleLabel = h('span', { copy: 'filters.toggle' });
  const filtersToggle = h('button', {
    class: 'filters__toggle',
    attrs: {
      type: 'button',
      id: 'filters-toggle',
      'aria-expanded': 'false',
      'aria-controls': 'filters-body',
    },
    children: [filtersToggleLabel],
  });

  const filtersForm = h('form', {
    class: 'filters',
    attrs: { id: 'filters', 'aria-label': '筛选条件' },
    children: [
      h('div', {
        class: 'filters__head',
        children: [h('h3', { class: 'filters__title', copy: 'filters.title' }), filtersToggle],
      }),
      filtersBody,
      filtersNotes,
    ],
  });

  const resultLine = h('p', {
    class: 'result-line',
    attrs: { id: 'result-line', role: 'status', 'aria-live': 'polite' },
  });
  const yearJump = h('nav', { class: 'year-jump', attrs: { 'aria-label': '年份跳转', id: 'year-jump' } });
  const timelineRoot = h('div', { class: 'timeline', attrs: { id: 'timeline-root' } });

  const timelineSection = h('section', {
    class: 'section',
    attrs: { id: 'timeline', 'aria-labelledby': 'timeline-title' },
    children: [
      sectionHead('timeline-title', 'section.timeline.title', 'section.timeline.note'),
      filtersForm,
      resultLine,
      yearJump,
      timelineRoot,
    ],
  });

  const tableRegion = h('div', {
    class: 'table-scroll',
    attrs: { role: 'region', 'aria-label': '全部载具表格（可横向滚动）', tabindex: '0' },
  });
  const allSection = h('section', {
    class: 'section',
    attrs: { id: 'all-vehicles', 'aria-labelledby': 'all-vehicles-title' },
    children: [
      sectionHead('all-vehicles-title', 'section.all.title', 'section.all.note', {
        total: totalRecords,
      }),
      tableRegion,
    ],
  });

  const sourcesSection = buildSourcesSection();

  const footerLinkLabels = ['官方版本档案总览', '官方活动档案', '中文更新日志'];
  const footerLinks = footerLinkLabels.flatMap((label) => {
    const link = data.officialLinks.find((item) => item.label === label);
    return link ? [link] : [];
  });

  const footer = h('footer', {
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

  const main = h('main', {
    attrs: { id: 'main', tabindex: '-1' },
    children: [hero, h('div', { class: 'container', children: [timelineSection, allSection, sourcesSection] })],
  });

  app.replaceChildren(topline, header, main, footer);

  return {
    typeSelect: type.select,
    scopeSelect: scope.select,
    rankSelect: rank.select,
    categorySelect: category.select,
    acquisitionSelect: acquisition.select,
    yearSelect: year.select,
    statusSelect: status.select,
    sortSelect: sort.select,
    searchInput,
    includeHiddenInput,
    clearButton,
    filtersForm,
    filtersBody,
    filtersToggle,
    filtersToggleLabel,
    rankField: rank.field,
    rankNote,
    resultLine,
    yearJump,
    timelineRoot,
    tableRegion,
    navLinks,
  };
}

/* ------------------------------------------------------------------ */
/* Static sections                                                      */
/* ------------------------------------------------------------------ */

function buildSourcesSection(): HTMLElement {
  const linkList = h('ul', {
    class: 'linklist',
    children: data.officialLinks.map((link) =>
      h('li', { children: [externalLink(link.label, link.url, 'linklist__link')] }),
    ),
  });

  const notesList = h('ul', {
    class: 'notes',
    children: data.notes.map((note) => h('li', { text: note })),
  });

  const statsRows = data.stats.years.map((year) =>
    h('tr', {
      children: [
        h('th', { text: year.label ?? year.year, attrs: { scope: 'row' } }),
        h('td', { class: 'num', text: String(year.ground) }),
        h('td', { class: 'num', text: String(year.air) }),
        h('td', { class: 'num', text: String(year.helicopter) }),
        h('td', { class: 'num', text: String(year.total) }),
      ],
    }),
  );
  const totals = data.stats.years.reduce(
    (acc, year) => ({
      ground: acc.ground + year.ground,
      air: acc.air + year.air,
      helicopter: acc.helicopter + year.helicopter,
      total: acc.total + year.total,
    }),
    { ground: 0, air: 0, helicopter: 0, total: 0 },
  );

  const statsTable = h('table', {
    class: 'stat-table',
    children: [
      h('caption', { copy: 'sources.stats.caption' }),
      h('thead', {
        children: [
          h('tr', {
            children: ['year', 'ground', 'air', 'helicopter', 'total'].map((label) =>
              h('th', { copy: `sources.stats.${label}`, attrs: { scope: 'col' } }),
            ),
          }),
        ],
      }),
      h('tbody', { children: statsRows }),
      h('tfoot', {
        children: [
          h('tr', {
            children: [
              h('th', { copy: 'sources.stats.totalLabel', attrs: { scope: 'row' } }),
              h('td', { class: 'num', text: String(totals.ground) }),
              h('td', { class: 'num', text: String(totals.air) }),
              h('td', { class: 'num', text: String(totals.helicopter) }),
              h('td', { class: 'num', text: String(totals.total) }),
            ],
          }),
        ],
      }),
    ],
  });

  const downloads = h('ul', {
    class: 'downloads',
    children: [
      h('li', {
        children: [
          h('a', {
            copy: 'sources.download.json',
            attrs: { href: data.source.jsonDownload },
          }),
        ],
      }),
      h('li', {
        children: [
          h('a', {
            copy: 'sources.download.markdown',
            attrs: { href: data.source.sourceDownload },
          }),
        ],
      }),
    ],
  });

  const block = (titleKey: string, children: Child[]): HTMLElement =>
    h('div', {
      class: 'source-block',
      children: [h('h3', { class: 'subhead', copy: titleKey }), ...children],
    });

  const basis = h('p', {
    class: 'source-basis',
    copy: 'sources.basis',
    vars: {
      vehicles: data.stats.totalVehicles,
      versions: data.stats.totalVersions,
      release: data.stats.releaseVersions,
      dev: data.stats.devVersions,
      first: data.stats.firstDate,
      last: data.stats.lastDate,
      devRecords: data.stats.devVehicles,
      active: data.stats.activeVehicles,
    },
  });

  const disclaimer = h('p', {
    class: 'disclaimer',
    copy: 'sources.disclaimer',
  });

  return h('section', {
    class: 'section',
    attrs: { id: 'sources', 'aria-labelledby': 'sources-title' },
    children: [
      sectionHead('sources-title', 'section.sources.title', 'section.sources.note'),
      block('sources.links.title', [linkList]),
      block('sources.notes.title', [notesList, basis]),
      block('sources.stats.title', [statsTable]),
      block('sources.files.title', [downloads]),
      disclaimer,
    ],
  });
}

/* ------------------------------------------------------------------ */
/* Timeline rendering                                                   */
/* ------------------------------------------------------------------ */

function buildTable(): HTMLTableElement {
  const columns = ['date', 'version', 'name', 'category', 'type', 'rank', 'acquisition', 'dateType', 'status', 'sources'];
  const rows = vehicles.map((vehicle) =>
    h('tr', {
      children: [
        h('td', { class: 'num', children: [h('time', { text: vehicle.date, attrs: { datetime: vehicle.date } })] }),
        h('td', { class: 'num', text: vehicle.version }),
        h('td', {
          class: 'vtable__name',
          children: [
            h('a', {
              class: 'vtable__name-link',
              text: vehicle.name,
              attrs: { href: `/vehicle/${encodeURIComponent(vehicle.id)}/` },
            }),
          ],
        }),
        h('td', { copy: `category.${vehicle.category}` }),
        h('td', { text: vehicle.role }),
        h('td', { class: 'num', text: vehicle.rank === null ? '—' : (ROMAN[vehicle.rank] ?? String(vehicle.rank)) }),
        h('td', { children: [acquisitionNode(vehicle)] }),
        h('td', { copy: `dateType.${vehicle.dateTypeKey}` }),
        h('td', {
          class: 'cell-status',
          children: [
            h('span', { class: `status status--${vehicle.statusKey}`, copy: `status.${vehicle.statusKey}` }),
            vehicle.eventEnd
              ? h('span', {
                  class: 'cell-until',
                  copy: 'table.until',
                  vars: { date: vehicle.eventEnd },
                })
              : null,
          ],
        }),
        h('td', {
          class: 'cell-sources',
          children: vehicle.sources.map((source) => h('div', { children: [externalLink(source.label, source.url)] })),
        }),
      ],
    }),
  );

  return h('table', {
    class: 'vtable',
    children: [
      h('caption', {
        copy: 'table.caption',
        vars: { total: data.stats.totalVehicles },
      }),
      h('thead', {
        children: [
          h('tr', {
            children: columns.map((label) => h('th', { copy: `table.${label}`, attrs: { scope: 'col' } })),
          }),
        ],
      }),
      h('tbody', { children: rows }),
    ],
  });
}

function createVehicleRow(vehicle: VehicleRelease): HTMLElement {
  const media: MediaEntry | undefined = data.media[vehicle.id];
  const vehicleHref = `/vehicle/${encodeURIComponent(vehicle.id)}/`;
  const headline = h('div', {
    class: 'vrow__headline',
    children: [
      h('a', {
        class: 'vrow__name-link',
        text: vehicle.name,
        attrs: { href: vehicleHref },
      }),
      vehicle.rank === null ? h('span', { class: 'tag tag--warn', copy: 'vehicle.rankUnknownTag' }) : null,
    ],
  });
  const meta = h('div', {
    class: 'vrow__meta',
    children: withSeparators([
      h('span', { copy: `category.${vehicle.category}` }),
      vehicle.role,
      vehicle.rank === null
        ? h('span', { copy: 'vehicle.rankUnknown' })
        : h('span', {
            copy: 'vehicle.rank',
            vars: { rank: ROMAN[vehicle.rank] ?? String(vehicle.rank) },
          }),
      vehicle.acquisitionQualifier
        ? acquisitionNode(vehicle)
        : h('span', { copy: `filters.acquisition.${vehicle.acquisitionKey}` }),
      h('time', { text: vehicle.date, attrs: { datetime: vehicle.date } }),
      h('span', { copy: `dateType.${vehicle.dateTypeKey}` }),
    ]),
  });
  const side = h('div', {
    class: 'vrow__side',
    children: [
      h('span', { class: `status status--${vehicle.statusKey}`, copy: `status.${vehicle.statusKey}` }),
      vehicle.eventEnd
        ? h('span', {
            class: 'vrow__until',
            copy: 'vehicle.eventEnd',
            vars: { date: vehicle.eventEnd },
          })
        : null,
      h('div', {
        class: 'vrow__sources',
        children: [
          h('span', { class: 'vrow__sources-label', copy: 'vehicle.sourcesLabel' }),
          ...vehicle.sources.map((source) => externalLink(source.label, source.url)),
        ],
      }),
    ],
  });

  const thumb = media
    ? h('img', {
        class: 'vrow__thumb',
        attrs: {
          src: media.src,
          alt: media.alt,
          width: media.width,
          height: media.height,
          loading: 'lazy',
          decoding: 'async',
        },
      })
    : h('div', { class: 'vrow__thumb vrow__thumb--empty', attrs: { 'aria-hidden': 'true' } });

  const thumbLink = h('a', {
    class: 'vrow__thumb-link',
    attrs: {
      href: vehicleHref,
      'aria-label': `查看 ${vehicle.name} 的载具档案`,
    },
    children: [thumb, h('span', { class: 'visually-hidden', text: `查看 ${vehicle.name} 的载具档案` })],
  });

  return h('li', {
    class: 'vrow',
    attrs: { 'data-href': vehicleHref },
    children: [thumbLink, h('div', { class: 'vrow__main', children: [headline, meta] }), side],
  });
}

function renderEvent(event: TimelineEvent): HTMLElement {
  const version = versionByNumber.get(event.version);
  const isDev = event.dateTypeKey === 'devserver' || event.dateTypeKey === 'missile' && event.missiles.every(({ mount }) => mount.channel === 'dev');
  const hasActive = event.vehicles.some((vehicle) => vehicle.statusKey === 'active');
  const className = `node${isDev ? ' node--dev' : hasActive ? ' node--active' : ''}`;

  const versionLinks: Child[] = [];
  if (version) {
    version.sources.forEach((source, index) => {
      versionLinks.push(
        externalLink(
          version.sources.length > 1
            ? markdownToText(formatCopy('timeline.node.versionLinkIndexed', { index: index + 1 }))
            : markdownToText(formatCopy('timeline.node.versionLink')),
          source.url,
          'node__link',
        ),
      );
    });
  }

  const head = h('header', {
    class: 'node__head',
    children: [
      h('p', { class: 'node__kicker', copy: event.dateTypeKey === 'missile' ? 'gameplay.release.missile' : `dateType.${event.dateTypeKey}` }),
      h('h4', {
        class: 'node__title',
        children: [
          h('span', { class: 'node__title-name', text: version?.name ?? event.version }),
          h('span', { class: 'node__title-ver', text: event.version }),
        ],
      }),
      h('div', { class: 'node__links', children: versionLinks }),
      event.vehicles.length > 0 && h('span', {
        class: 'node__count',
        copy: 'timeline.node.count',
        vars: { count: event.vehicles.length },
      }),
    ],
  });

  const warning = event.dateTypeKey === 'devserver'
    ? h('p', {
        class: 'node__warning',
        children: [
          h('span', { class: 'node__warning-mark', attrs: { 'aria-hidden': 'true' } }),
          h('span', { copy: 'timeline.node.devWarning' }),
        ],
      })
    : null;

  const groups = CATEGORY_ORDER.map((category) => {
    const items = event.vehicles.filter((vehicle) => vehicle.category === category);
    if (!items.length) return null;
    return h('section', {
      class: 'group',
      attrs: { 'aria-label': `${categoryText(category)} ${items.length} 条` },
      children: [
        h('h5', {
          class: 'group__title',
          children: [
            h('span', { copy: `category.${category}` }),
            h('span', { class: 'group__count', text: String(items.length) }),
          ],
        }),
        h('ul', { class: 'vlist', children: items.map(createVehicleRow) }),
      ],
    });
  }).filter((group): group is HTMLElement => group !== null);

  if (event.missiles.length) groups.push(h('section', {
    class: 'group missile-group',
    children: [
      h('h5', { class: 'group__title', copy: 'gameplay.missiles', vars: { count: event.missiles.length } }),
      h('ul', { class: 'vlist', children: event.missiles.map(({ listing, mount }) => h('li', {
        class: 'missile-row', children: [
          h('a', { class: 'vrow__name-link', text: listing.name, attrs: { href: missileHref(listing.id) } }),
          h('span', { class: 'vrow__meta', children: withSeparators([mount.vehicleName, mount.version, mountChannel(mount), ...(listing.variant ? [listing.variant] : [])]) }),
        ],
      })) }),
    ],
  }));

  return h('article', {
    class: className,
    children: [
      h('div', {
        class: 'node__gutter',
        children: [
          h('time', { class: 'node__date', text: event.date, attrs: { datetime: event.date } }),
          h('span', { class: 'node__version', text: event.version }),
        ],
      }),
      h('div', { class: 'node__body', children: [head, warning, ...groups] }),
    ],
  });
}

function renderYearGroup(year: string, events: TimelineEvent[]): HTMLElement {
  const records = events.reduce((sum, event) => sum + event.vehicles.length, 0);
  const missileCount = events.reduce((sum, event) => sum + event.missiles.length, 0);
  const versionCount = new Set(events.map((event) => event.version)).size;
  const headingId = `year-${year}-heading`;

  return h('section', {
    class: 'year-group',
    attrs: { 'aria-labelledby': headingId },
    children: [
      h('header', {
        class: 'year-head',
        attrs: { id: `year-${year}` },
        children: [
          h('div', {
            class: 'year-head__index',
            children: [h('h3', { class: 'year-head__num', text: year, attrs: { id: headingId } })],
          }),
          h('div', {
            class: 'year-head__main',
            children: [
              h('span', { copy: 'timeline.year.records', vars: { records } }),
              missileCount > 0 && h('span', { copy: 'gameplay.missiles', vars: { count: missileCount } }),
              h('span', { copy: 'timeline.year.nodes', vars: { nodes: events.length } }),
              h('span', { copy: 'timeline.year.versions', vars: { versions: versionCount } }),
            ],
          }),
        ],
      }),
      ...events.map(renderEvent),
    ],
  });
}

/* ------------------------------------------------------------------ */
/* Boot                                                                 */
/* ------------------------------------------------------------------ */

function boot(): void {
  const app = document.getElementById('app');
  if (!app) return;

  const refs = buildShell(app);
  refs.tableRegion.append(buildTable());

  let state = readState();
  let searchTimer = 0;
  let missileIndex: MissileListing[] = [];

  const collectState = (): FilterState => ({
    type: refs.typeSelect.value as FilterState['type'],
    includeHidden: refs.includeHiddenInput.checked,
    scope: refs.scopeSelect.value === 'all' ? 'all' : 'high',
    rankMin: Number(refs.rankSelect.value) || DEFAULT_STATE.rankMin,
    category: refs.categorySelect.value as CategoryFilter,
    acquisition: refs.acquisitionSelect.value as AcquisitionFilter,
    year: refs.yearSelect.value,
    status: refs.statusSelect.value as StatusFilter,
    q: refs.searchInput.value.trim().slice(0, 80),
    sort: refs.sortSelect.value === 'desc' ? 'desc' : 'asc',
  });

  const syncUi = (): void => {
    refs.typeSelect.value = state.type;
    refs.includeHiddenInput.checked = state.includeHidden;
    refs.filtersForm.classList.toggle('filters--missile', state.type === 'missile');
    refs.scopeSelect.value = state.scope;
    refs.rankSelect.value = String(state.rankMin);
    refs.rankField.hidden = state.scope !== 'high';
    refs.categorySelect.value = state.category;
    refs.acquisitionSelect.value = state.acquisition;
    refs.yearSelect.value = state.year;
    refs.statusSelect.value = state.status;
    refs.sortSelect.value = state.sort;
    if (document.activeElement !== refs.searchInput) refs.searchInput.value = state.q;

    refs.clearButton.disabled = isDefaultState(state);

    const unknownRanks = vehicles.filter((vehicle) => vehicle.rank === null).length;
    refs.rankNote.hidden = state.scope !== 'high' || state.type === 'missile';
    setCopyContent(refs.rankNote, 'filters.rankNote', {
      rank: ROMAN[state.rankMin] ?? state.rankMin,
      unknown: unknownRanks,
    });

    const activeCount = activeFilterCount(state);
    setCopyContent(
      refs.filtersToggleLabel,
      activeCount ? 'filters.toggleWithCount' : 'filters.toggle',
      activeCount ? { count: activeCount } : undefined,
    );
  };

  const updateYearJump = (events: TimelineEvent[]): void => {
    const years = [...new Set(events.map((event) => event.date.slice(0, 4)))];
    refs.yearJump.hidden = years.length === 0;
    refs.yearJump.replaceChildren(
      ...years.map((year) =>
        h('a', {
          class: 'year-jump__link',
          text: year,
          attrs: { href: `#year-${year}`, 'aria-label': `跳转到 ${year} 年` },
        }),
      ),
    );
  };

  const renderTimeline = (events: TimelineEvent[]): void => {
    if (!events.length) {
      const resetButton = h('button', {
        class: 'btn',
        copy: 'empty.clear',
        attrs: { type: 'button' },
      });
      resetButton.addEventListener('click', () => resetFilters());
      refs.timelineRoot.replaceChildren(
        h('div', {
          class: 'empty',
          children: [
            h('p', { copy: 'empty.title' }),
            h('p', { class: 'empty__hint', copy: 'empty.hint' }),
            resetButton,
          ],
        }),
      );
      return;
    }
    refs.timelineRoot.replaceChildren(
      ...groupByYear(events).map(([year, list]) => renderYearGroup(year, list)),
    );
  };

  const refresh = (): void => {
    const visible = filterVehicles(state);
    const missiles = filterMissiles(missileIndex, state);
    const events = buildEvents(visible, missiles, state.sort);
    renderTimeline(events);
    updateYearJump(events);
    setCopyContent(refs.resultLine, state.type === 'missile' ? 'gameplay.resultsMissiles' : 'gameplay.results', {
      visible: visible.length,
      total: data.stats.totalVehicles,
      missiles: missiles.length,
      nodes: events.length,
    });
    syncUi();
  };

  const commit = (mode: 'push' | 'replace'): void => {
    state = collectState();
    writeState(state, mode);
    refresh();
  };

  const resetFilters = (): void => {
    state = { ...DEFAULT_STATE };
    refs.searchInput.value = '';
    writeState(state, 'push');
    refresh();
  };

  for (const select of [
    refs.typeSelect,
    refs.scopeSelect,
    refs.rankSelect,
    refs.categorySelect,
    refs.acquisitionSelect,
    refs.yearSelect,
    refs.statusSelect,
    refs.sortSelect,
  ]) {
    select.addEventListener('change', () => commit('push'));
  }
  refs.includeHiddenInput.addEventListener('change', () => commit('push'));

  refs.filtersForm.addEventListener('submit', (event) => {
    event.preventDefault();
    commit('push');
  });

  refs.searchInput.addEventListener('input', () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      const next = collectState();
      if (next.q === state.q) return;
      state = next;
      writeState(state, 'replace');
      refresh();
    }, 160);
  });

  refs.searchInput.addEventListener('change', () => {
    window.clearTimeout(searchTimer);
    const next = collectState();
    if (next.q === state.q) return;
    state = next;
    writeState(state, 'push');
    refresh();
  });

  refs.searchInput.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    window.clearTimeout(searchTimer);
    commit('push');
  });

  refs.clearButton.addEventListener('click', () => resetFilters());

  refs.filtersToggle.addEventListener('click', () => {
    const collapsed = !refs.filtersBody.classList.contains('is-collapsed');
    refs.filtersBody.classList.toggle('is-collapsed', collapsed);
    refs.filtersToggle.setAttribute('aria-expanded', String(!collapsed));
  });

  const mobileQuery = window.matchMedia('(max-width: 768px)');
  const syncCollapse = (): void => {
    refs.filtersBody.classList.toggle('is-collapsed', mobileQuery.matches);
    refs.filtersToggle.setAttribute('aria-expanded', String(!mobileQuery.matches));
  };
  syncCollapse();
  mobileQuery.addEventListener('change', syncCollapse);

  const setActiveNav = (id: string): void => {
    for (const [key, link] of refs.navLinks) {
      if (key === id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  };

  const updateActiveNav = (): void => {
    const sectionIds = ['timeline', 'all-vehicles', 'sources'];
    let active = 'timeline';
    for (const id of sectionIds) {
      const section = document.getElementById(id);
      if (!section) continue;
      if (section.getBoundingClientRect().top <= 130) active = id;
    }
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8) {
      active = 'sources';
    }
    setActiveNav(active);
  };

  let ticking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        updateActiveNav();
      });
    },
    { passive: true },
  );
  window.addEventListener('resize', updateActiveNav);
  window.addEventListener('hashchange', updateActiveNav);
  window.addEventListener('popstate', () => {
    state = readState();
    refs.searchInput.value = state.q;
    refresh();
  });

  refresh();
  if (import.meta.env.DEV) {
    void import('./editor').then(({ mountCopyEditor }) => mountCopyEditor());
  }
  void fetch('/data/gameplay/missiles/index.json').then(async (response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const index = await response.json() as MissileIndex;
    missileIndex = index.missiles;
    refresh();
  }).catch(() => {
    const status = h('p', { class: 'filters__note', copy: 'gameplay.missileIndexUnavailable', attrs: { role: 'status' } });
    refs.resultLine.after(status);
  });
  if (window.location.hash.length > 1) {
    const initialTarget = document.getElementById(window.location.hash.slice(1));
    if (initialTarget) {
      window.requestAnimationFrame(() => {
        initialTarget.scrollIntoView({ block: 'start', behavior: 'auto' });
      });
    }
  }
  window.requestAnimationFrame(updateActiveNav);

  document.addEventListener('click', (event) => {
    const target = event.target as Element | null;
    if (target?.closest('a, button')) return;
    const row = target?.closest<HTMLElement>('.vrow[data-href]');
    if (row?.dataset.href) window.location.assign(row.dataset.href);
  });
}

const detailRoute = window.location.pathname.match(/^\/(vehicle|missile)\/([a-z0-9._-]+)\/?$/i);
if (detailRoute) {
  void import('./detail').then(({ bootVehiclePage, bootMissilePage }) => {
    const open = detailRoute[1] === 'vehicle' ? bootVehiclePage : bootMissilePage;
    void open(detailRoute[2]);
  });
} else {
  boot();
}
