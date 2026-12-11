import fs from 'node:fs';
const BASE = 'data/history/field-glossary';
const out = JSON.parse(fs.readFileSync(`${BASE}/output/chunk-01.json`, 'utf8'));
const ids = [
  'EngineType0|RPM', 'EngineType0|ThrAftMaxCoeff_3_4', 'EngineType0|Mode5',
  'Aerodynamics|Arm[]', 'Aerodynamics|Polar', 'Aerodynamics|Strength',
  'Mass|tank5_capacity', 'Mass|gear_c_dm', 'Mass|CenterOfGravity[]',
  'Propeller0|Mass', 'PropellerType1|Damage', 'Propeller1|OswaldsEfficiencyNumber',
  'WeaponSlots|blk', 'commonWeapons|gunStabilizer', 'ammoStowages|fatalFire',
  'DamageParts|armorThickness', 'DamageParts|kineticProtectionEquivalent', 'DamageParts|hull_rha',
  'modifications|modern_tank_laser_rangefinder', 'modifications|g_suit',
  'cutting|emtr_break_tail_from', 'VehiclePhys|trackMesh', 'VehiclePhys|mainGearRatio',
  'SelfSealingTanks|tank10_dm', 'attachables|ex_armor_01_dm', 'xray_viewer_data|armorArrayTurret',
  'Passport|minClimbTimeNom[][]', 'Instructor|overloadMult[]', 'RadarAntenaSpeed|radarAntenaSpeed',
];
for (const id of ids) {
  const e = out.entries.find(x => x.id === id);
  console.log(`${id}\n  ${e.label} | ${e.plain} | ${e.effect} [${e.impactKind}/${e.confidence}]`);
}
