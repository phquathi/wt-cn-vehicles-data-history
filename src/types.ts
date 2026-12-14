export type Category = 'ground' | 'air' | 'helicopter';

export type AcquisitionKey =
  | 'research'
  | 'premium'
  | 'pack'
  | 'squadron'
  | 'event'
  | 'battlepass';

export type StatusKey = 'live' | 'ended' | 'active' | 'dev';

export type VehicleDateTypeKey =
  | 'release'
  | 'independent'
  | 'shop'
  | 'event-start'
  | 'season-start'
  | 'devserver';

export type VersionDateTypeKey = 'release' | 'devserver';

export interface SourceLink {
  label: string;
  url: string;
}

export interface VersionRelease {
  version: string;
  name: string;
  date: string;
  dateType: string;
  dateTypeKey: VersionDateTypeKey;
  sources: SourceLink[];
  index: number;
  isDevServer: boolean;
}

export interface VehicleRelease {
  id: string;
  date: string;
  version: string;
  updateName: string;
  name: string;
  category: Category;
  role: string;
  rank: number | null;
  acquisition: string;
  acquisitionKey: AcquisitionKey;
  acquisitionQualifier: string | null;
  dateType: string;
  dateTypeKey: VehicleDateTypeKey;
  status: string;
  statusKey: StatusKey;
  eventEnd: string | null;
  sources: SourceLink[];
  sourceIndex: number;
  versionIndex: number;
}

export interface YearStat {
  year: string;
  /** Source label, e.g. "2026（含开发服）"; keeps qualifiers from the source table. */
  label?: string;
  ground: number;
  air: number;
  helicopter: number;
  total: number;
}

export interface Stats {
  totalVehicles: number;
  totalVersions: number;
  releaseVersions: number;
  devVersions: number;
  liveVehicles: number;
  endedVehicles: number;
  activeVehicles: number;
  devVehicles: number;
  categories: { ground: number; air: number; helicopter: number };
  years: YearStat[];
  firstDate: string;
  lastDate: string;
}

export interface MediaEntry {
  src: string;
  width: number;
  height: number;
  alt: string;
  license: string;
  sourcePage: string;
}

export interface DossierRow {
  group: string;
  label: string;
  value: string;
  unit?: string;
  currency?: string;
  raw?: string;
  changeIds?: string[];
}

export interface DossierCell {
  text: string;
  colspan: number;
  rowspan: number;
  header: boolean;
}

export interface DossierTable {
  headers: DossierCell[][];
  rows: DossierCell[][];
}

export interface DossierSpecTable {
  label: string;
  rows: string[][];
}

export interface DossierWeapon {
  title: string;
  features: string[];
  rows: DossierRow[];
  tables: DossierTable[];
  specTables: DossierSpecTable[];
}

export interface DossierSection {
  id: string;
  title: string;
  rows: DossierRow[];
  features: string[];
  tables: DossierTable[];
  specTables: DossierSpecTable[];
  weapons: DossierWeapon[];
  changeIds?: string[];
}

export interface DossierChange {
  id: string;
  version: string;
  updateName: string;
  date: string;
  sourceUrl: string;
  text: string;
  textZh?: string;
  tags: string[];
}

export type HistoryValue =
  | string
  | number
  | boolean
  | null
  | HistoryValue[]
  | { [key: string]: HistoryValue };

export interface HistoryChange {
  id: string;
  source: string;
  sourceType: string;
  field: string;
  fieldLabel: string;
  unit: string;
  oldValue: HistoryValue;
  newValue: HistoryValue;
  fromVersion: string;
  toVersion: string;
  major: string;
  officialUpdateDate: string | null;
  officialUpdateName: string | null;
  sourceUrl: string;
  commitUrl: string | null;
  apiId: string | null;
  commitSha: string | null;
  commitDate: string | null;
  snapshotDate: string | null;
  gameVersionSource?: string;
  dateNote: string;
  direction: 'buff' | 'nerf' | 'neutral' | 'unknown';
  label: string;
  interpretation: string;
}

export interface HistorySnapshot {
  source: string;
  apiId?: string | null;
  commitSha?: string | null;
  commitDate?: string | null;
  commitMessage?: string;
  commitUrl?: string | null;
  sourceUrl?: string;
  gameVersion: string;
  gameVersionSource?: string;
  major: string;
  officialUpdateDate: string | null;
  officialUpdateName: string | null;
  snapshotDate: string | null;
  path?: string;
  fields: Record<string, HistoryValue>;
}

export interface HistoryCoverage {
  method: string;
  api: {
    mapped: boolean;
    apiId: string | null;
    versionCount: number;
    firstVersion: string | null;
    lastVersion: string | null;
    covers217: boolean;
    note: string;
  };
  datamine: {
    available: boolean;
    path: string | null;
    snapshotCount: number;
    firstCommitDate: string | null;
    lastCommitDate: string | null;
    firstGameVersion: string | null;
    lastGameVersion: string | null;
    covers217: boolean;
    note: string;
  };
  majors: Array<{ version: string; date: string | null; api: boolean; datamine: boolean }>;
  gaps: string[];
  note: string;
  noiseControl: {
    nullSideChanges: string;
    floatTolerance: number;
    arrayPolicy: string;
    renamePolicy: string;
    migrationPolicy: string;
  };
}

export interface VehicleHistory {
  generatedAt: string;
  official: {
    timelineDate: string;
    dateType: string;
    dateTypeKey: string;
    eventEnd: string | null;
    status: string;
    devFirstAppearance: string | null;
    releaseDate: string | null;
    eventOpenDate: string | null;
    apiReleaseDate: string | null;
    clientDataDate: string | null;
    note: string;
  };
  coverage: HistoryCoverage;
  snapshots: HistorySnapshot[];
  changes: HistoryChange[];
  summary: {
    buff: number;
    nerf: number;
    neutral: number;
    unknown: number;
  };
}

export interface ConfigChange {
  fieldPath: string;
  fieldLabel: string;
  fieldKey: string;
  unit: string;
  changeType: string;
  oldValue: HistoryValue;
  newValue: HistoryValue;
  oldText: string;
  newText: string;
  category: string;
  categoryLabel: string;
  subcategory: string;
  direction: 'buff' | 'nerf' | 'neutral' | 'unknown';
  interpretation: string;
  impact?: string;
  deltaText?: string;
  aiMeaning?: string;
  aiChange?: string;
  aiEffect?: string;
  aiDirection?: string;
  aiConfidence?: 'high' | 'medium' | 'low';
  glossaryId?: string | null;
  focus?: 'armor' | 'weapon' | 'sensor' | 'mobility' | 'flight' | 'loadout' | 'progression' | 'irrelevant';
  classificationStatus: string;
  noiseFlags: string[];
  sourceUrl: string;
}

export interface ConfigCommit {
  commitSha: string;
  version: string;
  previousVersion: string | null;
  date: string | null;
  channel: 'dev' | 'live' | 'unknown';
  previousChannel: 'dev' | 'live' | 'unknown';
  comparisonType: 'same-channel' | 'cross-channel';
  fallbackCrossChannel?: boolean;
  sourceUrl: string;
  previousSourceUrl: string | null;
  officialSourceUrl: string | null;
  changeCount: number;
  categories: Record<string, number>;
  changes: ConfigChange[];
  dependencyType?: string;
  dependencyPath?: string;
  mappingNote?: string | null;
  truncatedCount?: number;
  derived?: string;
  derivedNote?: string;
}

export interface ConfigTransition {
  commitSha: string;
  version: string;
  previousVersion: string | null;
  date: string | null;
  channel: 'dev' | 'live' | 'unknown';
  previousChannel: 'dev' | 'live' | 'unknown';
  comparisonType: 'cross-channel';
  sourceUrl: string;
  changeCount: number;
  categories: Record<string, number>;
}

export interface VehicleConfigHistory {
  vehicleId: string;
  generatedAt: string;
  source: string;
  sourcePath: string;
  shared?: {
    flightModels: Array<{
      path: string;
      coverage: Record<string, unknown>;
      vehicles: string[];
      mappingBasis: string | null;
      note: string | null;
      commits: ConfigCommit[];
    }>;
    totals: { files: number; commits: number; changes: number };
  };
  sharedWeapons?: Array<{
    path: string;
    name: string;
    sourceUrl: string;
    fields: Array<{
      path: string;
      label: string;
      key?: string;
      value: string | number | boolean;
      type: string;
      displayValue?: string;
      unit?: string;
      derived?: boolean;
    }>;
  }>;
  sharedWeaponsHistory?: ConfigCommit[];
  sharedWeaponsTotals?: { files: number; commits: number; changes: number };
  coverage: {
    commitsTotal: number;
    commitsProcessed: number;
    baselineCommits: number;
    missingBlob: number;
    notCached: number;
    parseFailed: number;
    rawChanges: number;
    sameChannelChanges: number;
    crossChannelChanges: number;
    displayChanges: number;
    suppressed: Record<string, number>;
    categories: Record<string, number>;
    displayedCategories: Record<string, number>;
    channels: Array<{ cycle: string; channel: string; evidence: string; commits: number; changes: number }>;
    formatMigrations: number;
    firstVersion: string | null;
    lastVersion: string | null;
    firstDisplayVersion: string | null;
    lastDisplayVersion: string | null;
    firstCommit: string | null;
    lastCommit: string | null;
  };
  commits: ConfigCommit[];
  transitions: ConfigTransition[];
  totals: {
    commits: number;
    changes: number;
    categories: Record<string, number>;
  };
}

export interface DossierIdentity {
  name: string;
  nation: string;
  rank: string;
  br: Record<string, string>;
  role: string;
  research: string;
  purchase: string;
  country?: string;
}

export interface VehicleDossier {
  id: string;
  name: string;
  version: string;
  updateName: string;
  date: string;
  category: Category;
  role: string;
  rank: number | null;
  acquisition: string;
  status: string;
  eventEnd: string | null;
  sources: SourceLink[];
  image: MediaEntry | null;
  wiki: {
    unitId: string;
    url: string;
    specVersion: string;
    retrievedAt: string;
  } | null;
  identity: DossierIdentity | null;
  sections: DossierSection[];
  changes: DossierChange[];
  otherChangeIds: string[];
  history?: VehicleHistory;
  notice?: string;
  generatedAt?: string;
}


export interface TimelineData {
  generatedAt: string;
  dataCutoff: string;
  title: string;
  platform: string;
  techTree: string;
  notes: string[];
  versions: VersionRelease[];
  releaseVersions: VersionRelease[];
  vehicles: VehicleRelease[];
  stats: Stats;
  officialLinks: SourceLink[];
  media: Record<string, MediaEntry>;
  heroMedia: MediaEntry | null;
  source: {
    file: string;
    jsonDownload: string;
    sourceDownload: string;
    uniqueDates: number;
    duplicateIds: number;
  };
}

export type Scope = 'high' | 'all';
export type SortOrder = 'asc' | 'desc';
export type CategoryFilter = 'all' | Category;
export type AcquisitionFilter = 'all' | AcquisitionKey;
export type StatusFilter = 'all' | 'served' | 'active' | 'dev';

export interface FilterState {
  type: 'all' | 'vehicle' | 'missile';
  includeHidden: boolean;
  scope: Scope;
  rankMin: number;
  category: CategoryFilter;
  acquisition: AcquisitionFilter;
  year: string;
  status: StatusFilter;
  q: string;
  sort: SortOrder;
}
