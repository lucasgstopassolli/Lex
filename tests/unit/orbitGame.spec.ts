import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  BOSS_DEFS,
  BOSS_ORDER,
  MAX_CAMPAIGN_CORES,
  RANDOM_EVENTS,
  RELICS,
  RESOURCE_GUIDES,
  SECRET_SECTORS,
  SECTORS,
  planFreeWave,
} from '@/features/orbit/orbit.data';
import {
  buyConsumable,
  buyDrone,
  buyOrEquipWeapon,
  buyRelic,
  buySlot,
  buyUpgrade,
  claimCampaignCore,
  defaultOrbitSave,
  sanitizeOrbitSave,
  startFreshCampaignState,
  toggleDrone,
  unlockAchievement,
} from '@/features/orbit/orbit.save';
import {
  BOSS_DEFEATS,
  BOSS_INTROS,
  SECRET_SECTOR_INTROS,
  SECTOR_INTROS,
} from '@/features/orbit/orbit.story';

describe('orbit.data', () => {
  it('has one boss and intro/defeat dialogue per sector and secret sector', () => {
    expect(SECTORS).toHaveLength(5);
    expect(SECTOR_INTROS).toHaveLength(SECTORS.length);
    for (const s of SECTORS) {
      expect(BOSS_DEFS[s.boss]).toBeDefined();
      expect(BOSS_INTROS[s.boss].length).toBeGreaterThan(0);
      expect(BOSS_DEFEATS[s.boss].length).toBeGreaterThan(0);
    }
    for (const sec of SECRET_SECTORS) {
      expect(BOSS_DEFS[sec.boss]).toBeDefined();
      expect(SECRET_SECTOR_INTROS[sec.key]?.length).toBeGreaterThan(0);
    }
    expect(Object.keys(RANDOM_EVENTS)).toHaveLength(4);
    expect(Object.keys(RESOURCE_GUIDES)).toEqual(['credits', 'cores', 'powerups']);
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

describe('orbit.save / shop / economy', () => {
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
      achievements: ['salvager', 'salvager', 'fake_id'],
      unlockedSectors: ['golden', 'unknown_sector'],
    });
    expect(s.credits).toBe(0);
    expect(s.weaponsOwned).toContain('pulse');
    expect(s.weapon).toBe('pulse');
    expect(s.equipped).toEqual(['aegis']);
    expect(s.slots).toBe(3);
    expect(s.upgrades.cannon).toBe(5);
    expect(s.achievements).toEqual(['salvager']);
    expect(s.unlockedSectors).toEqual(['golden']);
  });

  it('buys base upgrades with global credits and stops at max level', () => {
    const s = defaultOrbitSave();
    expect(buyUpgrade(s, 'cannon')).toBe(false);
    s.credits = 100000;
    for (let i = 0; i < 5; i++) expect(buyUpgrade(s, 'cannon')).toBe(true);
    expect(buyUpgrade(s, 'cannon')).toBe(false);
    expect(s.upgrades.cannon).toBe(5);
  });

  it('buys and equips weapons and respects drone slots & consumable caps', () => {
    const s = defaultOrbitSave();
    expect(buyOrEquipWeapon(s, 'lance')).toBe(false);
    s.credits = 15000;
    expect(buyOrEquipWeapon(s, 'lance')).toBe(true);
    expect(s.weapon).toBe('lance');
    expect(buyOrEquipWeapon(s, 'pulse')).toBe(true);
    expect(s.weapon).toBe('pulse');

    expect(buyDrone(s, 'sentinel')).toBe(true);
    expect(buyDrone(s, 'aegis')).toBe(true);
    expect(toggleDrone(s, 'aegis')).toBe(false);
    expect(buySlot(s)).toBe(true);
    expect(toggleDrone(s, 'aegis')).toBe(true);
    expect(s.equipped).toEqual(['sentinel', 'aegis']);

    for (let i = 0; i < 3; i++) expect(buyConsumable(s, 'repair')).toBe(true);
    expect(buyConsumable(s, 'repair')).toBe(false);
  });

  it('enforces campaign-only non-renewable Archive Cores and resets them on fresh campaign', () => {
    const s = defaultOrbitSave();
    s.credits = 500;
    s.upgrades.cannon = 2;

    // Fora de uma campanha ativa não é possível coletar Núcleos nem comprar Relíquias
    expect(claimCampaignCore(s, 'boss:0')).toBe(false);
    expect(buyRelic(s, 'phase')).toBe(false);

    // Iniciar campanha dá 1 Núcleo inicial ('init') e mantém moedas/upgrades globais
    startFreshCampaignState(s);
    expect(s.credits).toBe(500);
    expect(s.upgrades.cannon).toBe(2);
    expect(s.campaign.cores).toBe(1);

    // Coletar uma fonte única funciona apenas uma vez (não renovável ao repetir o setor!)
    expect(claimCampaignCore(s, 'boss:0')).toBe(true);
    expect(claimCampaignCore(s, 'boss:0')).toBe(false);
    expect(s.campaign.cores).toBe(2);

    // Comprar relíquia consome Núcleos e impede compra duplicada
    expect(buyRelic(s, 'heart')).toBe(true);
    expect(s.campaign.cores).toBe(0);
    expect(s.campaign.relics).toEqual(['heart']);
    expect(buyRelic(s, 'heart')).toBe(false);

    // O total de fontes possíveis por campanha nunca excede MAX_CAMPAIGN_CORES
    for (let i = 0; i < 20; i++) claimCampaignCore(s, `extra:${i}`);
    expect(s.campaign.claimedCoreSources.length).toBe(MAX_CAMPAIGN_CORES);
    const totalRelicCost = RELICS.reduce((acc, r) => acc + r.cost, 0);
    expect(totalRelicCost).toBeGreaterThan(MAX_CAMPAIGN_CORES);

    // Nova campanha limpa Núcleos/Relíquias da corrida anterior mantendo moedas globais
    startFreshCampaignState(s);
    expect(s.campaign.relics).toEqual([]);
    expect(s.campaign.cores).toBe(1);
    expect(s.credits).toBe(500);
  });

  it('unlocks achievements and linked secret universe sectors idempotently', () => {
    const s = defaultOrbitSave();
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(12);

    const first = unlockAchievement(s, 'salvager');
    expect(first.unlocked).toBe(true);
    expect(first.sectorUnlocked).toBe('golden');
    expect(s.unlockedSectors).toContain('golden');

    const repeat = unlockAchievement(s, 'salvager');
    expect(repeat.unlocked).toBe(false);
    expect(repeat.sectorUnlocked).toBeNull();

    expect(unlockAchievement(s, 'signal_decoder').sectorUnlocked).toBe('hive');
    expect(unlockAchievement(s, 'storm_rider').sectorUnlocked).toBe('pulsar');
    expect(s.unlockedSectors).toEqual(['golden', 'hive', 'pulsar']);
  });
});
