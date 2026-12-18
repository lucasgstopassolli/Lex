import {
  computeAiControls,
  createShard,
  getShardPoints,
  normalizeAngleDiff,
  segmentIntersectsCircle,
  wrapCoord,
  type OrbitControls,
  type OrbitParticle,
  type OrbitShard,
  type OrbitShip,
  type ScorePopup,
  type ShardTier,
} from '@/features/orbit/orbit.engine';
import {
  ACHIEVEMENTS,
  BOSS_DEFS,
  ENEMY_DEFS,
  POWER_DEFS,
  RANDOM_EVENTS,
  SECRET_SECTORS,
  SECTORS,
  WEAPONS,
  planFreeWave,
  type BossId,
  type DroneId,
  type EnemyKind,
  type PowerKind,
  type RandomEventKind,
  type SecretSectorDef,
  type SectorDef,
  type WaveSpec,
  type WeaponDef,
} from '@/features/orbit/orbit.data';
import { OrbitSynth, type MusicTheme } from '@/features/orbit/orbit.audio';
import {
  buildNebula,
  clearRockCache,
  drawSprite,
  getRockSprite,
  getSprite,
  ROCK_CELL,
} from '@/features/orbit/orbit.sprites';
import {
  claimCampaignCore,
  droneLevel,
  hasCampaignCoreSource,
  unlockAchievement,
  upgradeLevel,
  type OrbitSave,
} from '@/features/orbit/orbit.save';

export type GameMode = 'attract' | 'campaign' | 'free' | 'expedition';
type Phase = 'attract' | 'wave' | 'bossIntro' | 'boss' | 'bossDying' | 'cleared' | 'over';

export interface ActiveEventHud {
  kind: RandomEventKind;
  name: string;
  instruction: string;
  color: string;
  progress: number;
  timeLeft: number;
  hasCore: boolean;
}

export interface HudState {
  mode: GameMode;
  score: number;
  credits: number;
  cores: number;
  showCores: boolean;
  hull: number;
  hullMax: number;
  lives: number;
  sectorName: string;
  waveLabel: string;
  repair: number;
  nova: number;
  hyperReady: number;
  powers: { kind: PowerKind; left: number }[];
  activeEvent: ActiveEventHud | null;
}

export interface OrbitToast {
  title: string;
  subtitle: string;
  badge: string;
  color: string;
}

export interface GameCallbacks {
  onHud(hud: HudState): void;
  onBossIntro(id: BossId, mode: GameMode): void;
  onSectorClear(sector: number): void;
  onFreeBossCleared(wave: number): void;
  onExpeditionClear(sector: SecretSectorDef, reward: number): void;
  onGameOver(info: { score: number; wave: number; mode: GameMode; label: string }): void;
  onToast(toast: OrbitToast): void;
  onMusicChange(theme: MusicTheme, variant?: number): void;
  onSaveDirty(): void;
}

interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  r: number;
  heading: number;
  t: number;
  cd: number;
  flash: number;
  fade: number;
  aux: number;
}

interface Mine {
  id: number;
  x: number;
  y: number;
  t: number;
  flash: number;
}

interface Bullet {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  ttl: number;
  friendly: boolean;
  dmg: number;
  pierce: number;
  homing: boolean;
  color: string;
  r: number;
  hit: number[];
}

interface Pickup {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: PowerKind | 'credit';
  value: number;
  ttl: number;
}

interface Boss {
  id: BossId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  r: number;
  t: number;
  flash: number;
  intro: number;
  phase: number;
  state: string;
  stateT: number;
  a: number;
  b: number;
  c: number;
  spiral: number;
  tx: number;
  ty: number;
  alpha: number;
  loop: number;
  count: number;
}

interface DroneInst {
  id: DroneId;
  level: number;
  angle: number;
  cd: number;
  x: number;
  y: number;
}

interface Ring {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

interface Star {
  x: number;
  y: number;
  z: number;
  tw: number;
}

interface ActiveEvent {
  kind: RandomEventKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ttl: number;
  maxTtl: number;
  progress: number;
  goal: number;
  spawnTick: number;
  failed: boolean;
  coreSourceId: string | null;
}

const BOSS_SCALE: Record<BossId, number> = {
  colosso: 5,
  ceifeira: 4,
  sentinela: 5,
  arquivista: 4,
  alvorada: 5,
};

const POWER_WEIGHTS: [PowerKind, number][] = [
  ['triple', 22],
  ['rapid', 22],
  ['shield', 19],
  ['overdrive', 14],
  ['nova', 7],
  ['repair', 18],
];

const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

export class OrbitGame {
  public mode: GameMode = 'attract';
  public keys: OrbitControls = {
    left: false,
    right: false,
    thrust: false,
    fire: false,
    hyperspace: false,
  };
  public mouseFiring = false;
  public score = 0;

  private readonly canvas: HTMLCanvasElement;
  private readonly synth: OrbitSynth;
  private readonly save: OrbitSave;
  private readonly cb: GameCallbacks;

  private width = 1100;
  private height = 700;
  private raf = 0;
  private lastTime = 0;
  private uid = 1;
  private paused = false;
  private frozen = false;
  private phase: Phase = 'attract';

  private sectorIdx = 0;
  private secretSector: SecretSectorDef | null = null;
  private waveIdx = 0;
  private freeWave = 0;
  private bossLoop = 0;
  private spawnQueue: { kind: EnemyKind; at: number }[] = [];
  private spawnClock = 0;
  private bannerText = '';
  private bannerTimer = 0;
  private phaseTimer = 0;
  private hudTimer = 0;
  private shake = 0;
  private lives = 3;
  private nextExtraLife = 12000;

  private ship: OrbitShip = {
    x: 550,
    y: 350,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: 13,
    shieldTime: 3,
    invulnTime: 0,
    hyperspaceCooldown: 0,
    fireCooldown: 0,
    alive: true,
    respawnTimer: 0,
    thrusting: false,
  };
  private hull = 3;
  private hullMax = 3;
  private hurtFlash = 0;
  private thrustTick = 0;

  private shards: OrbitShard[] = [];
  private meteorIds = new Set<number>();
  private shardFlash = new Map<number, number>();
  private enemies: Enemy[] = [];
  private mines: Mine[] = [];
  private bullets: Bullet[] = [];
  private pickups: Pickup[] = [];
  private particles: OrbitParticle[] = [];
  private popups: ScorePopup[] = [];
  private rings: Ring[] = [];
  private drones: DroneInst[] = [];
  private boss: Boss | null = null;
  private activeEvent: ActiveEvent | null = null;
  private pendingEventTimer = -1;
  private pendingEventForceCore: string | null = null;
  private powers: Record<'triple' | 'rapid' | 'overdrive', number> = {
    triple: 0,
    rapid: 0,
    overdrive: 0,
  };

  private stats = {
    damage: 1,
    rate: 1,
    accel: 285,
    maxSpeed: 360,
    hyperCd: 3.5,
    hyperShield: 1.3,
    magnet: 85,
    luck: 0.09,
    creditMult: 1,
    startingLives: 3,
    waveHeal: 1,
  };
  private weapon: WeaponDef = WEAPONS[0] as WeaponDef;

  private stars: Star[] = [];
  private nebula: HTMLCanvasElement | null = null;
  private camX = 0;
  private camY = 0;
  private sector: SectorDef = SECTORS[0] as SectorDef;

  constructor(canvas: HTMLCanvasElement, synth: OrbitSynth, save: OrbitSave, cb: GameCallbacks) {
    this.canvas = canvas;
    this.synth = synth;
    this.save = save;
    this.cb = cb;
    this.refreshStats();
    this.applySector(0);
  }

  /* ------------------------------ Ciclo ------------------------------- */

  public start(): void {
    this.lastTime = 0;
    this.raf = window.requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    window.cancelAnimationFrame(this.raf);
  }

  private loop = (ts: number): void => {
    if (!this.lastTime) this.lastTime = ts;
    const dt = Math.min(0.05, (ts - this.lastTime) / 1000);
    this.lastTime = ts;
    if (!this.paused) this.update(dt);
    this.render();
    this.raf = window.requestAnimationFrame(this.loop);
  };

  public resize(w: number, h: number): void {
    this.width = Math.max(640, Math.floor(w));
    this.height = Math.max(420, Math.floor(h));
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.buildBackground();
  }

  public setPaused(p: boolean): void {
    this.paused = p;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public setFrozen(f: boolean): void {
    this.frozen = f;
  }

  public get inRun(): boolean {
    return this.mode !== 'attract' && this.phase !== 'over';
  }

  /* ----------------------------- Estatísticas ------------------------- */

  private hasActiveRelic(id: string): boolean {
    return this.mode === 'campaign' && this.save.campaign.relics.includes(id);
  }

  public refreshStats(): void {
    const s = this.save;
    this.weapon = WEAPONS.find((w) => w.id === s.weapon) ?? (WEAPONS[0] as WeaponDef);
    const lv = (id: string): number => upgradeLevel(s, id);

    const relicDmg = this.hasActiveRelic('lens') ? 1.3 : 1;
    const relicRate = this.hasActiveRelic('forge') ? 1.25 : 1;
    const relicHull = this.hasActiveRelic('heart') ? 2 : 0;
    const relicHyper = this.hasActiveRelic('phase') ? 1.0 : 0;
    const relicMagnet = this.hasActiveRelic('beacon') ? 1.5 : 1;
    const relicLuck = this.hasActiveRelic('beacon') ? 0.06 : 0;

    this.stats.damage = (1 + 0.25 * lv('cannon')) * relicDmg;
    this.stats.rate = (1 + 0.08 * lv('rate')) * relicRate;
    this.stats.accel = 290 * (1 + 0.06 * lv('thrust'));
    this.stats.maxSpeed = 365 * (1 + 0.06 * lv('thrust'));
    this.stats.hyperCd = Math.max(0.8, 3.5 - 0.4 * lv('hyper') - relicHyper);
    this.stats.hyperShield = this.hasActiveRelic('phase') ? 2.2 : 1.4;
    this.stats.luck = 0.09 + 0.025 * lv('luck') + relicLuck;

    const collector = s.equipped.includes('collector') ? droneLevel(s, 'collector') : 0;
    this.stats.magnet = (85 + 25 * lv('magnet')) * (1 + 0.55 * collector) * relicMagnet;

    const sectorRichMult =
      this.mode === 'expedition' && this.secretSector?.modifier === 'rich' ? 2 : 1;
    this.stats.creditMult = (1 + 0.12 * collector) * sectorRichMult;

    this.stats.startingLives = this.hasActiveRelic('ark') ? 4 : 3;
    this.stats.waveHeal = this.hasActiveRelic('forge') ? 2 : 1;

    const newMax = 3 + lv('hull') + relicHull;
    if (newMax !== this.hullMax) {
      this.hull += Math.max(0, newMax - this.hullMax);
      this.hullMax = newMax;
    }
    this.hull = Math.min(this.hull, this.hullMax);
    this.rebuildDrones();

    if (s.equipped.length >= 3) {
      this.grantAchievement('drone_commander');
    }
  }

  private rebuildDrones(): void {
    this.drones = this.save.equipped.map((id, i) => ({
      id,
      level: droneLevel(this.save, id),
      angle: (i / Math.max(1, this.save.equipped.length)) * Math.PI * 2,
      cd: 0.8,
      x: this.ship.x,
      y: this.ship.y,
    }));
  }

  private grantAchievement(id: string): void {
    const res = unlockAchievement(this.save, id);
    if (!res.unlocked && !res.sectorUnlocked) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (res.unlocked && def) {
      this.synth.achievement();
      this.cb.onToast({
        title: `Conquista · ${def.name}`,
        subtitle: def.desc,
        badge: def.badge,
        color: def.color,
      });
    }
    if (res.sectorUnlocked) {
      const sec = SECRET_SECTORS.find((s) => s.key === res.sectorUnlocked);
      if (sec) {
        this.cb.onToast({
          title: `Novo Setor Desbloqueado!`,
          subtitle: `${sec.name} disponível em Expedições`,
          badge: '★',
          color: sec.palette.accent,
        });
      }
    }
    this.cb.onSaveDirty();
  }

  /* ------------------------------ Fundo ------------------------------- */

  private applySector(index: number): void {
    this.secretSector = null;
    this.sectorIdx = clamp(index, 0, SECTORS.length - 1);
    this.sector = SECTORS[this.sectorIdx] as SectorDef;
    clearRockCache();
    this.buildBackground();
  }

  private applySecretSector(sec: SecretSectorDef): void {
    this.secretSector = sec;
    this.sectorIdx = 2;
    this.sector = sec;
    clearRockCache();
    this.buildBackground();
  }

  private buildBackground(): void {
    const seed = this.secretSector ? this.secretSector.id * 17 : 11 + this.sectorIdx * 31;
    this.nebula = buildNebula(this.width, this.height, this.sector.palette.nebula, seed);
    this.stars = Array.from({ length: 110 }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      z: rand(0.2, 1),
      tw: Math.random() * 6,
    }));
  }

  /* ---------------------------- Controle de run ----------------------- */

  public startAttract(): void {
    this.mode = 'attract';
    this.phase = 'attract';
    this.frozen = false;
    this.clearField();
    this.applySector(Math.floor(Math.random() * SECTORS.length));
    this.refreshStats();
    this.resetShip(true);
    this.spawnAsteroids(6);
    this.cb.onMusicChange('menu', 0);
  }

  public startCampaign(sector: number): void {
    this.mode = 'campaign';
    this.score = 0;
    this.nextExtraLife = 12000;
    this.beginSector(sector);
  }

  public beginSector(sector: number): void {
    this.mode = 'campaign';
    this.applySector(sector);
    this.refreshStats();
    this.clearField();
    this.lives = this.stats.startingLives;
    this.hull = this.hullMax;
    this.waveIdx = 0;
    this.resetShip(true);
    this.frozen = false;
    this.cb.onMusicChange('sector', sector);
    this.startCampaignWave();
  }

  public startExpedition(secretKey: string): void {
    const sec = SECRET_SECTORS.find((s) => s.key === secretKey);
    if (!sec) return;
    this.mode = 'expedition';
    this.score = 0;
    this.nextExtraLife = 12000;
    this.applySecretSector(sec);
    this.refreshStats();
    this.clearField();
    this.lives = 3;
    this.hull = this.hullMax;
    this.waveIdx = 0;
    this.resetShip(true);
    this.frozen = false;
    this.cb.onMusicChange('sector', 5 + SECRET_SECTORS.indexOf(sec));
    this.startExpeditionWave();
  }

  public startFree(): void {
    this.mode = 'free';
    this.score = 0;
    this.nextExtraLife = 12000;
    this.freeWave = 0;
    this.refreshStats();
    this.lives = 3;
    this.hull = this.hullMax;
    this.clearField();
    this.resetShip(true);
    this.frozen = false;
    this.nextFreeWave();
  }

  public beginBoss(): void {
    if (this.phase !== 'bossIntro') return;
    const id = this.currentBossId();
    if (!id) return;
    this.spawnBoss(id);
    this.phase = 'boss';
    this.frozen = false;
    this.synth.bossRoar();
    this.cb.onMusicChange('boss', this.sectorIdx);
  }

  public continueFree(): void {
    this.frozen = false;
    this.hull = Math.min(this.hullMax, this.hull + 2);
    this.nextFreeWave();
  }

  public quitToAttract(): void {
    this.paused = false;
    this.startAttract();
  }

  private currentBossId(): BossId | null {
    if (this.mode === 'campaign' || this.mode === 'expedition') return this.sector.boss;
    if (this.mode === 'free') return planFreeWave(this.freeWave).boss;
    return null;
  }

  private clearField(): void {
    this.shards = [];
    this.meteorIds.clear();
    this.enemies = [];
    this.mines = [];
    this.bullets = [];
    this.pickups = [];
    this.particles = [];
    this.popups = [];
    this.rings = [];
    this.spawnQueue = [];
    this.boss = null;
    this.activeEvent = null;
    this.pendingEventTimer = -1;
    this.pendingEventForceCore = null;
    this.powers = { triple: 0, rapid: 0, overdrive: 0 };
    this.shardFlash.clear();
    this.bannerTimer = 0;
  }

  private resetShip(shield: boolean): void {
    const s = this.ship;
    s.x = this.width / 2;
    s.y = this.mode === 'expedition' && this.secretSector?.modifier === 'gravity'
      ? this.height * 0.76
      : this.height / 2;
    s.vx = 0;
    s.vy = 0;
    s.angle = -Math.PI / 2;
    s.alive = true;
    s.respawnTimer = 0;
    s.shieldTime = shield ? 3.2 : 0;
    s.invulnTime = 0;
    s.fireCooldown = 0;
    s.thrusting = false;
    this.rebuildDrones();
  }

  /* ------------------------------- Ondas ------------------------------ */

  private startCampaignWave(): void {
    this.phase = 'wave';
    const spec = this.sector.waves[this.waveIdx];
    if (!spec) return;
    this.spawnWave(spec);
    this.scheduleWaveEvent();
    this.showBanner(`SETOR ${this.sector.id + 1} · ONDA ${this.waveIdx + 1}`);
  }

  private startExpeditionWave(): void {
    this.phase = 'wave';
    const spec = this.sector.waves[this.waveIdx];
    if (!spec) return;
    this.spawnWave(spec);
    this.scheduleWaveEvent();
    this.showBanner(`${this.sector.name.toUpperCase()} · ONDA ${this.waveIdx + 1}`);
  }

  private nextFreeWave(): void {
    this.freeWave += 1;
    if (this.freeWave >= 10) this.grantAchievement('free_survivor');
    const plan = planFreeWave(this.freeWave);
    this.applySector(plan.sectorIndex);
    this.refreshStats();
    if (this.freeWave > this.save.free.bestWave) {
      this.save.free.bestWave = this.freeWave;
      this.cb.onSaveDirty();
    }
    if (plan.boss) {
      this.phase = 'bossIntro';
      this.bossLoop = plan.bossLoop;
      this.frozen = true;
      this.cb.onBossIntro(plan.boss, 'free');
      return;
    }
    this.phase = 'wave';
    this.cb.onMusicChange('sector', plan.sectorIndex);
    this.spawnWave(plan.spec);
    this.scheduleWaveEvent();
    this.showBanner(`ONDA ${this.freeWave}`);
  }

  private spawnWave(spec: WaveSpec): void {
    this.spawnAsteroids(spec.asteroids);
    this.spawnQueue = [];
    const step = this.secretSector?.modifier === 'swarm' ? 0.28 : 0.5;
    let at = 0.7;
    for (const [kind, count] of Object.entries(spec.enemies) as [EnemyKind, number][]) {
      for (let i = 0; i < count; i++) {
        this.spawnQueue.push({ kind, at });
        at += step;
      }
    }
    this.spawnQueue.sort((a, b) => a.at - b.at);
    this.spawnClock = 0;
    this.synth.waveStart();
  }

  private scheduleWaveEvent(): void {
    this.pendingEventForceCore = null;
    this.pendingEventTimer = -1;
    if (this.activeEvent) return;

    // Nos setores 1-3 da campanha, a onda 2 traz a cápsula única com Núcleo de Arquivo se ainda não foi coletada.
    if (
      this.mode === 'campaign' &&
      this.sectorIdx <= 2 &&
      this.waveIdx === 1 &&
      !hasCampaignCoreSource(this.save, `derelict:${this.sectorIdx}`)
    ) {
      this.pendingEventForceCore = `derelict:${this.sectorIdx}`;
      this.pendingEventTimer = 3.2;
      return;
    }

    // Evita evento logo na primeiríssima onda de tutorial do Setor 1.
    if (this.mode === 'campaign' && this.sectorIdx === 0 && this.waveIdx === 0) return;

    if (Math.random() < 0.55) {
      this.pendingEventTimer = rand(3.5, 6.5);
    }
  }

  private triggerRandomEvent(forceCoreSource: string | null): void {
    if (this.activeEvent || this.phase !== 'wave') return;

    let kind: RandomEventKind = 'derelict';
    if (!forceCoreSource) {
      const pool: RandomEventKind[] = ['derelict', 'beacon', 'meteor_storm', 'anomaly'];
      // Prioriza levemente eventos que desbloqueiam setores ainda fechados.
      if (!this.save.unlockedSectors.includes('golden')) pool.push('derelict', 'derelict');
      if (!this.save.unlockedSectors.includes('hive')) pool.push('beacon', 'beacon');
      if (!this.save.unlockedSectors.includes('pulsar')) pool.push('meteor_storm', 'meteor_storm');
      kind = pool[Math.floor(Math.random() * pool.length)] ?? 'derelict';
    }

    const def = RANDOM_EVENTS[kind];
    let x = rand(120, this.width - 120);
    let y = rand(110, this.height - 110);
    let vx = 0;
    let vy = 0;
    let goal = 1;

    if (kind === 'derelict') {
      const fromLeft = Math.random() < 0.5;
      x = fromLeft ? 70 : this.width - 70;
      y = rand(110, this.height - 110);
      const ang = Math.atan2(this.height / 2 - y, this.width / 2 - x) + rand(-0.25, 0.25);
      vx = Math.cos(ang) * 24;
      vy = Math.sin(ang) * 24;
      goal = 2.4;
    } else if (kind === 'beacon') {
      for (let i = 0; i < 8; i++) {
        const cx = rand(140, this.width - 140);
        const cy = rand(130, this.height - 130);
        if (Math.hypot(cx - this.ship.x, cy - this.ship.y) > 150) {
          x = cx;
          y = cy;
          break;
        }
      }
      goal = 4.2;
    } else if (kind === 'meteor_storm') {
      goal = def.duration;
    } else if (kind === 'anomaly') {
      goal = 1;
    }

    this.activeEvent = {
      kind,
      x,
      y,
      vx,
      vy,
      ttl: def.duration,
      maxTtl: def.duration,
      progress: 0,
      goal,
      spawnTick: 0.5,
      failed: false,
      coreSourceId: forceCoreSource,
    };

    this.synth.eventAlert();
    this.showBanner(`EVENTO · ${def.name.toUpperCase()}`);
  }

  private updateEvent(dt: number): void {
    if (this.phase === 'wave' && this.pendingEventTimer > 0) {
      this.pendingEventTimer -= dt;
      if (this.pendingEventTimer <= 0) {
        const src = this.pendingEventForceCore;
        this.pendingEventForceCore = null;
        this.triggerRandomEvent(src);
      }
    }

    const ev = this.activeEvent;
    if (!ev) return;

    ev.ttl -= dt;
    const s = this.ship;

    if (ev.kind === 'derelict') {
      ev.x = wrapCoord(ev.x + ev.vx * dt, this.width, 40);
      ev.y = wrapCoord(ev.y + ev.vy * dt, this.height, 40);
      if (s.alive && Math.hypot(s.x - ev.x, s.y - ev.y) <= 84) {
        ev.progress += dt;
        if (Math.random() < dt * 12) {
          this.synth.tone(720 + ev.progress * 180, 0.03, 'sine', 0.025);
        }
        if (ev.progress >= ev.goal) {
          this.completeEvent(ev);
          return;
        }
      } else {
        ev.progress = Math.max(0, ev.progress - dt * 0.35);
      }
    } else if (ev.kind === 'beacon') {
      if (s.alive && Math.hypot(s.x - ev.x, s.y - ev.y) <= 100) {
        ev.progress += dt;
        if (Math.random() < dt * 10) {
          this.synth.tone(540 + ev.progress * 110, 0.03, 'triangle', 0.025);
        }
        if (ev.progress >= ev.goal) {
          this.completeEvent(ev);
          return;
        }
      }
    } else if (ev.kind === 'meteor_storm') {
      ev.progress = ev.maxTtl - Math.max(0, ev.ttl);
      ev.spawnTick -= dt;
      if (ev.spawnTick <= 0 && this.shards.length < 14) {
        ev.spawnTick = 1.3;
        const mx = rand(40, this.width - 40);
        const tier: ShardTier = Math.random() < 0.5 ? 'medium' : 'small';
        const meteor = createShard(this.uid++, mx, -18, tier, 1.25);
        const ang = Math.PI / 2 + rand(-0.45, 0.45);
        const spd = tier === 'small' ? 190 : 145;
        meteor.vx = Math.cos(ang) * spd;
        meteor.vy = Math.sin(ang) * spd;
        this.meteorIds.add(meteor.id);
        this.shards.push(meteor);
      }
      if (ev.ttl <= 0) {
        if (!ev.failed) this.completeEvent(ev);
        else this.activeEvent = null;
        return;
      }
    } else if (ev.kind === 'anomaly') {
      if (s.alive && Math.hypot(s.x - ev.x, s.y - ev.y) <= 40) {
        ev.progress = 1;
        this.completeEvent(ev);
        return;
      }
    }

    if (ev.ttl <= 0) {
      this.activeEvent = null;
    }
  }

  private completeEvent(ev: ActiveEvent): void {
    this.activeEvent = null;
    this.rings.push({
      x: ev.x,
      y: ev.y,
      r: 12,
      maxR: 260,
      life: 0.65,
      maxLife: 0.65,
      color: RANDOM_EVENTS[ev.kind].color,
    });
    this.burst(ev.x, ev.y, 24, true);

    if (ev.kind === 'derelict') {
      this.dropLoot(ev.x, ev.y, 45, 1);
      this.save.eventStats.derelicts += 1;
      this.popups.push({ x: ev.x, y: ev.y - 18, text: 'CAIXA-PRETA EXTRAÍDA!', life: 1.3 });
      if (ev.coreSourceId && claimCampaignCore(this.save, ev.coreSourceId)) {
        this.synth.corePickup();
        this.popups.push({ x: ev.x, y: ev.y - 36, text: '+1 NÚCLEO DE ARQUIVO ◈', life: 1.7 });
        this.cb.onToast({
          title: '+1 Núcleo de Arquivo ◈',
          subtitle: 'Recurso único recuperado! Use na aba Relíquias da loja.',
          badge: '◈',
          color: '#38BDF8',
        });
      } else {
        this.synth.powerup();
      }
      this.grantAchievement('first_salvage');
      if (this.save.eventStats.derelicts >= 3) {
        this.grantAchievement('salvager');
      }
    } else if (ev.kind === 'beacon') {
      this.dropLoot(ev.x, ev.y, 65, 1);
      this.ship.shieldTime = Math.max(this.ship.shieldTime, 6);
      this.powers.overdrive = Math.max(this.powers.overdrive, 8);
      this.save.eventStats.beacons += 1;
      this.popups.push({ x: ev.x, y: ev.y - 18, text: 'SINAL DECIFRADO!', life: 1.4 });
      this.synth.powerup();
      this.grantAchievement('signal_decoder');
    } else if (ev.kind === 'meteor_storm') {
      this.dropLoot(this.ship.x, this.ship.y, 80, 1);
      this.save.eventStats.storms += 1;
      this.popups.push({ x: this.ship.x, y: this.ship.y - 24, text: 'TORMENTA SUPERADA!', life: 1.4 });
      this.synth.powerup();
      this.grantAchievement('storm_rider');
    } else if (ev.kind === 'anomaly') {
      this.dropLoot(ev.x, ev.y, 55, 0.5);
      this.powers.rapid = Math.max(this.powers.rapid, 9);
      this.ship.shieldTime = Math.max(this.ship.shieldTime, 4.5);
      this.triggerNova();
      this.save.eventStats.anomalies += 1;
      this.popups.push({ x: ev.x, y: ev.y - 18, text: 'SOBRECARGA DE ALVORADA!', life: 1.4 });
      this.grantAchievement('void_walker');
    }
    this.cb.onSaveDirty();
  }

  private showBanner(text: string): void {
    this.bannerText = text;
    this.bannerTimer = 2.2;
  }

  private spawnAsteroids(count: number): void {
    const mult =
      this.mode === 'free'
        ? 1 + Math.min(0.65, this.freeWave * 0.032)
        : 1 + this.sectorIdx * 0.06;
    for (let i = 0; i < count; i++) {
      let x = Math.random() * this.width;
      let y = Math.random() * this.height;
      let guard = 0;
      while (Math.hypot(x - this.ship.x, y - this.ship.y) < 195 && guard++ < 30) {
        x = Math.random() * this.width;
        y = Math.random() * this.height;
      }
      this.shards.push(createShard(this.uid++, x, y, 'large', mult));
    }
  }

  private spawnEnemy(kind: EnemyKind, px?: number, py?: number): Enemy {
    const def = ENEMY_DEFS[kind];
    let x = px ?? 0;
    let y = py ?? 0;
    if (px === undefined || py === undefined) {
      const edge = Math.floor(Math.random() * 4);
      if (edge === 0) {
        x = rand(0, this.width);
        y = -20;
      } else if (edge === 1) {
        x = rand(0, this.width);
        y = this.height + 20;
      } else if (edge === 2) {
        x = -20;
        y = rand(0, this.height);
      } else {
        x = this.width + 20;
        y = rand(0, this.height);
      }
    }
    const hpScale =
      this.mode === 'free' ? 1 + this.freeWave * 0.045 : 1 + this.sectorIdx * 0.08;
    const hp = Math.max(1, Math.round(def.hp * hpScale));
    const e: Enemy = {
      id: this.uid++,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      hp,
      maxHp: hp,
      r: def.radius,
      heading: Math.atan2(this.ship.y - y, this.ship.x - x) + rand(-0.4, 0.4),
      t: Math.random() * 3,
      cd: rand(1.0, 2.2),
      flash: 0,
      fade: 1,
      aux: 0,
    };
    this.enemies.push(e);
    return e;
  }

  private spawnBoss(id: BossId): void {
    const def = BOSS_DEFS[id];
    const loopMult = this.mode === 'free' ? 1 + this.bossLoop * 0.35 : 1;
    const hp = Math.round(def.hp * loopMult);
    this.activeEvent = null;
    this.pendingEventTimer = -1;
    this.boss = {
      id,
      x: this.width / 2,
      y: -90,
      vx: 0,
      vy: 0,
      hp,
      maxHp: hp,
      r: def.radius,
      t: 0,
      flash: 0,
      intro: 2,
      phase: 0,
      state: 'move',
      stateT: 0,
      a: 2.2,
      b: 5.2,
      c: 6.5,
      spiral: 0,
      tx: this.width / 2,
      ty: this.height * 0.28,
      alpha: 1,
      loop: this.bossLoop,
      count: 0,
    };
    this.bullets = this.bullets.filter((b) => b.friendly);
  }

  /* ------------------------------ Update ------------------------------ */

  private update(dt: number): void {
    if (this.frozen) {
      this.updateEffects(dt);
      return;
    }
    const isAttract = this.mode === 'attract';
    const ctrl = isAttract
      ? computeAiControls(this.ship, this.shards, this.width, this.height)
      : this.keys;

    this.shake = Math.max(0, this.shake - dt * 24);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;
    for (const k of ['triple', 'rapid', 'overdrive'] as const) {
      if (this.powers[k] > 0) this.powers[k] = Math.max(0, this.powers[k] - dt);
    }

    this.updateShip(dt, ctrl, isAttract);
    this.updateDrones(dt);
    this.updateBullets(dt);
    this.updateShards(dt);
    for (const e of [...this.enemies]) this.updateEnemy(e, dt);
    this.updateMines(dt);
    if (this.boss) this.updateBoss(this.boss, dt);
    if (!isAttract) this.updateEvent(dt);
    this.collide(isAttract);
    this.updatePickups(dt);
    this.updateProgress(dt, isAttract);
    this.updateEffects(dt);

    this.hudTimer -= dt;
    if (this.hudTimer <= 0) {
      this.hudTimer = 0.09;
      this.cb.onHud(this.hud());
    }
  }

  private hud(): HudState {
    let waveLabel = '';
    if (this.mode === 'campaign' || this.mode === 'expedition') {
      waveLabel =
        this.boss || this.phase === 'bossIntro' || this.phase === 'bossDying'
          ? 'CHEFÃO'
          : `Onda ${this.waveIdx + 1}/${this.sector.waves.length}`;
    } else if (this.mode === 'free') {
      waveLabel = `Onda ${this.freeWave}`;
    }
    const powers: HudState['powers'] = [];
    for (const k of ['triple', 'rapid', 'overdrive'] as const) {
      if (this.powers[k] > 0) powers.push({ kind: k, left: this.powers[k] });
    }
    if (this.ship.shieldTime > 0.5 && this.mode !== 'attract') {
      powers.push({ kind: 'shield', left: this.ship.shieldTime });
    }

    let activeEvent: ActiveEventHud | null = null;
    if (this.activeEvent) {
      const ev = this.activeEvent;
      const def = RANDOM_EVENTS[ev.kind];
      activeEvent = {
        kind: ev.kind,
        name: def.name,
        instruction: def.instruction,
        color: def.color,
        progress: clamp(ev.progress / Math.max(0.01, ev.goal), 0, 1),
        timeLeft: Math.max(0, ev.ttl),
        hasCore: Boolean(ev.coreSourceId),
      };
    }

    return {
      mode: this.mode,
      score: this.score,
      credits: this.save.credits,
      cores: this.save.campaign.cores,
      showCores: this.mode === 'campaign',
      hull: this.hull,
      hullMax: this.hullMax,
      lives: this.lives,
      sectorName: this.mode === 'attract' ? '' : this.sector.name,
      waveLabel,
      repair: this.save.repair,
      nova: this.save.nova,
      hyperReady:
        this.ship.hyperspaceCooldown <= 0
          ? 1
          : 1 - this.ship.hyperspaceCooldown / this.stats.hyperCd,
      powers,
      activeEvent,
    };
  }

  private updateShip(dt: number, ctrl: OrbitControls, isAttract: boolean): void {
    const s = this.ship;
    if (!s.alive) {
      s.respawnTimer -= dt;
      if (s.respawnTimer <= 0) {
        if (isAttract) this.resetShip(true);
        else if (this.lives > 0 && this.phase !== 'over') {
          this.hull = this.hullMax;
          this.resetShip(true);
          this.bullets = this.bullets.filter((b) => b.friendly);
        }
      }
      return;
    }
    if (s.shieldTime > 0) s.shieldTime = Math.max(0, s.shieldTime - dt);
    if (s.invulnTime > 0) s.invulnTime = Math.max(0, s.invulnTime - dt);
    if (s.hyperspaceCooldown > 0) s.hyperspaceCooldown = Math.max(0, s.hyperspaceCooldown - dt);
    if (s.fireCooldown > 0) s.fireCooldown = Math.max(0, s.fireCooldown - dt);

    if (ctrl.left) s.angle -= 4.35 * dt;
    if (ctrl.right) s.angle += 4.35 * dt;
    s.thrusting = ctrl.thrust;
    if (ctrl.thrust) {
      s.vx += Math.cos(s.angle) * this.stats.accel * dt;
      s.vy += Math.sin(s.angle) * this.stats.accel * dt;
      if (!isAttract) {
        this.thrustTick -= dt;
        if (this.thrustTick <= 0) {
          this.synth.thrustTick();
          this.thrustTick = 0.075;
        }
      }
    }

    // Poço gravitacional do setor secreto Coração de Pulsar
    if (this.mode === 'expedition' && this.secretSector?.modifier === 'gravity') {
      const cx = this.width / 2;
      const cy = this.height / 2;
      const dx = cx - s.x;
      const dy = cy - s.y;
      const d = Math.max(50, Math.hypot(dx, dy));
      const pull = 78 * (180 / Math.max(120, d));
      s.vx += (dx / d) * pull * dt;
      s.vy += (dy / d) * pull * dt;
    }

    const spd = Math.hypot(s.vx, s.vy);
    if (spd > this.stats.maxSpeed) {
      s.vx = (s.vx / spd) * this.stats.maxSpeed;
      s.vy = (s.vy / spd) * this.stats.maxSpeed;
    }
    const drag = Math.pow(0.62, dt);
    s.vx *= drag;
    s.vy *= drag;
    s.x = wrapCoord(s.x + s.vx * dt, this.width, 16);
    s.y = wrapCoord(s.y + s.vy * dt, this.height, 16);
    this.camX -= s.vx * dt * 0.08;
    this.camY -= s.vy * dt * 0.08;

    if (ctrl.fire || (!isAttract && this.mouseFiring)) this.fire(isAttract);
    if (ctrl.hyperspace) {
      this.hyperspace(isAttract);
      this.keys.hyperspace = false;
    }
    if (isAttract && s.shieldTime < 1) s.shieldTime = 3;
  }

  private fire(isAttract: boolean): void {
    const s = this.ship;
    if (s.fireCooldown > 0 || !s.alive) return;
    const w = this.weapon;
    const dmgMul = this.stats.damage * (this.powers.overdrive > 0 ? 2 : 1);
    const rateMul = this.stats.rate * (this.powers.rapid > 0 ? 1.7 : 1);
    const spawn = (angleOff: number, lateral: number, dmg: number): void => {
      const a = s.angle + angleOff;
      const perp = s.angle + Math.PI / 2;
      const mx = s.x + Math.cos(s.angle) * (s.radius + 4) + Math.cos(perp) * lateral;
      const my = s.y + Math.sin(s.angle) * (s.radius + 4) + Math.sin(perp) * lateral;
      this.bullets.push({
        x: mx,
        y: my,
        px: mx - Math.cos(a) * 6,
        py: my - Math.sin(a) * 6,
        vx: s.vx * 0.3 + Math.cos(a) * w.speed,
        vy: s.vy * 0.3 + Math.sin(a) * w.speed,
        ttl: w.ttl,
        friendly: true,
        dmg,
        pierce: w.pierce,
        homing: w.homing,
        color: this.powers.overdrive > 0 ? '#F87171' : w.color,
        r: w.homing ? 5 : 3,
        hit: [],
      });
    };
    for (let i = 0; i < w.pellets; i++) {
      const off =
        w.pellets > 1 && w.spread > 0 ? -w.spread / 2 + (w.spread * i) / (w.pellets - 1) : 0;
      const lat = w.parallel > 0 ? (i - (w.pellets - 1) / 2) * w.parallel : 0;
      spawn(off, lat, w.damage * dmgMul);
    }
    if (this.powers.triple > 0) {
      spawn(-0.24, 0, w.damage * dmgMul * 0.7);
      spawn(0.24, 0, w.damage * dmgMul * 0.7);
    }
    s.vx -= Math.cos(s.angle) * 9;
    s.vy -= Math.sin(s.angle) * 9;
    s.fireCooldown = w.cooldown / rateMul;
    if (!isAttract) this.synth.laser();
  }

  private hyperspace(isAttract: boolean): void {
    const s = this.ship;
    if (s.hyperspaceCooldown > 0 || !s.alive) return;
    this.burst(s.x, s.y, 14, true);
    let bx = rand(60, this.width - 60);
    let by = rand(60, this.height - 60);
    for (let i = 0; i < 12; i++) {
      const cx = rand(60, this.width - 60);
      const cy = rand(60, this.height - 60);
      const safeShards = this.shards.every((sh) => Math.hypot(sh.x - cx, sh.y - cy) > sh.radius + 95);
      const safeEnemies = this.enemies.every((e) => Math.hypot(e.x - cx, e.y - cy) > 110);
      const safeBoss =
        !this.boss || Math.hypot(this.boss.x - cx, this.boss.y - cy) > this.boss.r + 110;
      if (safeShards && safeEnemies && safeBoss) {
        bx = cx;
        by = cy;
        break;
      }
    }
    s.x = bx;
    s.y = by;
    s.vx *= 0.25;
    s.vy *= 0.25;
    s.shieldTime = Math.max(s.shieldTime, this.stats.hyperShield);
    s.hyperspaceCooldown = Math.max(0.8, this.stats.hyperCd);
    this.burst(s.x, s.y, 14, true);
    if (!isAttract) this.synth.hyperspace();
  }

  public useRepair(): void {
    if (this.mode === 'attract' || !this.ship.alive) return;
    if (this.save.repair <= 0 || this.hull >= this.hullMax) {
      this.synth.deny();
      return;
    }
    this.save.repair -= 1;
    this.hull = Math.min(this.hullMax, this.hull + 2);
    this.popups.push({ x: this.ship.x, y: this.ship.y - 24, text: '+2 CASCO', life: 1.1 });
    this.synth.powerup();
    this.cb.onSaveDirty();
  }

  public useNova(): void {
    if (this.mode === 'attract' || !this.ship.alive) return;
    if (this.save.nova <= 0) {
      this.synth.deny();
      return;
    }
    this.save.nova -= 1;
    this.triggerNova();
    this.cb.onSaveDirty();
  }

  private triggerNova(): void {
    this.synth.nova();
    this.shake = 12;
    this.rings.push({
      x: this.ship.x,
      y: this.ship.y,
      r: 10,
      maxR: Math.hypot(this.width, this.height),
      life: 0.7,
      maxLife: 0.7,
      color: '#F472B6',
    });
    this.bullets = this.bullets.filter((b) => b.friendly);
    for (const e of [...this.enemies]) this.damageEnemy(e, 8);
    for (const m of [...this.mines]) this.destroyMine(m);
    for (const sh of [...this.shards]) {
      this.shards = this.shards.filter((x) => x.id !== sh.id);
      this.splitShard(sh, false);
    }
    if (this.boss && this.boss.intro <= 0) {
      this.damageBoss(this.boss, 12 + this.boss.maxHp * 0.045);
    }
  }

  /* ------------------------------ Drones ------------------------------ */

  private updateDrones(dt: number): void {
    const s = this.ship;
    const n = this.drones.length;
    this.drones.forEach((d, i) => {
      d.angle += dt * 2.2;
      const a = d.angle + (i / Math.max(1, n)) * Math.PI * 2;
      d.x = s.x + Math.cos(a) * 38;
      d.y = s.y + Math.sin(a) * 38;
      if (d.cd > 0) d.cd -= dt;
      if (d.id === 'sentinel' && d.cd <= 0 && s.alive && this.mode !== 'attract') {
        const t = this.nearestTarget(d.x, d.y, 420);
        if (t) {
          const ang = Math.atan2(t.y - d.y, t.x - d.x);
          this.bullets.push({
            x: d.x,
            y: d.y,
            px: d.x,
            py: d.y,
            vx: Math.cos(ang) * 530,
            vy: Math.sin(ang) * 530,
            ttl: 0.92,
            friendly: true,
            dmg: (0.65 + 0.3 * d.level) * this.stats.damage,
            pierce: 0,
            homing: false,
            color: '#38BDF8',
            r: 3,
            hit: [],
          });
          d.cd = 1.45 - d.level * 0.33;
          this.synth.tone(900, 0.04, 'square', 0.022);
        }
      }
    });
  }

  private nearestTarget(x: number, y: number, range: number): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bd = range;
    const consider = (tx: number, ty: number): void => {
      const d = Math.hypot(tx - x, ty - y);
      if (d < bd) {
        bd = d;
        best = { x: tx, y: ty };
      }
    };
    for (const e of this.enemies) if (e.fade > 0.6) consider(e.x, e.y);
    if (this.boss && this.boss.alpha > 0.6) consider(this.boss.x, this.boss.y);
    if (!best) for (const sh of this.shards) consider(sh.x, sh.y);
    return best;
  }

  /* ------------------------------ Projéteis --------------------------- */

  private enemyBullet(x: number, y: number, angle: number, speed: number, r = 4, ttl = 4.2): void {
    this.bullets.push({
      x,
      y,
      px: x,
      py: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      ttl,
      friendly: false,
      dmg: 1,
      pierce: 0,
      homing: false,
      color: '#FB7185',
      r,
      hit: [],
    });
  }

  private ring(x: number, y: number, n: number, speed: number, offset = 0): void {
    for (let i = 0; i < n; i++) this.enemyBullet(x, y, offset + (i / n) * Math.PI * 2, speed);
    this.synth.enemyShot();
  }

  private fan(x: number, y: number, n: number, spread: number, speed: number): void {
    const base = Math.atan2(this.ship.y - y, this.ship.x - x);
    for (let i = 0; i < n; i++) {
      const off = n === 1 ? 0 : -spread / 2 + (spread * i) / (n - 1);
      this.enemyBullet(x, y, base + off, speed);
    }
    this.synth.enemyShot();
  }

  private updateBullets(dt: number): void {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      if (!b) continue;
      if (b.homing) {
        const t = this.nearestTarget(b.x, b.y, 700);
        if (t) {
          const cur = Math.atan2(b.vy, b.vx);
          const want = Math.atan2(t.y - b.y, t.x - b.x);
          const na = cur + clamp(normalizeAngleDiff(want, cur), -4.2 * dt, 4.2 * dt);
          const sp = Math.hypot(b.vx, b.vy);
          b.vx = Math.cos(na) * sp;
          b.vy = Math.sin(na) * sp;
        }
      }
      b.px = b.x;
      b.py = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.ttl -= dt;
      const out = b.x < -20 || b.x > this.width + 20 || b.y < -20 || b.y > this.height + 20;
      if (b.friendly) {
        let wrapped = false;
        if (b.x < 0) {
          b.x += this.width;
          wrapped = true;
        } else if (b.x > this.width) {
          b.x -= this.width;
          wrapped = true;
        }
        if (b.y < 0) {
          b.y += this.height;
          wrapped = true;
        } else if (b.y > this.height) {
          b.y -= this.height;
          wrapped = true;
        }
        if (wrapped) {
          b.px = b.x;
          b.py = b.y;
        }
      }
      if (b.ttl <= 0 || (!b.friendly && out)) this.bullets.splice(i, 1);
    }
  }

  private updateShards(dt: number): void {
    for (const s of this.shards) {
      s.x = wrapCoord(s.x + s.vx * dt, this.width, s.radius);
      s.y = wrapCoord(s.y + s.vy * dt, this.height, s.radius);
      s.angle += s.spin * dt;
    }
    for (const [id, t] of this.shardFlash) {
      if (t - dt <= 0) this.shardFlash.delete(id);
      else this.shardFlash.set(id, t - dt);
    }
  }

  /* ------------------------------ Inimigos ---------------------------- */

  private updateEnemy(e: Enemy, dt: number): void {
    const s = this.ship;
    const def = ENEMY_DEFS[e.kind];
    const toShip = Math.atan2(s.y - e.y, s.x - e.x);
    const dist = Math.hypot(s.x - e.x, s.y - e.y);
    e.t += dt;
    e.cd -= dt;
    if (e.flash > 0) e.flash -= dt;
    const turn = (rate: number): void => {
      e.heading += clamp(normalizeAngleDiff(toShip, e.heading), -rate * dt, rate * dt);
    };
    let speed = def.speed;

    switch (e.kind) {
      case 'scout':
        turn(0.75);
        e.heading += Math.sin(e.t * 3) * 0.85 * dt;
        break;
      case 'hunter':
        turn(1.85);
        speed = def.speed * (dist > 250 ? 1.05 : 0.88);
        break;
      case 'shooter':
        if (e.t % 2.4 < dt) e.heading += rand(-1.2, 1.2);
        if (dist < 170) e.heading = toShip + Math.PI;
        if (e.cd <= 0 && s.alive) {
          this.fan(e.x, e.y, 1, 0, 200 + this.sectorIdx * 10);
          e.cd = rand(1.9, 2.6);
        }
        break;
      case 'minelayer':
        if (e.t % 3 < dt) e.heading += rand(-1, 1);
        if (e.cd <= 0 && this.mines.length < 7) {
          this.mines.push({ id: this.uid++, x: e.x, y: e.y, t: 0, flash: 0 });
          e.cd = 2.9;
        }
        break;
      case 'phantom': {
        if (e.aux === 0) {
          turn(0.85);
          e.fade = 1;
          if (e.cd <= 0) {
            e.aux = 1;
            e.cd = 0.45;
          }
        } else if (e.aux === 1) {
          e.fade = Math.max(0, e.cd / 0.45);
          if (e.cd <= 0) {
            const ang = rand(0, Math.PI * 2);
            const d = rand(220, 330);
            e.x = clamp(s.x + Math.cos(ang) * d, 40, this.width - 40);
            e.y = clamp(s.y + Math.sin(ang) * d, 40, this.height - 40);
            e.aux = 2;
            e.cd = 0.45;
          }
        } else {
          e.fade = 1 - Math.max(0, e.cd / 0.45);
          if (e.cd <= 0) {
            e.aux = 0;
            e.fade = 1;
            e.cd = rand(2.3, 3.2);
            this.fan(e.x, e.y, 3, 0.55, 205);
          }
        }
        if (e.aux !== 0) speed *= 0.2;
        break;
      }
    }
    e.vx = Math.cos(e.heading) * speed;
    e.vy = Math.sin(e.heading) * speed;
    e.x = wrapCoord(e.x + e.vx * dt, this.width, e.r);
    e.y = wrapCoord(e.y + e.vy * dt, this.height, e.r);
  }

  private updateMines(dt: number): void {
    for (const m of [...this.mines]) {
      m.t += dt;
      if (m.flash > 0) m.flash -= dt;
      if (m.t > 15) this.mines = this.mines.filter((x) => x.id !== m.id);
    }
  }

  private destroyMine(m: Mine): void {
    this.mines = this.mines.filter((x) => x.id !== m.id);
    this.burst(m.x, m.y, 10, false);
    this.synth.explosion('small');
    this.dropLoot(m.x, m.y, 2, 0.03);
  }

  /* ------------------------------ Chefões ----------------------------- */

  private updateBoss(b: Boss, dt: number): void {
    const s = this.ship;
    b.t += dt;
    if (b.flash > 0) b.flash -= dt;

    if (b.intro > 0) {
      b.intro -= dt;
      b.y += (b.ty - b.y) * Math.min(1, dt * 2.2);
      return;
    }
    const ratio = b.hp / b.maxHp;
    const phase = ratio > 0.66 ? 0 : ratio > 0.33 ? 1 : 2;
    if (phase !== b.phase) {
      b.phase = phase;
      b.flash = 0.4;
      this.bullets = this.bullets.filter((x) => x.friendly);
      this.rings.push({
        x: b.x,
        y: b.y,
        r: b.r,
        maxR: 400,
        life: 0.8,
        maxLife: 0.8,
        color: '#FFFFFF',
      });
      this.synth.bossRoar();
      this.shake = 10;
      b.state = 'move';
      b.stateT = 0;
    }
    b.a -= dt;
    b.b -= dt;
    b.c -= dt;
    b.stateT += dt;
    const ph = b.phase;
    const loopSpeed = 1 + b.loop * 0.12;

    switch (b.id) {
      case 'colosso': {
        if (b.state === 'move') {
          if (b.vx === 0 && b.vy === 0) {
            b.vx = 52;
            b.vy = 38;
          }
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.x < b.r || b.x > this.width - b.r) b.vx *= -1;
          if (b.y < b.r || b.y > this.height * 0.6) b.vy *= -1;
          if (b.a <= 0) {
            b.spiral += 0.3;
            this.ring(b.x, b.y, [8, 10, 12][ph] ?? 10, 155 * loopSpeed, b.spiral);
            b.a = [2.8, 2.2, 1.7][ph] ?? 2.2;
          }
          if (b.c <= 0) {
            if (this.shards.length < 7) {
              for (let i = 0; i < 2; i++) {
                this.shards.push(createShard(this.uid++, b.x, b.y, 'medium', 1.0));
              }
            }
            b.c = [7.5, 6.5, 5.5][ph] ?? 6.5;
          }
          if (ph >= 1 && b.b <= 0) {
            b.state = 'tele';
            b.stateT = 0;
          }
        } else if (b.state === 'tele') {
          b.tx = s.x;
          b.ty = s.y;
          b.flash = 0.1;
          if (b.stateT > 0.9) {
            b.state = 'charge';
            b.stateT = 0;
          }
        } else {
          const ang = Math.atan2(b.ty - b.y, b.tx - b.x);
          b.x = clamp(b.x + Math.cos(ang) * 360 * dt, b.r, this.width - b.r);
          b.y = clamp(b.y + Math.sin(ang) * 360 * dt, b.r, this.height - b.r);
          if (b.stateT > 0.9) {
            b.state = 'move';
            b.b = 5.5;
            b.vx = b.vx || 52;
            this.shake = 8;
            this.ring(b.x, b.y, 10, 170);
          }
        }
        break;
      }
      case 'ceifeira': {
        if (b.state === 'move') {
          const ang = b.t * 0.75;
          const tx = clamp(s.x + Math.cos(ang) * 265, b.r, this.width - b.r);
          const ty = clamp(s.y + Math.sin(ang) * 225, b.r, this.height - b.r);
          const d = Math.hypot(tx - b.x, ty - b.y) || 1;
          const sp = Math.min(165 * loopSpeed, d * 2);
          b.x += ((tx - b.x) / d) * sp * dt;
          b.y += ((ty - b.y) / d) * sp * dt;
          if (b.a <= 0) {
            this.fan(b.x, b.y, [3, 3, 5][ph] ?? 3, 0.55, 215 * loopSpeed);
            b.a = [1.7, 1.4, 1.05][ph] ?? 1.4;
          }
          if (ph >= 1 && b.c <= 0) {
            if (this.enemies.length < 4) {
              for (let i = 0; i < 2; i++) this.spawnEnemy('hunter', b.x, b.y);
            }
            b.c = 10;
          }
          if (b.b <= 0) {
            b.state = 'tele';
            b.stateT = 0;
            b.count = ph === 2 ? 2 : 1;
          }
        } else if (b.state === 'tele') {
          b.tx = s.x;
          b.ty = s.y;
          if (b.stateT > 0.85) {
            b.state = 'dash';
            b.stateT = 0;
          }
        } else {
          const ang = Math.atan2(b.ty - b.y, b.tx - b.x);
          b.x = clamp(b.x + Math.cos(ang) * 650 * dt, b.r, this.width - b.r);
          b.y = clamp(b.y + Math.sin(ang) * 650 * dt, b.r, this.height - b.r);
          if (b.stateT > 0.48) {
            b.count -= 1;
            this.fan(b.x, b.y, 4, 0.85, 220);
            if (b.count > 0) {
              b.state = 'tele';
              b.stateT = 0;
            } else {
              b.state = 'move';
              b.b = [5.4, 4.4, 3.6][ph] ?? 4.4;
            }
          }
        }
        break;
      }
      case 'sentinela': {
        const gx = this.width / 2 + Math.sin(b.t * 0.4) * this.width * 0.25;
        const gy = this.height * 0.3 + Math.cos(b.t * 0.3) * this.height * 0.1;
        b.x += (gx - b.x) * Math.min(1, dt * 1.2);
        b.y += (gy - b.y) * Math.min(1, dt * 1.2);
        if (b.state === 'move') {
          b.state = 'spiral';
          b.stateT = 0;
          b.a = 0;
        }
        if (b.state === 'spiral') {
          if (b.a <= 0) {
            const arms = [1, 2, 3][ph] ?? 1;
            b.spiral += 0.38;
            for (let i = 0; i < arms; i++) {
              this.enemyBullet(b.x, b.y, b.spiral + (i / arms) * Math.PI * 2, 175 * loopSpeed);
            }
            b.a = 0.135;
            if (Math.floor(b.t * 8) % 3 === 0) this.synth.tone(260, 0.03, 'square', 0.02);
          }
          if (b.stateT > 4.2) {
            b.state = 'rest';
            b.stateT = 0;
            b.count = 0;
          }
        } else {
          if (b.count === 0) {
            b.count = 1;
            this.fan(b.x, b.y, 3, 0.6, 225);
            if (ph >= 1 && this.mines.length < 5) {
              for (let i = 0; i < 2; i++) {
                this.mines.push({
                  id: this.uid++,
                  x: b.x + rand(-90, 90),
                  y: b.y + rand(60, 140),
                  t: 0,
                  flash: 0,
                });
              }
            }
          }
          if (b.stateT > 2.3) {
            b.state = 'spiral';
            b.stateT = 0;
          }
        }
        break;
      }
      case 'arquivista': {
        const interval = [3.2, 2.6, 2.1][ph] ?? 3;
        if (b.state === 'move') {
          b.x += Math.sin(b.t * 0.9) * 40 * dt;
          b.alpha = 1;
          if (b.stateT > interval) {
            b.state = 'out';
            b.stateT = 0;
          }
        } else if (b.state === 'out') {
          b.alpha = Math.max(0, 1 - b.stateT / 0.38);
          if (b.stateT >= 0.38) {
            let nx = rand(b.r, this.width - b.r);
            let ny = rand(b.r + 20, this.height * 0.55);
            for (let i = 0; i < 10 && Math.hypot(nx - s.x, ny - s.y) < 230; i++) {
              nx = rand(b.r, this.width - b.r);
              ny = rand(b.r + 20, this.height * 0.55);
            }
            b.x = nx;
            b.y = ny;
            b.state = 'in';
            b.stateT = 0;
          }
        } else {
          b.alpha = Math.min(1, b.stateT / 0.38);
          if (b.stateT >= 0.38) {
            b.alpha = 1;
            b.count += 1;
            if (ph === 0) this.fan(b.x, b.y, 4, 0.85, 210 * loopSpeed);
            else if (ph === 1) {
              this.fan(b.x, b.y, 6, 1.15, 215 * loopSpeed);
              if (b.count % 2 === 0 && this.enemies.length < 3) {
                this.spawnEnemy('phantom', b.x + 60, b.y);
                this.spawnEnemy('phantom', b.x - 60, b.y);
              }
            } else {
              this.ring(b.x, b.y, 14, 175 * loopSpeed, rand(0, 1));
              this.fan(b.x, b.y, 4, 0.75, 230 * loopSpeed);
            }
            b.state = 'move';
            b.stateT = 0;
          }
        }
        break;
      }
      case 'alvorada': {
        const gx = this.width / 2 + Math.sin(b.t * 0.5) * this.width * 0.22;
        const gy = this.height * 0.3 + Math.sin(b.t * 0.7) * this.height * 0.08;
        if (b.state !== 'dash' && b.state !== 'tele') {
          b.x += (gx - b.x) * Math.min(1, dt * 1.5);
          b.y += (gy - b.y) * Math.min(1, dt * 1.5);
        }
        if (ph === 2) {
          const dx = b.x - s.x;
          const dy = b.y - s.y;
          const d = Math.hypot(dx, dy) || 1;
          s.vx += (dx / d) * 68 * dt;
          s.vy += (dy / d) * 68 * dt;
        }
        if (b.a <= 0) {
          b.spiral += 0.48;
          this.ring(b.x, b.y, [12, 14, 16][ph] ?? 12, 168 * loopSpeed, b.spiral);
          if (ph >= 1) this.fan(b.x, b.y, 3, 0.5, 230 * loopSpeed);
          b.a = [2.4, 1.9, 1.5][ph] ?? 2;
        }
        if (ph >= 1) {
          if (b.state === 'move' && b.b <= 0) {
            b.state = 'tele';
            b.stateT = 0;
          }
          if (b.state === 'tele') {
            b.tx = s.x;
            b.ty = s.y;
            if (b.stateT > 0.85) {
              b.state = 'dash';
              b.stateT = 0;
            }
          } else if (b.state === 'dash') {
            const ang = Math.atan2(b.ty - b.y, b.tx - b.x);
            b.x = clamp(b.x + Math.cos(ang) * 640 * dt, b.r, this.width - b.r);
            b.y = clamp(b.y + Math.sin(ang) * 640 * dt, b.r, this.height - b.r);
            if (b.stateT > 0.5) {
              b.state = 'move';
              b.b = ph === 2 ? 4.2 : 6.5;
              this.ring(b.x, b.y, 12, 180, rand(0, 1));
            }
          }
          if (b.c <= 0) {
            if (this.enemies.length < 3) {
              this.spawnEnemy('phantom', b.x + 80, b.y);
              if (ph === 2) this.spawnEnemy('hunter', b.x - 80, b.y);
            }
            b.c = ph === 2 ? 8.5 : 11;
          }
        }
        break;
      }
    }
    b.x = clamp(b.x, b.r * 0.5, this.width - b.r * 0.5);
    b.y = clamp(b.y, b.r * 0.5, this.height - b.r * 0.5);
  }

  /* ------------------------------ Colisões ---------------------------- */

  private damageEnemy(e: Enemy, dmg: number): void {
    e.hp -= dmg;
    e.flash = 0.08;
    if (e.hp > 0) {
      this.synth.tone(240, 0.04, 'square', 0.03);
      return;
    }
    this.enemies = this.enemies.filter((x) => x.id !== e.id);
    const def = ENEMY_DEFS[e.kind];
    this.addScore(def.points, e.x, e.y);
    this.burst(e.x, e.y, 16, false);
    this.shake = Math.min(12, this.shake + 3);
    this.synth.explosion('medium');
    this.save.kills += 1;
    this.dropLoot(e.x, e.y, def.credits, this.stats.luck * 1.3);
  }

  private damageBoss(b: Boss, dmg: number): void {
    if (b.intro > 0 || b.alpha < 0.6 || this.phase !== 'boss') return;
    b.hp -= dmg;
    b.flash = 0.07;
    if (b.hp > 0) return;
    b.hp = 0;
    this.phase = 'bossDying';
    this.phaseTimer = 2.8;
    this.bullets = this.bullets.filter((x) => x.friendly);
    this.enemies = [];
    this.mines = [];
    this.synth.bossDeath();
    const def = BOSS_DEFS[b.id];
    this.addScore(def.points, b.x, b.y);
    if (!this.save.bosses.includes(b.id)) this.save.bosses.push(b.id);
    if (b.id === 'colosso') this.grantAchievement('first_boss');
  }

  private addScore(points: number, x: number, y: number): void {
    if (this.mode === 'attract') return;
    this.score += points;
    this.popups.push({ x, y, text: `+${points}`, life: 0.75 });
    if (this.score >= this.nextExtraLife) {
      this.lives = Math.min(6, this.lives + 1);
      this.nextExtraLife += 12000;
      this.synth.extraLife();
      this.popups.push({ x: this.ship.x, y: this.ship.y - 24, text: '+1 NAVE', life: 1.3 });
    }
  }

  private dropLoot(x: number, y: number, credits: number, powerChance: number): void {
    if (this.mode === 'attract') return;
    let total = Math.round(credits * this.stats.creditMult);
    const coins = Math.min(10, Math.max(1, total));
    for (let i = 0; i < coins && total > 0; i++) {
      const value = i === coins - 1 ? total : Math.max(1, Math.floor(total / (coins - i)));
      total -= value;
      const a = rand(0, Math.PI * 2);
      const sp = rand(30, 120);
      this.pickups.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        kind: 'credit',
        value,
        ttl: 17,
      });
    }
    if (Math.random() < powerChance) this.dropPower(x, y);
  }

  private dropPower(x: number, y: number): void {
    const total = POWER_WEIGHTS.reduce((a, [, w]) => a + w, 0);
    let roll = Math.random() * total;
    let kind: PowerKind = 'triple';
    for (const [k, w] of POWER_WEIGHTS) {
      roll -= w;
      if (roll <= 0) {
        kind = k;
        break;
      }
    }
    this.pickups.push({ x, y, vx: rand(-38, 38), vy: rand(-38, 38), kind, value: 0, ttl: 15 });
  }

  private splitShard(shard: OrbitShard, silent: boolean): void {
    const wasMeteor = this.meteorIds.delete(shard.id);
    const pts = getShardPoints(shard.tier);
    if (!silent) {
      this.addScore(pts, shard.x, shard.y);
      this.synth.explosion(shard.tier);
      const baseCred = wasMeteor
        ? 4
        : shard.tier === 'small'
          ? Math.random() < 0.55
            ? 1
            : 0
          : shard.tier === 'medium'
            ? 1
            : 2;
      this.dropLoot(shard.x, shard.y, baseCred, wasMeteor ? 0.08 : 0.03);
    }
    this.shake = Math.min(
      12,
      this.shake + (shard.tier === 'large' ? 5 : shard.tier === 'medium' ? 3 : 1.5),
    );
    this.burst(
      shard.x,
      shard.y,
      shard.tier === 'large' ? 18 : shard.tier === 'medium' ? 12 : 8,
      shard.tier === 'small' || wasMeteor,
    );
    if (wasMeteor) return; // Meteoros da tormenta se estilhaçam direto em ouro.

    const next: ShardTier | null =
      shard.tier === 'large' ? 'medium' : shard.tier === 'medium' ? 'small' : null;
    if (next) {
      const mult = 1 + Math.min(0.7, this.sectorIdx * 0.08);
      this.shards.push(createShard(this.uid++, shard.x, shard.y, next, mult));
      this.shards.push(createShard(this.uid++, shard.x, shard.y, next, mult));
    }
  }

  private collide(isAttract: boolean): void {
    const s = this.ship;

    for (let bi = this.bullets.length - 1; bi >= 0; bi--) {
      const b = this.bullets[bi];
      if (!b || !b.friendly) continue;
      let consumed = false;
      const tryHit = (id: number, hitFn: () => void): boolean => {
        if (b.hit.includes(id)) return false;
        b.hit.push(id);
        hitFn();
        if (b.pierce > 0) {
          b.pierce -= 1;
          return false;
        }
        consumed = true;
        return true;
      };

      for (const sh of [...this.shards]) {
        if (consumed) break;
        if (segmentIntersectsCircle(b.px, b.py, b.x, b.y, sh.x, sh.y, sh.radius * 0.96)) {
          tryHit(sh.id, () => {
            this.shards = this.shards.filter((x) => x.id !== sh.id);
            this.splitShard(sh, isAttract);
          });
        }
      }
      for (const e of [...this.enemies]) {
        if (consumed) break;
        if (e.fade < 0.6) continue;
        if (segmentIntersectsCircle(b.px, b.py, b.x, b.y, e.x, e.y, e.r + b.r)) {
          tryHit(e.id, () => this.damageEnemy(e, b.dmg));
        }
      }
      for (const m of [...this.mines]) {
        if (consumed) break;
        if (segmentIntersectsCircle(b.px, b.py, b.x, b.y, m.x, m.y, 12)) {
          tryHit(m.id, () => this.destroyMine(m));
        }
      }
      if (!consumed && this.boss && this.boss.alpha >= 0.6) {
        const bs = this.boss;
        if (segmentIntersectsCircle(b.px, b.py, b.x, b.y, bs.x, bs.y, bs.r * 0.9)) {
          tryHit(-1, () => {
            this.damageBoss(bs, b.dmg);
            this.burst(b.x, b.y, 3, true);
          });
        }
      }
      if (consumed) this.bullets.splice(bi, 1);
    }

    if (!s.alive || isAttract) {
      if (isAttract && s.alive) this.attractShipCollide();
      return;
    }

    for (let bi = this.bullets.length - 1; bi >= 0; bi--) {
      const b = this.bullets[bi];
      if (!b || b.friendly) continue;
      let blocked = false;
      for (const d of this.drones) {
        if (d.id !== 'aegis' || d.cd > 0) continue;
        if (Math.hypot(b.x - d.x, b.y - d.y) < 16) {
          d.cd = 4.8 - d.level * 1.3;
          this.burst(b.x, b.y, 6, true);
          this.synth.shieldHit();
          blocked = true;
          break;
        }
      }
      if (blocked) {
        this.bullets.splice(bi, 1);
        continue;
      }
      if (Math.hypot(b.x - s.x, b.y - s.y) < s.radius * 0.78 + b.r) {
        this.bullets.splice(bi, 1);
        this.hitShip(1, b.x, b.y);
        if (!s.alive) return;
      }
    }

    for (const sh of [...this.shards]) {
      const dist = Math.hypot(sh.x - s.x, sh.y - s.y);
      const hitR = (s.shieldTime > 0 ? s.radius + 9 : s.radius * 0.8) + sh.radius * 0.84;
      if (dist < hitR) {
        if (s.shieldTime > 0) {
          this.shieldBounce(sh.x, sh.y, dist);
          this.shards = this.shards.filter((x) => x.id !== sh.id);
          this.splitShard(sh, false);
        } else if (s.invulnTime <= 0) {
          this.shards = this.shards.filter((x) => x.id !== sh.id);
          this.splitShard(sh, false);
          this.hitShip(1, sh.x, sh.y);
        }
        if (!s.alive) return;
      }
    }

    for (const e of [...this.enemies]) {
      if (e.fade < 0.6) continue;
      const dist = Math.hypot(e.x - s.x, e.y - s.y);
      if (dist < e.r + s.radius * 0.78) {
        if (s.shieldTime > 0) {
          this.shieldBounce(e.x, e.y, dist);
          this.damageEnemy(e, 2);
        } else if (s.invulnTime <= 0) {
          this.damageEnemy(e, 2);
          this.hitShip(1, e.x, e.y);
        }
        if (!s.alive) return;
      }
    }

    for (const m of [...this.mines]) {
      if (m.t < 1.0) continue;
      if (Math.hypot(m.x - s.x, m.y - s.y) < 21 + s.radius * 0.6) {
        this.destroyMine(m);
        if (s.shieldTime > 0) s.shieldTime = Math.max(0, s.shieldTime - 1.2);
        else this.hitShip(1, m.x, m.y);
        if (!s.alive) return;
      }
    }

    const bs = this.boss;
    if (bs && bs.alpha > 0.6 && this.phase === 'boss' && bs.intro <= 0) {
      const dist = Math.hypot(bs.x - s.x, bs.y - s.y);
      if (dist < bs.r * 0.84 + s.radius * 0.78) {
        if (s.shieldTime > 0) this.shieldBounce(bs.x, bs.y, dist, 1.6);
        else if (s.invulnTime <= 0) this.hitShip(1, bs.x, bs.y);
      }
    }
  }

  private attractShipCollide(): void {
    const s = this.ship;
    for (const sh of [...this.shards]) {
      const dist = Math.hypot(sh.x - s.x, sh.y - s.y);
      if (dist < s.radius + 9 + sh.radius * 0.85) {
        this.shieldBounce(sh.x, sh.y, dist);
        this.shards = this.shards.filter((x) => x.id !== sh.id);
        this.splitShard(sh, true);
      }
    }
  }

  private shieldBounce(ox: number, oy: number, dist: number, force = 1): void {
    const s = this.ship;
    const nx = (ox - s.x) / (dist || 1);
    const ny = (oy - s.y) / (dist || 1);
    s.vx -= nx * 150 * force;
    s.vy -= ny * 150 * force;
    s.shieldTime = Math.max(0, s.shieldTime - 1.0);
    this.synth.shieldHit();
  }

  private hitShip(dmg: number, fromX: number, fromY: number): void {
    const s = this.ship;
    if (!s.alive || s.invulnTime > 0) return;
    if (s.shieldTime > 0) {
      s.shieldTime = Math.max(0, s.shieldTime - 0.6);
      this.burst(fromX, fromY, 5, true);
      this.synth.shieldHit();
      return;
    }
    this.hull -= dmg;
    s.invulnTime = 1.45;
    this.hurtFlash = 0.25;
    this.shake = 11;
    this.synth.hurt();
    const a = Math.atan2(s.y - fromY, s.x - fromX);
    s.vx += Math.cos(a) * 160;
    s.vy += Math.sin(a) * 160;
    this.burst(s.x, s.y, 12, true);
    if (this.hull <= 0) this.killShip();
  }

  private killShip(): void {
    const s = this.ship;
    if (this.activeEvent?.kind === 'meteor_storm') {
      this.activeEvent.failed = true;
    }
    this.burst(s.x, s.y, 30, true);
    this.shake = 14;
    s.alive = false;
    s.thrusting = false;
    this.lives -= 1;
    this.synth.explosion('large');
    if (this.lives <= 0) {
      this.phase = 'over';
      this.frozen = true;
      const label =
        this.mode === 'free'
          ? `Onda ${this.freeWave}`
          : this.mode === 'expedition'
            ? this.sector.name
            : `Setor ${this.sectorIdx + 1}`;
      this.cb.onMusicChange('menu', 0);
      this.cb.onGameOver({
        score: this.score,
        wave: this.mode === 'free' ? this.freeWave : this.sectorIdx + 1,
        mode: this.mode,
        label,
      });
      this.cb.onSaveDirty();
    } else {
      s.respawnTimer = 1.6;
    }
  }

  /* ------------------------------ Pickups ----------------------------- */

  private updatePickups(dt: number): void {
    const s = this.ship;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      if (!p) continue;
      p.ttl -= dt;
      const dx = s.x - p.x;
      const dy = s.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (s.alive && d < this.stats.magnet * (p.kind === 'credit' ? 1 : 0.75)) {
        const pull = 440 * (1 - d / (this.stats.magnet + 1)) + 130;
        p.vx += (dx / d) * pull * dt * 4;
        p.vy += (dy / d) * pull * dt * 4;
      }
      p.vx *= Math.pow(0.5, dt);
      p.vy *= Math.pow(0.5, dt);
      p.x = wrapCoord(p.x + p.vx * dt, this.width, 8);
      p.y = wrapCoord(p.y + p.vy * dt, this.height, 8);
      if (s.alive && d < s.radius + 14) {
        this.collectPickup(p);
        this.pickups.splice(i, 1);
      } else if (p.ttl <= 0) {
        this.pickups.splice(i, 1);
      }
    }
  }

  private collectPickup(p: Pickup): void {
    if (p.kind === 'credit') {
      this.save.credits += p.value;
      this.synth.coin();
      this.popups.push({ x: p.x, y: p.y, text: `+${p.value}¢`, life: 0.6 });
      this.cb.onSaveDirty();
      return;
    }
    const def = POWER_DEFS[p.kind];
    this.synth.powerup();
    this.popups.push({ x: p.x, y: p.y - 10, text: def.name.toUpperCase(), life: 1.2 });
    switch (p.kind) {
      case 'triple':
      case 'rapid':
      case 'overdrive':
        this.powers[p.kind] = def.duration;
        break;
      case 'shield':
        this.ship.shieldTime = Math.max(this.ship.shieldTime, def.duration);
        break;
      case 'repair':
        this.hull = Math.min(this.hullMax, this.hull + 1);
        break;
      case 'nova':
        this.triggerNova();
        break;
    }
  }

  /* ------------------------------ Progresso --------------------------- */

  private updateProgress(dt: number, isAttract: boolean): void {
    if (isAttract) {
      if (this.shards.length === 0) this.spawnAsteroids(6);
      return;
    }
    if (this.phase === 'wave') {
      this.spawnClock += dt;
      while (this.spawnQueue.length > 0 && (this.spawnQueue[0]?.at ?? Infinity) <= this.spawnClock) {
        const next = this.spawnQueue.shift();
        if (next) this.spawnEnemy(next.kind);
      }
      if (this.spawnQueue.length === 0 && this.shards.length === 0 && this.enemies.length === 0) {
        this.waveCleared();
      }
    } else if (this.phase === 'bossDying') {
      this.phaseTimer -= dt;
      const b = this.boss;
      if (b) {
        if (Math.random() < dt * 14) {
          this.burst(b.x + rand(-b.r, b.r), b.y + rand(-b.r, b.r), 10, Math.random() < 0.5);
          this.synth.explosion('medium');
        }
        this.shake = 6;
      }
      if (this.phaseTimer <= 0 && b) this.finishBoss(b);
    }
  }

  private waveCleared(): void {
    this.hull = Math.min(this.hullMax, this.hull + this.stats.waveHeal);
    this.ship.shieldTime = Math.max(this.ship.shieldTime, 1.5);

    if (this.mode === 'campaign' || this.mode === 'expedition') {
      this.waveIdx += 1;
      if (this.waveIdx < this.sector.waves.length) {
        this.dropPower(this.ship.x + rand(-60, 60), this.ship.y + rand(-60, -20));
        if (this.mode === 'campaign') this.startCampaignWave();
        else this.startExpeditionWave();
      } else {
        this.phase = 'bossIntro';
        this.frozen = true;
        this.cb.onBossIntro(this.sector.boss, this.mode);
      }
    } else {
      this.dropPower(this.ship.x + rand(-60, 60), this.ship.y + rand(-60, -20));
      this.nextFreeWave();
    }
  }

  private finishBoss(b: Boss): void {
    const def = BOSS_DEFS[b.id];
    this.rings.push({ x: b.x, y: b.y, r: 10, maxR: 600, life: 1, maxLife: 1, color: '#FFFFFF' });
    this.burst(b.x, b.y, 60, true);
    this.dropLoot(b.x, b.y, def.credits * (1 + b.loop * 0.3), 1);
    this.dropPower(b.x + 30, b.y);
    this.dropPower(b.x - 30, b.y);

    // Na campanha, os chefões dos setores 1-4 concedem 1 Núcleo de Arquivo não renovável.
    if (this.mode === 'campaign' && this.sectorIdx < 4) {
      if (claimCampaignCore(this.save, `boss:${this.sectorIdx}`)) {
        this.synth.corePickup();
        this.popups.push({ x: b.x, y: b.y - 26, text: '+1 NÚCLEO DE ARQUIVO ◈', life: 2.0 });
        this.cb.onToast({
          title: '+1 Núcleo de Arquivo ◈',
          subtitle: `Fragmento extraído de ${def.name} (não renovável).`,
          badge: '◈',
          color: '#38BDF8',
        });
      }
    }

    this.boss = null;
    this.phase = 'cleared';
    this.cb.onSaveDirty();

    window.setTimeout(() => {
      if (this.phase !== 'cleared') return;
      this.frozen = true;
      if (this.mode === 'campaign') {
        this.cb.onSectorClear(this.sectorIdx);
      } else if (this.mode === 'expedition' && this.secretSector) {
        const sec = this.secretSector;
        this.save.credits += sec.reward;
        if (!this.save.clearedSectors.includes(sec.key)) {
          this.save.clearedSectors.push(sec.key);
        }
        this.grantAchievement('secret_conqueror');
        this.cb.onSaveDirty();
        this.cb.onExpeditionClear(sec, sec.reward);
      } else {
        this.cb.onFreeBossCleared(this.freeWave);
      }
    }, 3200);
  }

  /* ------------------------------ Efeitos ----------------------------- */

  private burst(x: number, y: number, count: number, accent: boolean): void {
    for (let i = 0; i < count; i++) {
      const dir = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 190;
      const maxLife = 0.28 + Math.random() * 0.45;
      this.particles.push({
        x,
        y,
        vx: Math.cos(dir) * spd,
        vy: Math.sin(dir) * spd,
        life: maxLife,
        maxLife,
        accent: accent || Math.random() < 0.35,
        length: 3 + Math.random() * 3,
        angle: dir,
      });
    }
    if (this.particles.length > 600) this.particles.splice(0, this.particles.length - 600);
  }

  private updateEffects(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      if (!p) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      if (!pop) continue;
      pop.y -= 28 * dt;
      pop.life -= dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      if (!r) continue;
      r.life -= dt;
      r.r += (((r.maxR - r.r) * dt) / Math.max(0.05, r.life + 0.2)) * 1.2;
      if (r.life <= 0) this.rings.splice(i, 1);
    }
    this.shake = Math.max(0, this.shake - dt * 4);
  }

  /* ------------------------------ Render ------------------------------ */

  private render(): void {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    const W = this.width;
    const H = this.height;
    const pal = this.sector.palette;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, W, H);
    if (this.nebula) {
      const ox = (((this.camX * 0.3) % W) + W) % W;
      const oy = (((this.camY * 0.3) % H) + H) % H;
      for (const dx of [-W, 0]) {
        for (const dy of [-H, 0]) {
          ctx.drawImage(this.nebula, Math.round(ox + dx), Math.round(oy + dy));
        }
      }
    }
    const now = performance.now() / 1000;
    ctx.fillStyle = pal.star;
    for (const st of this.stars) {
      const x = (((st.x + this.camX * st.z) % W) + W) % W;
      const y = (((st.y + this.camY * st.z) % H) + H) % H;
      ctx.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * 2 + st.tw)) * st.z;
      const size = st.z > 0.7 ? 3 : 2;
      ctx.fillRect(Math.round(x), Math.round(y), size, size);
    }
    ctx.globalAlpha = 1;

    ctx.save();
    if (this.shake > 0.2) {
      ctx.translate(
        (Math.random() - 0.5) * this.shake * 1.6,
        (Math.random() - 0.5) * this.shake * 1.6,
      );
    }

    // Estrela Pulsar central no setor Coração de Pulsar
    if (this.mode === 'expedition' && this.secretSector?.modifier === 'gravity') {
      this.renderPulsarCore(ctx, now);
    }

    for (const r of this.rings) {
      ctx.globalAlpha = Math.max(0, r.life / r.maxLife) * 0.8;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    if (this.activeEvent) this.renderActiveEvent(ctx, this.activeEvent, now);

    this.renderPickups(ctx, now);
    for (const sh of this.shards) {
      const flash = this.shardFlash.has(sh.id);
      const colors: [string, string, string] = this.meteorIds.has(sh.id)
        ? ['#92400E', '#F59E0B', '#FEF3C7']
        : pal.rock;
      drawSprite(
        ctx,
        getRockSprite(sh.id, sh.radius, sh.vertices, colors, flash),
        sh.x,
        sh.y,
        ROCK_CELL,
        sh.angle,
      );
    }
    for (const m of this.mines) {
      const armed = m.t >= 1.0;
      drawSprite(
        ctx,
        getSprite('mine'),
        m.x,
        m.y,
        3,
        m.t * 1.5,
        armed ? 1 : 0.5 + 0.5 * Math.sin(m.t * 20),
      );
      if (armed && Math.floor(m.t * 3) % 2 === 0) {
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(Math.round(m.x) - 2, Math.round(m.y) - 2, 4, 4);
      }
    }
    for (const e of this.enemies) {
      const sprite = getSprite(e.kind, e.flash > 0);
      const angle = e.kind === 'shooter' || e.kind === 'minelayer' ? 0 : e.heading;
      drawSprite(
        ctx,
        sprite,
        e.x,
        e.y,
        3,
        angle,
        e.kind === 'phantom' ? 0.15 + 0.85 * e.fade : 1,
      );
      if (e.maxHp > 3 && e.hp < e.maxHp) {
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(Math.round(e.x) - 14, Math.round(e.y) - e.r - 8, 28, 3);
        ctx.fillStyle = '#F87171';
        ctx.fillRect(
          Math.round(e.x) - 14,
          Math.round(e.y) - e.r - 8,
          Math.round(28 * (e.hp / e.maxHp)),
          3,
        );
      }
    }
    if (this.boss) this.renderBoss(ctx, this.boss);
    this.renderBullets(ctx);
    this.renderShip(ctx);

    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.accent ? pal.accent : '#F4F6FF';
      const sz = alpha > 0.5 ? 4 : 3;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), sz, sz);
    }
    ctx.globalAlpha = 1;

    ctx.font = '700 12px "JetBrains Mono Variable", monospace';
    ctx.textAlign = 'center';
    for (const pop of this.popups) {
      ctx.fillStyle = `rgba(250, 250, 255, ${Math.min(1, pop.life * 1.4)})`;
      ctx.fillText(pop.text, Math.round(pop.x), Math.round(pop.y));
    }
    ctx.restore();

    if (this.hurtFlash > 0) {
      ctx.fillStyle = `rgba(248, 113, 113, ${this.hurtFlash * 0.9})`;
      ctx.fillRect(0, 0, W, 6);
      ctx.fillRect(0, H - 6, W, 6);
      ctx.fillRect(0, 0, 6, H);
      ctx.fillRect(W - 6, 0, 6, H);
    }
    this.renderOverlayText(ctx);
  }

  private renderPulsarCore(ctx: CanvasRenderingContext2D, now: number): void {
    const cx = this.width / 2;
    const cy = this.height / 2;
    for (let i = 1; i <= 3; i++) {
      const r = 36 * i + ((now * 28) % 36);
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.22 - i * 0.05})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawSprite(ctx, getSprite('core'), cx, cy, 4, now * 1.6, 0.85);
  }

  private renderActiveEvent(ctx: CanvasRenderingContext2D, ev: ActiveEvent, now: number): void {
    const def = RANDOM_EVENTS[ev.kind];
    if (ev.kind === 'meteor_storm') return;

    const pulse = 0.45 + 0.3 * Math.sin(now * 5);
    const radius = ev.kind === 'derelict' ? 84 : ev.kind === 'beacon' ? 100 : 38;

    ctx.save();
    ctx.strokeStyle = def.color;
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(ev.x, ev.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    if (ev.kind === 'derelict') {
      drawSprite(ctx, getSprite('derelict'), ev.x, ev.y, 3, now * 0.6);
      if (ev.coreSourceId) {
        drawSprite(ctx, getSprite('core'), ev.x, ev.y - 24, 2, now * 2);
      }
    } else if (ev.kind === 'beacon') {
      drawSprite(ctx, getSprite('beacon'), ev.x, ev.y, 3, 0);
    } else if (ev.kind === 'anomaly') {
      drawSprite(ctx, getSprite('anomaly'), ev.x, ev.y, 4, -now * 2.5);
    }

    if (ev.goal > 1) {
      const ratio = clamp(ev.progress / ev.goal, 0, 1);
      const bw = 54;
      const bx = Math.round(ev.x - bw / 2);
      const by = Math.round(ev.y + 26);
      ctx.fillStyle = '#0B0D1A';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
      ctx.fillStyle = def.color;
      ctx.fillRect(bx, by, Math.round(bw * ratio), 5);
    }
    ctx.restore();
  }

  private renderPickups(ctx: CanvasRenderingContext2D, now: number): void {
    for (const p of this.pickups) {
      if (p.ttl < 3 && Math.floor(now * 8) % 2 === 0) continue;
      const bob = Math.sin(now * 6 + p.x) * 1.5;
      if (p.kind === 'credit') {
        ctx.fillStyle = '#B45309';
        ctx.fillRect(Math.round(p.x) - 5, Math.round(p.y + bob) - 5, 10, 10);
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(Math.round(p.x) - 4, Math.round(p.y + bob) - 4, 8, 8);
        ctx.fillStyle = '#FEF9C3';
        ctx.fillRect(Math.round(p.x) - 3, Math.round(p.y + bob) - 3, 3, 3);
      } else {
        const def = POWER_DEFS[p.kind];
        const x = Math.round(p.x);
        const y = Math.round(p.y + bob);
        ctx.fillStyle = '#0B0D1A';
        ctx.fillRect(x - 11, y - 11, 22, 22);
        ctx.fillStyle = def.color;
        ctx.fillRect(x - 10, y - 10, 20, 2);
        ctx.fillRect(x - 10, y + 8, 20, 2);
        ctx.fillRect(x - 10, y - 10, 2, 20);
        ctx.fillRect(x + 8, y - 10, 2, 20);
        ctx.font = '800 13px "JetBrains Mono Variable", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(def.label, x, y + 5);
      }
    }
  }

  private renderBullets(ctx: CanvasRenderingContext2D): void {
    for (const b of this.bullets) {
      if (b.friendly) {
        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.r;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.moveTo(Math.round(b.px), Math.round(b.py));
        ctx.lineTo(Math.round(b.x), Math.round(b.y));
        ctx.stroke();
      } else {
        const x = Math.round(b.x);
        const y = Math.round(b.y);
        ctx.fillStyle = '#7F1D1D';
        ctx.fillRect(x - 5, y - 5, 10, 10);
        ctx.fillStyle = b.color;
        ctx.fillRect(x - 4, y - 4, 8, 8);
        ctx.fillStyle = '#FFF1F2';
        ctx.fillRect(x - 2, y - 2, 4, 4);
      }
    }
  }

  private renderShip(ctx: CanvasRenderingContext2D): void {
    for (const d of this.drones) {
      drawSprite(
        ctx,
        getSprite(`drone-${d.id}`),
        d.x,
        d.y,
        2,
        0,
        d.id === 'aegis' && d.cd > 0 ? 0.35 : 1,
      );
      if (d.id === 'collector') {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
        ctx.fillRect(Math.round(d.x) - 1, Math.round(d.y) - 1, 2, 2);
      }
    }
    const s = this.ship;
    if (!s.alive) return;
    const blink = s.invulnTime > 0 && Math.floor(performance.now() / 70) % 2 === 0;
    if (s.thrusting && Math.random() > 0.2) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.fillStyle = '#FB923C';
      ctx.fillRect(-24 - Math.round(Math.random() * 8), -3, 14, 6);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-20 - Math.round(Math.random() * 4), -1.5, 10, 3);
      ctx.restore();
    }
    drawSprite(ctx, getSprite('ship'), s.x, s.y, 3, s.angle, blink ? 0.3 : 1);
    if (s.shieldTime > 0) {
      const a = 0.35 + Math.min(0.5, s.shieldTime * 0.2);
      ctx.strokeStyle = `rgba(129, 140, 248, ${a})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius + 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  private renderBoss(ctx: CanvasRenderingContext2D, b: Boss): void {
    const flash = b.flash > 0;
    const scale = BOSS_SCALE[b.id];
    const alpha = b.alpha < 1 ? 0.1 + 0.9 * b.alpha : 1;
    let angle = 0;
    if (b.id === 'ceifeira' && (b.state === 'dash' || b.state === 'tele')) {
      angle = Math.atan2(b.ty - b.y, b.tx - b.x) + Math.PI / 2;
    }
    if (b.id === 'alvorada') angle = Math.sin(b.t) * 0.08;
    drawSprite(ctx, getSprite(b.id, flash), b.x, b.y, scale, angle, alpha);
    if (b.state === 'tele') {
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.tx, b.ty);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (b.id === 'alvorada') {
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.15 + 0.1 * Math.sin(b.t * 3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 16 + Math.sin(b.t * 2) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private renderOverlayText(ctx: CanvasRenderingContext2D): void {
    const W = this.width;
    ctx.textAlign = 'center';
    if (this.boss && this.mode !== 'attract') {
      const b = this.boss;
      const def = BOSS_DEFS[b.id];
      const w = Math.min(460, W - 80);
      const x = W / 2 - w / 2;
      ctx.font = '800 12px "JetBrains Mono Variable", monospace';
      ctx.fillStyle = '#F4F6FF';
      ctx.fillText(`${def.name.toUpperCase()} · ${def.title.toUpperCase()}`, W / 2, 30);
      ctx.fillStyle = '#0B0D1A';
      ctx.fillRect(x - 3, 38, w + 6, 14);
      ctx.fillStyle = '#334155';
      ctx.fillRect(x, 41, w, 8);
      ctx.fillStyle = b.phase === 2 ? '#F87171' : b.phase === 1 ? '#FB923C' : '#818CF8';
      ctx.fillRect(x, 41, Math.round(w * Math.max(0, b.hp / b.maxHp)), 8);
      ctx.fillStyle = '#0B0D1A';
      for (const frac of [0.33, 0.66]) {
        ctx.fillRect(Math.round(x + w * frac) - 1, 41, 2, 8);
      }
    }
    if (this.bannerTimer > 0 && this.mode !== 'attract') {
      ctx.font = '800 18px "JetBrains Mono Variable", monospace';
      ctx.fillStyle = `rgba(244, 246, 255, ${Math.min(1, this.bannerTimer)})`;
      ctx.fillText(this.bannerText, W / 2, 90);
      ctx.font = '600 11px "JetBrains Mono Variable", monospace';
      ctx.fillStyle = `rgba(165, 180, 252, ${Math.min(1, this.bannerTimer)})`;
      if (this.mode === 'campaign' || this.mode === 'expedition') {
        ctx.fillText(this.sector.name.toUpperCase(), W / 2, 110);
      }
    }
  }
}

export function sectorByIndex(i: number): SectorDef {
  return SECTORS[clamp(i, 0, SECTORS.length - 1)] as SectorDef;
}
