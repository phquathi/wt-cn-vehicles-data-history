/** Classify whether a config change is gameplay-relevant for the default timeline filter. */
const IRRELEVANT = [
  /damageeffects/i, /(^|\/)(fx|sound|audio|visual|model|mesh|skin|decor|vapor)/i,
  /(^|\/)(emitter|animation|anim|cockpit.*light|lightcolor|stopSignal)/i,
  /(^|\/)(image|texture|icon|preview|hudicon)/i,
];

export function classifyFocus(change) {
  const path = String(change.fieldPath || '');
  const key = String(change.fieldKey || '');
  const category = String(change.category || '');
  const label = String(change.fieldLabel || '');
  const haystack = `${path} ${key} ${label}`;

  if (category === 'effects' || category === 'audio' || category === 'cosmetic') return 'irrelevant';
  if (IRRELEVANT.some((pattern) => pattern.test(haystack))) return 'irrelevant';

  if (category === 'protection' || /armor/i.test(key) || /damageparts/i.test(path)) {
    if (/armorthickness|armoreffective|armorthrough|armorclass|cumulativearmorquality|genericarmorquality|armorquality|\/hp$/i.test(haystack)) return 'armor';
    if (/^damageparts\//i.test(path) || /^\/damageparts\//i.test(path)) return 'armor';
    return 'armor';
  }
  if (/radar|rwr|irst|sensor|thermal|optic|sight|track|lock|seeker|scan/i.test(haystack)) return 'sensor';
  if (/weaponslot|pylon|loadout|maxload|preset|suspension|hardpoint/i.test(haystack)) return 'loadout';
  if (/missile|rocket|weapon|ammo|shell|bullet|reload|shotfreq|penetration|armorpower|explosive|warhead|overload|glimit|maxg|guidance|launch|booster/i.test(haystack)) return 'weapon';
  if (/mass|horsepower|horse_power|thrust|accel|speed|mobility|engine|transmission|gear/i.test(haystack)) return 'mobility';
  if (/aerodynamics|propeller|autopilot|instructor|flightmodel|flight_model/i.test(haystack)) return 'flight';
  if (/modification|research|repaircost|spawncost/i.test(haystack)) return 'progression';
  if (category === 'sensors-firecontrol') return 'sensor';
  if (category === 'weapons') return 'weapon';
  if (category === 'mobility') return 'mobility';
  if (category === 'progression') return 'progression';
  return 'irrelevant';
}

export const FOCUS_VALUES = new Set(['armor', 'weapon', 'sensor', 'mobility', 'flight', 'loadout']);
