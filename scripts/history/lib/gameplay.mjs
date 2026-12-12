import path from 'node:path';

export const game = 'aces.vromfs.bin_u/gamedata/';
export const namesPath = 'lang.vromfs.bin_u/lang/units_weaponry.csv';

const pointer = (value) => value.replaceAll('~', '~0').replaceAll('/', '~1');
const object = (value) => value && typeof value === 'object' && !Array.isArray(value);
const list = (value) => value === undefined ? [] : Array.isArray(value) ? value : [value];
const finite = (value) => typeof value === 'number' && Number.isFinite(value);
const key = (value, name) => Object.keys(value ?? {}).find((item) => item.toLowerCase() === name.toLowerCase());
const field = (value, name) => value?.[key(value, name)];
const round = (value) => Number(value.toFixed(6));

export function configPath(ref) {
  if (typeof ref !== 'string' || !/\.blkx?$/i.test(ref)) return null;
  const normalized = ref.replaceAll('\\', '/').replace(/^#?\//, '').toLowerCase().replace(/\.blk$/, '.blkx');
  if (normalized.startsWith(game)) return normalized;
  if (normalized.startsWith('gamedata/')) return `aces.vromfs.bin_u/${normalized}`;
  if (normalized.startsWith('fm/')) return `${game}flightmodels/${normalized}`;
  if (normalized.startsWith('weaponpresets/')) return `${game}flightmodels/${normalized}`;
  return null;
}

function walk(value, visit, base = '') {
  if (!value || typeof value !== 'object') return;
  for (const [name, child] of Object.entries(value)) {
    const location = `${base}/${pointer(name)}`;
    visit(name, child, location, value);
    walk(child, visit, location);
  }
}

function referenceList(value, base, filter) {
  const refs = new Map();
  walk(value, (name, child, location) => {
    if (!filter(name, location)) return;
    const target = configPath(child);
    if (target && !refs.has(target)) refs.set(target, { target, field: location });
  }, base);
  return [...refs.values()];
}

const mountSource = (target) => /\/(?:weaponpresets|containers|rocketguns|groundmodels_weapons)\//.test(target);

function metric(id, label, unit, group, value, fieldPath, direction = 1, scope = '') {
  return { id, label, unit, group, value: value === null ? null : round(value), field: fieldPath, direction, scope };
}

const positive = (value) => finite(value) && value > 0;

function directNumber(node, base, names) {
  const values = names.map((name) => key(node, name)).filter(Boolean)
    .map((name) => ({ value: node[name], field: `${base}/${pointer(name)}` })).filter((item) => finite(item.value));
  if (!values.length || values.some((item) => item.value !== values[0].value)) return null;
  return values[0];
}

function reload(node, base = '') {
  const frequency = directNumber(node, base, ['shotFreq']);
  const seconds = directNumber(node, base, ['reloadTime', 'reloadSeconds']);
  if (seconds && positive(seconds.value)) {
    if (frequency && positive(frequency.value) && frequency.value <= 1 && Math.abs(1 / frequency.value - seconds.value) > 0.01) return { ambiguous: true };
    return { ...seconds, use: frequency?.value > 1 ? 'magazine' : 'cycle' };
  }
  // shotFreq on an automatic cannon is the interval between rounds, not its magazine reload.
  if (frequency && positive(frequency.value) && frequency.value <= 1) return { ...frequency, value: 1 / frequency.value, use: 'cycle' };
  if (frequency || seconds) return { ambiguous: true };
  return null;
}

function armorLabel(parts) {
  const name = parts.join('/').toLowerCase();
  const position = /(?:roof|top|_up(?:_|\d|$))/.test(name) ? '顶部' : /(?:side|left|right)/.test(name) ? '侧面'
    : /(?:rear|back)/.test(name) ? '后部' : /(?:front|glacis)/.test(name) ? '正面' : '';
  if (/gun[_-]?mask|mantlet/.test(name)) return '炮盾';
  if (/breech/.test(name)) return '炮闩舱';
  if (/turret/.test(name)) return `炮塔${position}`;
  if (/hull|glacis|body/.test(name)) return `车体${position}`;
  if (/skirt|screen/.test(name)) return '侧裙板';
  return '装甲部件';
}

function launchLimits(value) {
  const byTarget = new Map();
  const slots = key(value, 'WeaponSlots');
  walk(value[slots], (_name, child, location, mount) => {
    if (!/\/Weapon(?:\/\d+)?\/blk$/i.test(location)) return;
    const target = configPath(child);
    if (!target || !/\/(?:rocketguns|containers)\//.test(target)) return;
    const base = location.slice(0, location.lastIndexOf('/'));
    const limit = directNumber(mount, base, ['machLimit']);
    const entry = limit && positive(limit.value) ? limit : { value: null, field: location };
    if (!byTarget.has(target)) byTarget.set(target, new Map());
    const limits = byTarget.get(target);
    if (!limits.has(entry.value)) limits.set(entry.value, { target, ...entry });
  }, `/${slots}`);
  return [...byTarget.values()].filter((limits) => limits.size === 1).map((limits) => limits.values().next().value);
}

function vehicleData(value, ground) {
  const refs = [];
  for (const root of ['commonWeapons', 'weaponSlots', 'weapon_presets', 'weaponPresets', 'modifications']) {
    const actual = key(value, root);
    if (!actual) continue;
    refs.push(...referenceList(value[actual], `/${actual}`, (name, location) =>
      /^(blk|weaponBlk)$/i.test(name) && (root !== 'modifications' || /\/effects\/.*weapon/i.test(location))));
  }
  const fm = configPath(field(value, 'fmFile'));
  const direct = [];
  const mainGuns = [];
  if (ground) {
    const physicsKey = key(value, 'VehiclePhys');
    const physics = value[physicsKey];
    const engineKey = key(physics, 'engine');
    const power = directNumber(physics?.[engineKey], `/${physicsKey}/${engineKey}`, ['horsePowers', 'horsePower']);
    if (power && positive(power.value)) direct.push(metric('engine-power', '发动机额定功率', 'hp', 'mobility', power.value, power.field));
    const rootMetrics = [
      ['forward-speed', '最大前进速度', 'km/h', 'maxFwdSpeed', 1],
      ['vehicle-mass', '配置车重', 'kg', 'mass', 0],
    ];
    for (const [id, label, unit, name, direction] of rootMetrics) {
      const entry = directNumber(value, '', [name]);
      if (entry && positive(entry.value)) direct.push(metric(id, label, unit, 'mobility', entry.value, entry.field, direction));
    }
    const reverse = directNumber(value, '', ['maxRevSpeed']);
    if (reverse) direct.push(metric('reverse-speed', '最大倒车速度', 'km/h', 'mobility', Math.abs(reverse.value), reverse.field));
    const damage = key(value, 'DamageParts');
    walk(value[damage], (name, child, location) => {
      if (!/^armorThickness$/i.test(name) || !positive(child)) return;
      const part = location.slice(0, location.lastIndexOf('/'));
      const parts = part.split('/').slice(2);
      if (!parts.length || parts.some((segment) => /^\d+$/.test(segment))) return;
      const number = parts.at(-1).match(/_(\d+)(?:_dm)?$/i)?.[1];
      direct.push(metric(`armor:${parts.join('/').toLowerCase()}`, `${armorLabel(parts)}标称装甲`, 'mm', 'armor', child, location, 0, number ? `部件 ${number}` : ''));
    }, `/${damage}`);
    const common = key(value, 'commonWeapons');
    const weapon = key(value[common], 'Weapon');
    const weapons = value[common]?.[weapon];
    for (const [index, entry] of list(weapons).entries()) {
      const target = configPath(field(entry, 'blk'));
      const trigger = field(entry, 'trigger');
      if (!target?.includes('/groundmodels_weapons/') || field(entry, 'dummy') || /^coaxial|machinegun$/i.test(field(entry, 'triggerGroup') ?? '')) continue;
      const base = `/${common}/${weapon}${Array.isArray(weapons) ? `/${index}` : ''}`;
      mainGuns.push({ target, trigger, base: `${base}/${key(entry, 'blk')}`, reload: reload(entry, base) });
    }
  }
  return { refs: refs.filter(({ target }) => mountSource(target)), fm, direct, mainGuns,
    launchLimits: ground ? [] : launchLimits(value) };
}

const planeDragPolars = [
  ['wing-retracted', '机翼 · 襟翼收起', [['WingPlane', 'FlapsPolar0'], ['NoFlaps']]],
  ['wing-extended', '机翼 · 襟翼全放', [['WingPlane', 'FlapsPolar1'], ['FullFlaps']]],
  ['fuselage', '机身', [['FuselagePlane', 'Polar'], ['Fuselage']]],
  ['horizontal-tail', '水平尾翼', [['HorStabPlane', 'Polar'], ['Stab']]],
  ['vertical-tail', '垂直尾翼', [['VerStabPlane', 'Polar'], ['Fin']]],
];

const planeDragTerms = [
  ['GearCd', '起落架放下阻力系数'],
  ['GearCentralCd', '中央起落架放下阻力系数'],
  ['RadiatorCd', '散热器阻力系数'],
  ['OilRadiatorCd', '滑油散热器阻力系数'],
  ['BombBayCd', '弹舱门开启阻力系数'],
  ['CockpitDoorCd', '座舱盖开启阻力系数'],
];

function flightDrag(value) {
  const aeroKey = key(value, 'Aerodynamics');
  const aero = value[aeroKey];
  if (!aero) return [];
  const base = `/${aeroKey}`;
  const metrics = [];
  for (const [id, scope, alternatives] of planeDragPolars) {
    const entries = alternatives.flatMap((parts) => {
      let node = aero;
      let location = base;
      for (const part of parts) {
        const name = key(node, part);
        if (!name) return [];
        node = node[name];
        location += `/${pointer(name)}`;
      }
      const entry = directNumber(node, location, ['CdMin']);
      return entry && entry.value >= 0 ? [entry] : [];
    });
    const [entry] = entries;
    if (entry && entries.every((item) => item.value === entry.value)) {
      metrics.push(metric(`air-drag:${id}`, '最低阻力系数', '', 'mobility', entry.value, entry.field, -1, scope));
    }
  }
  for (const [fieldName, label] of planeDragTerms) {
    const entry = directNumber(aero, base, [fieldName]);
    if (entry && entry.value >= 0) metrics.push(metric(`air-drag:${fieldName.toLowerCase()}`, label, '', 'mobility', entry.value, entry.field, -1));
  }
  return metrics;
}

function flightMetrics(value) {
  const metrics = [];
  const engines = Object.entries(value).filter(([name]) => /^Engine\d+$/i.test(name));
  for (const [name, config] of engines) {
    const typeIndex = field(config, 'Type');
    const type = Number.isInteger(typeIndex) ? key(value, `EngineType${typeIndex}`) : undefined;
    const mainName = key(value[type], 'Main');
    const main = value[type]?.[mainName];
    const model = field(main, 'Type');
    const engine = engines.length === 1 ? '单台发动机' : `发动机 ${Number(name.match(/\d+/)[0]) + 1}`;
    if (/^(piston|turboprop)$/i.test(model ?? '')) {
      const power = directNumber(main, `/${type}/${mainName}`, ['Power', 'HorsePowers']);
      if (power && positive(power.value)) metrics.push(metric(`engine-power:${name.toLowerCase()}`, '发动机额定功率', 'hp', 'mobility', power.value, power.field, 1, engine));
    }
    if (/^jet$/i.test(model ?? '')) {
      const tableName = key(main, 'ThrustMax');
      const table = main[tableName];
      const tablePath = `/${type}/${mainName}/${tableName}`;
      const base = directNumber(table, tablePath, ['ThrustMax0']);
      if (base && positive(base.value)) metrics.push(metric(`engine-thrust:${name.toLowerCase()}`, '发动机推力基准', 'kgf', 'mobility', base.value, base.field, 1, engine));
      const ratio = directNumber(table, tablePath, ['ThrustMaxCoeff_0_0']);
      const throttle = Object.entries(main).filter(([mode, row]) => /^Mode\d+$/i.test(mode) && field(row, 'Throttle') === 1);
      const [modeName, mode] = throttle[0] ?? [];
      const multiplier = directNumber(mode, `/${type}/${mainName}/${modeName}`, ['ThrustMult']);
      if (base && ratio && multiplier && throttle.length === 1 && field(table, 'Altitude_0') === 0 && field(table, 'Velocity_0') === 0 &&
          [base, ratio, multiplier].every((entry) => positive(entry.value))) {
        metrics.push({ ...metric(`static-thrust:${name.toLowerCase()}`, '海平面静止推力表值', 'kgf', 'mobility',
          base.value * ratio.value * multiplier.value, base.field, 1, `${engine}，100% 油门`),
        inputs: [{ ...base }, { ...ratio }, { ...multiplier }] });
      }
    }
  }
  const empty = directNumber(field(value, 'Mass'), `/${key(value, 'Mass')}`, ['EmptyMass']);
  if (empty && positive(empty.value)) metrics.push(metric('empty-mass', '空重', 'kg', 'mobility', empty.value, empty.field, -1));
  return [...metrics, ...flightDrag(value)];
}

const rocketMetrics = [
  ['overload', '最大过载', 'g', ['loadFactorMax', 'maxLoadFactor'], 1],
  ['speed', '最大发射速度', 'm/s', ['endSpeed'], 1],
  ['mach', '马赫数上限', 'Mach', ['machMax', 'maxMach'], 1],
  ['range', '作战距离', 'm', ['rangeMax', 'distanceMax', 'maxDistance'], 1],
  ['flight-drag', '飞行阻力系数', '', ['CxK'], -1],
  ['burn', '一级发动机燃烧时间', 's', ['timeFire'], 1],
  ['sustain-burn', '二级发动机燃烧时间', 's', ['timeFire1'], 1],
  ['thrust', '一级发动机推力', 'N', ['force'], 1],
  ['sustain-thrust', '二级发动机推力', 'N', ['force1'], 1],
  ['explosive', '装药质量', 'kg', ['explosiveMass'], 1],
  ['fuse', '近炸引信距离', 'm', ['proximityFuseRadius', 'proximityFuseDistance'], 0],
];

function missileData(value, filename) {
  const missiles = [];
  const named = new Map();
  walk(value, (name, child, location) => {
    if (!object(child) || !/^rocket$/i.test(name)) return;
    const guidance = field(child, 'guidanceType');
    const icon = field(child, 'iconType') ?? '';
    if (typeof icon !== 'string' || /bomb|^gbu/i.test(icon)) return;
    const guided = typeof guidance === 'string' && guidance && !/^(?:none|unguided)$/i.test(guidance);
    // Older SACLOS files use an ATGM icon without an explicit guidanceType field.
    if (!guided && !/^(?:atgm(?:_|$)|missile_)/i.test(icon)) return;
    const branch = location.split('/')[1];
    const parent = location.split('/').slice(1, -1).map((segment) => segment.replaceAll('~1', '/').replaceAll('~0', '~'))
      .reduce((node, segment) => node?.[segment], value);
    const id = String(field(child, 'bulletName') || field(parent, 'bulletName') ||
      (branch.toLowerCase() !== 'rocket' && branch.toLowerCase() !== 'bullet' ? branch : path.posix.basename(filename, '.blkx'))).toLowerCase();
    if (!/^[a-z0-9][a-z0-9_-]*$/.test(id)) return;
    const metrics = [];
    for (const [tag, label, unit, aliases, direction] of rocketMetrics) {
      const entry = directNumber(child, location, aliases);
      if (entry && entry.value >= 0 && (tag !== 'speed' || entry.value > 0)) metrics.push(metric(tag, label, unit, 'missile', entry.value, entry.field, direction));
    }
    walk(field(child, 'guidance'), (param, value, where) => {
      if (!/^reqAccelMax$/i.test(param) || !finite(value) || value < 0) return;
      const context = /\/(?:selfHomingAutopilot|guidanceAutopilot)\//i.test(where) ? '自寻的' : /\/lineOfSightAutopilot\//i.test(where) ? '视线指令' : '';
      if (context) metrics.push(metric(`guidance-acceleration:${context}`, `${context}制导指令过载上限`, 'g', 'missile', value, where, 0));
    }, `${location}/${key(child, 'guidance') ?? 'guidance'}`);
    const seeker = field(child, 'guidance');
    for (const [name, range] of Object.entries(seeker ?? {})) {
      if (!/^(ir|optical|radar)Seeker$/i.test(name)) continue;
      const entry = directNumber(range, `${location}/${key(child, 'guidance')}/${name}`, ['rangeMax']);
      if (entry && positive(entry.value)) metrics.push(metric('seeker-range', '导引头最大距离参数', 'm', 'missile', entry.value, entry.field, 0));
    }
    const profile = { id, field: location, metrics, guidance };
    if (!named.has(id)) named.set(id, []);
    named.get(id).push(profile);
  });
  for (const variants of named.values()) {
    // A named ammunition block takes precedence over its identical default bullet.
    const namedVariants = variants.filter(({ field }) => !/^\/(?:bullet\/)?rocket$/i.test(field));
    missiles.push(...(namedVariants.length ? namedVariants : variants));
  }
  return missiles;
}

export function describeConfig(value, filename, kind) {
  if (kind === 'ground' || kind === 'air') return vehicleData(value, kind === 'ground');
  if (kind === 'flight') return { metrics: flightMetrics(value) };
  const refs = referenceList(value, '', (name) => /^(blk|weaponBlk|include|\$include)$/i.test(name))
    .filter(({ target }) => mountSource(target));
  const bullet = field(value, 'bullet');
  return { refs, missiles: missileData(value, filename), reload: reload(value), cannon: field(value, 'cannon') === true,
    hasUnguidedBullet: object(bullet) && !field(bullet, 'rocket') };
}

export function reloadMetric(vehicle, find, vehicleFile) {
  const eligible = vehicle.mainGuns.map((mount) => ({ mount, gun: find(mount.target) }))
    .filter(({ gun }) => gun?.data.cannon && !gun.data.missiles.some(({ field }) => /^(?:\/bullet)?\/rocket$/i.test(field) && !gun.data.hasUnguidedBullet));
  if (!eligible.length) return null;
  const preferred = eligible.filter(({ mount }) => /^gunner0$/i.test(mount.trigger));
  const choices = preferred.length ? preferred : eligible;
  const distinct = new Map(choices.map(({ mount, gun }) => [JSON.stringify([mount.target, mount.reload]), { mount, gun }]));
  if (distinct.size !== 1) return null;
  const { mount, gun } = distinct.values().next().value;
  const source = mount.reload ?? gun.data.reload;
  if (!source || source.ambiguous || !positive(source.value)) return null;
  return {
    ...metric(`reload:${mount.target}:${source.use}`, '主炮基础装填时间', 's', 'reload', source.value, source.field, -1),
    file: mount.reload ? vehicleFile : gun.path,
    mount: { file: vehicleFile, field: mount.base },
  };
}

export function compareMetrics(previous, current, allowArmorParts = false) {
  const changes = [];
  const armor = (entry, other) => {
    if (!allowArmorParts || entry?.group !== 'armor' || !/gun[_-]?mask|mantlet/i.test(entry.id)) return false;
    const terminal = entry.id.split('/').at(-1);
    return ![...other.keys()].some((id) => id.startsWith('armor:') && id.split('/').at(-1) === terminal);
  };
  const keys = new Set([...previous.keys(), ...current.keys()]);
  for (const id of keys) {
    const before = previous.get(id);
    const after = current.get(id);
    if (!before || !after) {
      if (!armor(before ?? after, before ? current : previous)) continue;
    } else {
      if (before.unit !== after.unit || before.value === after.value) continue;
      const threshold = after.group === 'reload' || id === 'empty-mass' ? 0.01 : after.unit ? 0.00001 : 0;
      if (before.value !== null && after.value !== null && Math.abs(after.value - before.value) < threshold) continue;
    }
    const { label, unit, group, scope, direction } = after ?? before;
    changes.push({ id, label, unit, group, scope, before, after,
      direction: before && after && before.value !== null && after.value !== null && direction
        ? (after.value - before.value) * direction > 0 ? 'buff' : 'nerf' : 'neutral' });
  }
  return changes;
}
