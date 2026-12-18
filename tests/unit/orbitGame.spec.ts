import { describe, expect, it } from 'vitest';
import {
  BOSS_DEFS,
  BOSS_ORDER,
  SECTORS,
  planFreeWave,
} from '@/features/orbit/orbit.data';
import {
  buyConsumable,
  buyDrone,
  buyOrEquipWeapon,
  buySlot,
  buyUpgrade,
  defaultOrbitSave,
  sanitizeOrbitSave,
  toggleDrone,
} from '@/features/orbit/orbit.save';
import { BOSS_DEFEATS, BOSS_INTROS, SECTOR_INTROS } from '@/features/orbit/orbit.story';

describe('orbit.data', () => {
  it('has one boss and intro/defeat dialogue per sector', () => {
    expect(SECTORS).toHaveLength(5);
    expect(SECTOR_INTROS).toHaveLength(SECTORS.length);
    for (const s of SECTORS) {
      expect(BOSS_DEFS[s.boss]).toBeDefined();
      expect(BOSS_INTROS[s.boss].length).toBeGreaterThan(0);
      expect(BOSS_DEFEATS[s.boss].length).toBeGreaterThan(0);
    }
  });

  it('plans endless waves with a boss every 5th wave, cycling bosses', () => {
    expect(planFreeWave(1).boss).toBeNull();
    expect(planFreeWave(5).boss).toBe(BOSS_ORDER[0]);
    expect(planFreeWave(10).boss).toBe(BOSS_ORDER[1]);
    expect(planFreeWave(25).boss).toBe(BOSS_ORDER[4]);
    const looped = planFreeWave(30);
    expect(looped.boss).toBe(BOSS_ORDER[0]);
    expect(looped.bossLoop).toBe(1);
  });
});

describe('orbit.save / shop', () => {
  it('sanitizes corrupted or missing data', () => {
    expect(sanitizeOrbitSave(null)).toEqual(defaultOrbitSave());
    const s = sanitizeOrbitSave({
      credits: -50,
      weapon: 'inexistente',
      weaponsOwned: ['twin'],
      equipped: ['aegis', 'aegis', 'sentinel'],
      drones: { aegis: 2 },
      slots: 99,
      upgrades: { cannon: 99 },
    });
    expect(s.credits).toBe(0);
    expect(s.weaponsOwned).toContain('pulse');
    expect(s.weapon).toBe('pulse');
    expect(s.equipped).toEqual(['aegis']);
    expect(s.slots).toBe(3);
    expect(s.upgrades.cannon).toBe(5);
  });

  it('buys upgrades only with enough credits and stops at max level', () => {
    const s = defaultOrbitSave();
    expect(buyUpgrade(s, 'cannon')).toBe(false);
    s.credits = 100000;
    for (let i = 0; i < 5; i++) expect(buyUpgrade(s, 'cannon')).toBe(true);
    expect(buyUpgrade(s, 'cannon')).toBe(false);
    expect(s.upgrades.cannon).toBe(5);
  });

  it('buys and equips weapons', () => {
    const s = defaultOrbitSave();
    expect(buyOrEquipWeapon(s, 'lance')).toBe(false);
    s.credits = 5000;
    expect(buyOrEquipWeapon(s, 'lance')).toBe(true);
    expect(s.weapon).toBe('lance');
    expect(buyOrEquipWeapon(s, 'pulse')).toBe(true);
    expect(s.weapon).toBe('pulse');
    expect(s.weaponsOwned).toContain('lance');
  });

  it('respects drone slots when equipping', () => {
    const s = defaultOrbitSave();
    s.credits = 10000;
    expect(buyDrone(s, 'sentinel')).toBe(true);
    expect(s.equipped).toEqual(['sentinel']);
    expect(buyDrone(s, 'aegis')).toBe(true);
    expect(s.equipped).toEqual(['sentinel']); // só 1 slot
    expect(toggleDrone(s, 'aegis')).toBe(false);
    expect(buySlot(s)).toBe(true);
    expect(toggleDrone(s, 'aegis')).toBe(true);
    expect(s.equipped).toEqual(['sentinel', 'aegis']);
  });

  it('caps consumables', () => {
    const s = defaultOrbitSave();
    s.credits = 10000;
    for (let i = 0; i < 3; i++) expect(buyConsumable(s, 'repair')).toBe(true);
    expect(buyConsumable(s, 'repair')).toBe(false);
    expect(s.repair).toBe(3);
  });
});
