import originData from '../data/vehicle-origin.json';

const hidden = new Set<string>([
  ...originData.groups.taiwan,
  ...originData.groups.foreign,
]);

for (const id of originData.alwaysVisible) hidden.delete(id);

/** Vehicles hidden by default because they are not PRC-developed. */
export const DEFAULT_HIDDEN_VEHICLE_IDS: ReadonlySet<string> = hidden;

export const DEFAULT_HIDDEN_VEHICLE_COUNT = hidden.size;

export const isDefaultHiddenVehicle = (id: string): boolean => hidden.has(id);
