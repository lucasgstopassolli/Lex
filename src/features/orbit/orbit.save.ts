import {
  BOSS_ORDER,
  CONSUMABLES,
  DRONES,
  DRONE_SLOT_COSTS,
  UPGRADES,
  WEAPONS,
  type BossId,
  type DroneId,
} from '@/features/orbit/orbit.data';

export type OrbitEnding = 'cross' | 'seal';

export interface OrbitSave {
  credits: number;
  upgrades: Record<string, number>;
  weaponsOwned: string[];
  weapon: string;
  drones: Record<string, number>;
  equipped: DroneId[];
  slots: number;
  repair: number;
  nova: number;
  campaign: {
    /** Checkpoint: índice do próximo setor a jogar (0-4). */
    sector: number;
    started: boolean;
    finished: boolean;
    ending: OrbitEnding | null;
  };
  free: { bestWave: number };
  bosses: BossId[];
  kills: number;
}

export function defaultOrbitSave(): OrbitSave {
  return {
    credits: 0,
    upgrades: {},
    weaponsOwned: ['pulse'],
    weapon: 'pulse',
    drones: {},
    equipped: [],
    slots: 1,
    repair: 0,
    nova: 0,
    campaign: { sector: 0, started: false, finished: false, ending: null },
    free: { bestWave: 0 },
    bosses: [],
    kills: 0,
  };
}

function num(value: unknown, fallback: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.floor(value)))
    : fallback;
}

/** Normaliza dados vindos do storage (podem estar ausentes, antigos ou corrompidos). */
export function sanitizeOrbitSave(raw: unknown): OrbitSave {
  const base = defaultOrbitSave();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<Record<keyof OrbitSave, unknown>>;

  const upgrades: Record<string, number> = {};
  for (const def of UPGRADES) {
    const lv = (r.upgrades as Record<string, unknown> | undefined)?.[def.id];
    upgrades[def.id] = num(lv, 0, 0, def.costs.length);
  }

  const weaponsOwned = Array.isArray(r.weaponsOwned)
    ? r.weaponsOwned.filter((id): id is string => WEAPONS.some((w) => w.id === id))
    : [];
  if (!weaponsOwned.includes('pulse')) weaponsOwned.unshift('pulse');
  const weapon =
    typeof r.weapon === 'string' && weaponsOwned.includes(r.weapon) ? r.weapon : 'pulse';

  const drones: Record<string, number> = {};
  for (const d of DRONES) {
    const lv = (r.drones as Record<string, unknown> | undefined)?.[d.id];
    drones[d.id] = num(lv, 0, 0, 3);
  }
  const slots = num(r.slots, 1, 1, DRONE_SLOT_COSTS.length);
  const equipped = (Array.isArray(r.equipped) ? r.equipped : [])
    .filter((id): id is DroneId => DRONES.some((d) => d.id === id) && (drones[id as string] ?? 0) > 0)
    .filter((id, i, arr) => arr.indexOf(id) === i)
    .slice(0, slots);

  const camp = (r.campaign ?? {}) as Record<string, unknown>;
  const ending = camp.ending === 'cross' || camp.ending === 'seal' ? camp.ending : null;
  const bosses = (Array.isArray(r.bosses) ? r.bosses : []).filter((b): b is BossId =>
    BOSS_ORDER.includes(b as BossId),
  );

  return {
    credits: num(r.credits, 0),
    upgrades,
    weaponsOwned,
    weapon,
    drones,
    equipped,
    slots,
    repair: num(r.repair, 0, 0, CONSUMABLES.repair.max),
    nova: num(r.nova, 0, 0, CONSUMABLES.nova.max),
    campaign: {
      sector: num(camp.sector, 0, 0, 4),
      started: camp.started === true,
      finished: camp.finished === true,
      ending,
    },
    free: { bestWave: num((r.free as Record<string, unknown> | undefined)?.bestWave, 0) },
    bosses,
    kills: num(r.kills, 0),
  };
}

export function upgradeLevel(save: OrbitSave, id: string): number {
  return save.upgrades[id] ?? 0;
}

export function nextUpgradeCost(save: OrbitSave, id: string): number | null {
  const def = UPGRADES.find((u) => u.id === id);
  if (!def) return null;
  return def.costs[upgradeLevel(save, id)] ?? null;
}

function spend(save: OrbitSave, cost: number): boolean {
  if (save.credits < cost) return false;
  save.credits -= cost;
  return true;
}

export function buyUpgrade(save: OrbitSave, id: string): boolean {
  const cost = nextUpgradeCost(save, id);
  if (cost === null || !spend(save, cost)) return false;
  save.upgrades[id] = upgradeLevel(save, id) + 1;
  return true;
}

export function buyOrEquipWeapon(save: OrbitSave, id: string): boolean {
  const def = WEAPONS.find((w) => w.id === id);
  if (!def) return false;
  if (!save.weaponsOwned.includes(id)) {
    if (!spend(save, def.cost)) return false;
    save.weaponsOwned.push(id);
  }
  save.weapon = id;
  return true;
}

export function droneLevel(save: OrbitSave, id: DroneId): number {
  return save.drones[id] ?? 0;
}

export function nextDroneCost(save: OrbitSave, id: DroneId): number | null {
  const def = DRONES.find((d) => d.id === id);
  if (!def) return null;
  return def.costs[droneLevel(save, id)] ?? null;
}

export function buyDrone(save: OrbitSave, id: DroneId): boolean {
  const cost = nextDroneCost(save, id);
  if (cost === null || !spend(save, cost)) return false;
  const wasOwned = droneLevel(save, id) > 0;
  save.drones[id] = droneLevel(save, id) + 1;
  if (!wasOwned && save.equipped.length < save.slots) save.equipped.push(id);
  return true;
}

export function toggleDrone(save: OrbitSave, id: DroneId): boolean {
  if (droneLevel(save, id) <= 0) return false;
  const idx = save.equipped.indexOf(id);
  if (idx >= 0) {
    save.equipped.splice(idx, 1);
    return true;
  }
  if (save.equipped.length >= save.slots) return false;
  save.equipped.push(id);
  return true;
}

export function nextSlotCost(save: OrbitSave): number | null {
  return DRONE_SLOT_COSTS[save.slots] ?? null;
}

export function buySlot(save: OrbitSave): boolean {
  const cost = nextSlotCost(save);
  if (cost === null || !spend(save, cost)) return false;
  save.slots += 1;
  return true;
}

export function buyConsumable(save: OrbitSave, kind: 'repair' | 'nova'): boolean {
  const def = CONSUMABLES[kind];
  if (save[kind] >= def.max || !spend(save, def.cost)) return false;
  save[kind] += 1;
  return true;
}
