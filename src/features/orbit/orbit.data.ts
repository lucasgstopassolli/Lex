/**
 * Dados estáticos do Lex Orbit: setores, inimigos, chefões, loja.
 * Tudo aqui é puro (sem DOM) para ser testável.
 */

export type EnemyKind = 'scout' | 'hunter' | 'shooter' | 'minelayer' | 'phantom';
export type BossId = 'colosso' | 'ceifeira' | 'sentinela' | 'arquivista' | 'alvorada';

export interface EnemyDef {
  name: string;
  hp: number;
  radius: number;
  credits: number;
  points: number;
  speed: number;
}

export const ENEMY_DEFS: Record<EnemyKind, EnemyDef> = {
  scout: { name: 'Sonda', hp: 1, radius: 12, credits: 4, points: 60, speed: 130 },
  hunter: { name: 'Caçador', hp: 3, radius: 14, credits: 10, points: 150, speed: 150 },
  shooter: { name: 'Atirador', hp: 3, radius: 15, credits: 14, points: 200, speed: 55 },
  minelayer: { name: 'Minador', hp: 4, radius: 16, credits: 16, points: 260, speed: 70 },
  phantom: { name: 'Fantasma', hp: 5, radius: 14, credits: 26, points: 400, speed: 90 },
};

export interface BossDef {
  name: string;
  title: string;
  hp: number;
  radius: number;
  credits: number;
  points: number;
}

export const BOSS_DEFS: Record<BossId, BossDef> = {
  colosso: { name: 'Colosso', title: 'Matriarca de Rocha', hp: 60, radius: 58, credits: 220, points: 3000 },
  ceifeira: { name: 'Ceifeira', title: 'Lâmina da Nebulosa', hp: 85, radius: 40, credits: 340, points: 5000 },
  sentinela: { name: 'Sentinela', title: 'Fortaleza Adormecida', hp: 120, radius: 52, credits: 480, points: 7500 },
  arquivista: { name: 'O Arquivista', title: 'Guardião das Cópias', hp: 155, radius: 38, credits: 650, points: 10000 },
  alvorada: { name: 'Alvorada', title: 'A Primeira Lex', hp: 240, radius: 46, credits: 1000, points: 20000 },
};

export const BOSS_ORDER: BossId[] = ['colosso', 'ceifeira', 'sentinela', 'arquivista', 'alvorada'];

export interface WaveSpec {
  asteroids: number;
  enemies: Partial<Record<EnemyKind, number>>;
}

export interface SectorPalette {
  bg: string;
  nebula: [number, number, number];
  star: string;
  accent: string;
  rock: [string, string, string];
}

export interface SectorDef {
  id: number;
  name: string;
  subtitle: string;
  palette: SectorPalette;
  waves: WaveSpec[];
  boss: BossId;
}

export const SECTORS: SectorDef[] = [
  {
    id: 0,
    name: 'Cinturão de Cinzas',
    subtitle: 'Cemitério da Frota de Arquivo',
    palette: {
      bg: '#070911',
      nebula: [40, 48, 110],
      star: '#C7D2FE',
      accent: '#818CF8',
      rock: ['#64748B', '#94A3B8', '#E2E8F0'],
    },
    waves: [
      { asteroids: 5, enemies: {} },
      { asteroids: 4, enemies: { scout: 4 } },
      { asteroids: 3, enemies: { scout: 4, shooter: 1 } },
    ],
    boss: 'colosso',
  },
  {
    id: 1,
    name: 'Nebulosa Carmesim',
    subtitle: 'Onde o sinal fica mais forte',
    palette: {
      bg: '#10070C',
      nebula: [130, 30, 60],
      star: '#FDA4AF',
      accent: '#FB7185',
      rock: ['#7F3A4A', '#B4586C', '#F4B6C2'],
    },
    waves: [
      { asteroids: 3, enemies: { hunter: 2, scout: 3 } },
      { asteroids: 3, enemies: { shooter: 2, hunter: 2 } },
      { asteroids: 2, enemies: { hunter: 3, shooter: 2, scout: 4 } },
    ],
    boss: 'ceifeira',
  },
  {
    id: 2,
    name: 'Estaleiro Fantasma',
    subtitle: 'Onde a Lex foi construída',
    palette: {
      bg: '#07100C',
      nebula: [20, 100, 70],
      star: '#A7F3D0',
      accent: '#34D399',
      rock: ['#3F6B5A', '#5FA88C', '#BBF7D0'],
    },
    waves: [
      { asteroids: 2, enemies: { minelayer: 2, shooter: 2 } },
      { asteroids: 3, enemies: { minelayer: 2, hunter: 3 } },
      { asteroids: 2, enemies: { minelayer: 3, shooter: 3, hunter: 2 } },
    ],
    boss: 'sentinela',
  },
  {
    id: 3,
    name: 'Vazio Silente',
    subtitle: 'Nada ecoa aqui. Só as cópias.',
    palette: {
      bg: '#0B0714',
      nebula: [90, 40, 140],
      star: '#E9D5FF',
      accent: '#C084FC',
      rock: ['#5B4A7A', '#8B74B8', '#E9D5FF'],
    },
    waves: [
      { asteroids: 2, enemies: { phantom: 2, scout: 4 } },
      { asteroids: 1, enemies: { phantom: 3, hunter: 3 } },
      { asteroids: 2, enemies: { phantom: 3, shooter: 3, minelayer: 2 } },
    ],
    boss: 'arquivista',
  },
  {
    id: 4,
    name: 'Horizonte Branco',
    subtitle: 'A borda de Alvorada',
    palette: {
      bg: '#0C0D14',
      nebula: [150, 150, 190],
      star: '#FFFFFF',
      accent: '#F8FAFC',
      rock: ['#8C93AA', '#C3C9DC', '#FFFFFF'],
    },
    waves: [
      { asteroids: 3, enemies: { phantom: 2, hunter: 3, scout: 3 } },
      { asteroids: 2, enemies: { phantom: 2, shooter: 3, minelayer: 2 } },
      { asteroids: 2, enemies: { phantom: 3, hunter: 3, shooter: 2, minelayer: 2 } },
    ],
    boss: 'alvorada',
  },
];

export interface FreeWavePlan {
  spec: WaveSpec;
  boss: BossId | null;
  bossLoop: number;
  sectorIndex: number;
}

/** Modo infinito: onda n (1-based). Chefão a cada 5 ondas, ciclando os 5 chefões. */
export function planFreeWave(n: number): FreeWavePlan {
  const sectorIndex = Math.floor((n - 1) / 5) % SECTORS.length;
  if (n % 5 === 0) {
    const bossIdx = (n / 5 - 1) % BOSS_ORDER.length;
    return {
      spec: { asteroids: 0, enemies: {} },
      boss: BOSS_ORDER[bossIdx] ?? 'colosso',
      bossLoop: Math.floor((n / 5 - 1) / BOSS_ORDER.length),
      sectorIndex,
    };
  }
  const tier = Math.min(4, Math.floor((n - 1) / 3));
  const enemies: Partial<Record<EnemyKind, number>> = {
    scout: 2 + Math.floor(n / 2),
  };
  if (tier >= 1) enemies.hunter = 1 + Math.floor(n / 3);
  if (tier >= 1) enemies.shooter = Math.floor(n / 3);
  if (tier >= 2) enemies.minelayer = Math.floor(n / 4);
  if (tier >= 3) enemies.phantom = Math.floor(n / 4);
  return {
    spec: { asteroids: Math.max(1, Math.min(7, 5 - Math.floor(n / 4))), enemies },
    boss: null,
    bossLoop: 0,
    sectorIndex,
  };
}

/* ------------------------------ Power-ups ------------------------------ */

export type PowerKind = 'triple' | 'rapid' | 'shield' | 'overdrive' | 'nova' | 'repair';

export const POWER_DEFS: Record<
  PowerKind,
  { label: string; name: string; color: string; duration: number }
> = {
  triple: { label: 'T', name: 'Tiro triplo', color: '#38BDF8', duration: 14 },
  rapid: { label: 'R', name: 'Cadência', color: '#FACC15', duration: 12 },
  shield: { label: 'E', name: 'Escudo', color: '#818CF8', duration: 7 },
  overdrive: { label: 'D', name: 'Dano dobrado', color: '#F87171', duration: 12 },
  nova: { label: 'N', name: 'Nova', color: '#F472B6', duration: 0 },
  repair: { label: '+', name: 'Reparo', color: '#4ADE80', duration: 0 },
};

/* -------------------------------- Loja --------------------------------- */

export interface UpgradeDef {
  id: string;
  name: string;
  desc: (level: number) => string;
  costs: number[];
}

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'cannon',
    name: 'Canhão de Plasma',
    desc: (l) => `Dano +25% por nível (atual +${l * 25}%)`,
    costs: [120, 240, 420, 700, 1100],
  },
  {
    id: 'rate',
    name: 'Resfriamento',
    desc: (l) => `Cadência de tiro +8% por nível (atual +${l * 8}%)`,
    costs: [100, 200, 360, 600, 950],
  },
  {
    id: 'hull',
    name: 'Casco Reforçado',
    desc: (l) => `+1 ponto de casco por nível (atual ${3 + l})`,
    costs: [150, 320, 560, 900, 1400],
  },
  {
    id: 'thrust',
    name: 'Propulsores',
    desc: (l) => `Aceleração e velocidade +6% por nível (atual +${l * 6}%)`,
    costs: [90, 180, 320, 520, 800],
  },
  {
    id: 'hyper',
    name: 'Salto Estável',
    desc: (l) => `Recarga do hiperespaço -0,4s por nível (atual ${(3.5 - l * 0.4).toFixed(1)}s)`,
    costs: [110, 220, 400, 650, 1000],
  },
  {
    id: 'magnet',
    name: 'Ímã de Créditos',
    desc: (l) => `Raio de coleta +25 por nível (atual ${70 + l * 25})`,
    costs: [80, 160, 300, 480, 750],
  },
  {
    id: 'luck',
    name: 'Sorte do Arquivista',
    desc: (l) => `Chance de power-up +2% por nível (atual ${8 + l * 2}%)`,
    costs: [130, 260, 460, 760, 1200],
  },
];

export interface WeaponDef {
  id: string;
  name: string;
  desc: string;
  cost: number;
  cooldown: number;
  damage: number;
  speed: number;
  ttl: number;
  pellets: number;
  spread: number;
  parallel: number;
  pierce: number;
  homing: boolean;
  color: string;
}

export const WEAPONS: WeaponDef[] = [
  {
    id: 'pulse', name: 'Pulso', desc: 'Canhão padrão. Confiável.', cost: 0,
    cooldown: 0.16, damage: 1, speed: 560, ttl: 1.05, pellets: 1, spread: 0, parallel: 0, pierce: 0, homing: false, color: '#F4F6FF',
  },
  {
    id: 'twin', name: 'Gêmeo', desc: 'Dois tiros paralelos, cadência alta.', cost: 350,
    cooldown: 0.17, damage: 0.8, speed: 580, ttl: 1.0, pellets: 2, spread: 0, parallel: 7, pierce: 0, homing: false, color: '#7DD3FC',
  },
  {
    id: 'spread', name: 'Espalhador', desc: 'Cinco projéteis em leque. Curto alcance.', cost: 600,
    cooldown: 0.5, damage: 0.8, speed: 520, ttl: 0.55, pellets: 5, spread: 0.55, parallel: 0, pierce: 0, homing: false, color: '#FDE047',
  },
  {
    id: 'lance', name: 'Lança Perfurante', desc: 'Atravessa até 4 alvos. Dano alto.', cost: 900,
    cooldown: 0.36, damage: 1.8, speed: 820, ttl: 0.9, pellets: 1, spread: 0, parallel: 0, pierce: 4, homing: false, color: '#C084FC',
  },
  {
    id: 'missile', name: 'Mísseis Guiados', desc: 'Perseguem o alvo mais próximo.', cost: 1300,
    cooldown: 0.52, damage: 2.4, speed: 330, ttl: 2.2, pellets: 1, spread: 0, parallel: 0, pierce: 0, homing: true, color: '#FB923C',
  },
];

export type DroneId = 'sentinel' | 'aegis' | 'collector';

export interface DroneDef {
  id: DroneId;
  name: string;
  color: string;
  desc: (level: number) => string;
  /** custo para comprar [nv1, nv2, nv3] */
  costs: [number, number, number];
}

export const DRONES: DroneDef[] = [
  {
    id: 'sentinel',
    name: 'Drone Sentinela',
    color: '#38BDF8',
    desc: (l) => `Atira sozinho no alvo mais próximo. Tiro a cada ${(1.5 - l * 0.35).toFixed(2)}s.`,
    costs: [300, 700, 1400],
  },
  {
    id: 'aegis',
    name: 'Drone Égide',
    color: '#818CF8',
    desc: (l) => `Intercepta projéteis inimigos. Recarga de ${(5 - l * 1.4).toFixed(1)}s.`,
    costs: [380, 800, 1500],
  },
  {
    id: 'collector',
    name: 'Drone Coletor',
    color: '#FACC15',
    desc: (l) => `Atrai créditos de longe (+${l * 50}% de raio) e rende +${l * 10}% de créditos.`,
    costs: [260, 600, 1200],
  },
];

export const DRONE_SLOT_COSTS = [0, 700, 1600];

export const CONSUMABLES = {
  repair: { name: 'Kit de Reparo', desc: 'Tecla R: recupera 2 de casco.', cost: 150, max: 3 },
  nova: { name: 'Bomba Nova', desc: 'Tecla Q: limpa projéteis e causa dano em tudo.', cost: 220, max: 3 },
} as const;

/* ------------------------ Balanceamento de preços ------------------------ */

const PRICE_FACTOR = 0.85;
const cheaper = (n: number): number => Math.max(10, Math.round((n * PRICE_FACTOR) / 10) * 10);
for (const u of UPGRADES) u.costs = u.costs.map(cheaper);
for (const w of WEAPONS) w.cost = w.cost === 0 ? 0 : cheaper(w.cost);
for (const d of DRONES) d.costs = d.costs.map(cheaper) as [number, number, number];

/* ------------------- Recursos exclusivos da campanha -------------------- */

export interface RelicDef {
  id: string;
  name: string;
  desc: string;
  cost: number;
  color: string;
}

/** Comprados com Núcleos de Arquivo (não renováveis, só existem dentro da campanha). */
export const RELICS: RelicDef[] = [
  { id: 'heart', name: 'Coração de Cristal', desc: '+2 de casco máximo.', cost: 2, color: '#4ADE80' },
  { id: 'lens', name: 'Lente do Arquivista', desc: '+30% de dano em todas as armas.', cost: 2, color: '#F87171' },
  { id: 'ark', name: 'Arca de Vidas', desc: 'Começa cada setor com +1 nave.', cost: 3, color: '#FACC15' },
  { id: 'phase', name: 'Casco de Fase', desc: 'Hiperespaço recarrega 1s mais rápido e protege por 2s.', cost: 1, color: '#C084FC' },
  { id: 'beacon', name: 'Farol Antigo', desc: 'Ímã +50% e +5% de chance de power-up.', cost: 1, color: '#38BDF8' },
  { id: 'forge', name: 'Forja Viva', desc: '+25% de cadência de tiro.', cost: 2, color: '#FB923C' },
];

export const MAX_CAMPAIGN_CORES = 8;

/* ----------------------- Setores secretos (Expedições) ------------------- */

export type SectorModifier = 'rich' | 'gravity' | 'swarm';

export interface SecretSectorDef extends SectorDef {
  key: string;
  modifier: SectorModifier;
  modifierText: string;
  hint: string;
  reward: number;
}

export const SECRET_SECTORS: SecretSectorDef[] = [
  {
    id: 100,
    key: 'golden',
    name: 'Cemitério Dourado',
    subtitle: 'Frota de comerciantes que nunca voltou',
    modifier: 'rich',
    modifierText: 'Créditos x2 em todos os saques.',
    hint: 'Recupere 3 destroços à deriva.',
    reward: 400,
    palette: {
      bg: '#120E05',
      nebula: [150, 110, 20],
      star: '#FDE68A',
      accent: '#FACC15',
      rock: ['#78591B', '#B88A2C', '#FDE68A'],
    },
    waves: [
      { asteroids: 4, enemies: { shooter: 2, scout: 3 } },
      { asteroids: 3, enemies: { hunter: 3, minelayer: 1 } },
      { asteroids: 2, enemies: { shooter: 3, hunter: 2, phantom: 1 } },
    ],
    boss: 'sentinela',
  },
  {
    id: 101,
    key: 'hive',
    name: 'Colmeia Rubra',
    subtitle: 'Enxame sem rainha. Ainda.',
    modifier: 'swarm',
    modifierText: 'Enxames enormes de sondas e caçadores.',
    hint: 'Decifre um Farol Antigo.',
    reward: 600,
    palette: {
      bg: '#14070A',
      nebula: [170, 30, 40],
      star: '#FCA5A5',
      accent: '#F87171',
      rock: ['#6B2B32', '#A8464F', '#FECACA'],
    },
    waves: [
      { asteroids: 1, enemies: { scout: 12, hunter: 2 } },
      { asteroids: 1, enemies: { scout: 10, hunter: 5, shooter: 1 } },
      { asteroids: 1, enemies: { scout: 12, hunter: 6, shooter: 2 } },
    ],
    boss: 'ceifeira',
  },
  {
    id: 102,
    key: 'pulsar',
    name: 'Coração de Pulsar',
    subtitle: 'Uma estrela morta que ainda puxa tudo',
    modifier: 'gravity',
    modifierText: 'Gravidade constante puxa a nave para o centro.',
    hint: 'Sobreviva a uma Tempestade de Meteoros.',
    reward: 900,
    palette: {
      bg: '#060A14',
      nebula: [30, 90, 170],
      star: '#BAE6FD',
      accent: '#38BDF8',
      rock: ['#2D4F73', '#4F86B8', '#E0F2FE'],
    },
    waves: [
      { asteroids: 5, enemies: { hunter: 2, phantom: 1 } },
      { asteroids: 4, enemies: { phantom: 3, shooter: 2 } },
      { asteroids: 3, enemies: { phantom: 3, hunter: 3, minelayer: 2 } },
    ],
    boss: 'arquivista',
  },
];
