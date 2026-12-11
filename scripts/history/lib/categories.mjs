/**
 * Conservative category mapping for direct Datamine config paths.
 * Unknown roots stay unclassified; nothing is dropped from the raw layer.
 */
const RULES = [
  [/^\/(DamageParts|DamageEffects|attachables|dmgAngles|dmgPosOffset|hitboxes|collision|armor|armorClass|xray|MetaParts)/i, 'protection', 'damage-model'],
  [/^\/(commonWeapons|weapon_presets|WeaponSlots|ammo|ammoStowages|reload|shell|bullets|weapons)/i, 'weapons', 'weapon-system'],
  [/^\/(sensors|radar|rwr|irst|maw|lws|nightVision|thermal|commanderView|cockpit|gunConvergence|sight|optics|rangefinder)/i, 'sensors-firecontrol', 'sensor-optics'],
  [/^\/(VehiclePhys|PhysSys|engine|transmission|suspension|tracks|mass|maxFwdSpeed|maxRevSpeed|maxAngSpeed|maxAccel|maxDecel|maxAngAccel|moveType)/i, 'mobility', 'physics-engine'],
  [/^\/(modifications|weapon_presets|presets)/i, 'progression', 'modifications'],
  [/^\/(unitFx|bulletHitFx|partDamageFx|explosionFx|fireFx|smoke|exhaust|fx)/i, 'effects', 'visual-effects'],
  [/^\/(skin|user_skin|camouflage|decal|paint)/i, 'cosmetic', 'skin'],
  [/^\/(sound|Sound|EngineName|TrackSound)/i, 'audio', 'sound'],
];

export function classifyPath(pointer) {
  for (const [pattern, category, subcategory] of RULES) {
    if (pattern.test(pointer)) return { category, subcategory, classification_status: 'classified' };
  }
  return { category: 'unclassified', subcategory: 'unclassified', classification_status: 'unclassified' };
}
