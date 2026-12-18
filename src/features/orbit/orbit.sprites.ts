/**
 * Sprites em pixel art desenhados em código.
 * Cada sprite é uma grade de caracteres; metades são espelhadas para economizar linhas.
 */

type Rows = string[];

const PALETTE: Record<string, string> = {
  w: '#F4F6FF',
  l: '#A5B4FC',
  b: '#525BFF',
  d: '#2B2F8F',
  k: '#0B0D1A',
  r: '#F87171',
  o: '#FB923C',
  y: '#FACC15',
  g: '#4ADE80',
  p: '#C084FC',
  c: '#22D3EE',
  e: '#94A3B8',
  s: '#475569',
  m: '#F472B6',
};

function normalize(rows: Rows): Rows {
  const w = Math.max(...rows.map((r) => r.length));
  return rows.map((r) => r.padEnd(w, '.'));
}

/** Espelha verticalmente: `top` termina na linha central. */
function mirrorV(top: Rows): Rows {
  const t = normalize(top);
  return [...t, ...t.slice(0, -1).reverse()];
}

/** Espelha horizontalmente: cada linha é a metade esquerda. */
function mirrorH(left: Rows): Rows {
  return normalize(left).map((r) => r + [...r].reverse().join(''));
}

function recolor(rows: Rows, from: string, to: string): Rows {
  return rows.map((r) => r.split(from).join(to));
}

const SHIP = mirrorV([
  '..bb........',
  '..bbl.......',
  '.dbbwcl.....',
  'dbbbwcwwll..',
  'ddbwwccwwwwl',
]);

const SCOUT = mirrorV(['...oo....', '..orro...', '.orwwro..', 'orrwwwrrr']);

const HUNTER = mirrorV(['o..........', 'oo.rr......', '.orrrrr....', 'orrrwwrrr..', 'orrwwwwrrro']);

const SHOOTER = mirrorV([
  '....gg.....',
  '..ggggg....',
  '.gggddggg..',
  'gggdyydgg..',
  'ggdyyyydgg.',
  'gdyyyyyydgg',
]);

const MINELAYER = mirrorV([
  'p............',
  'pp...ppp.....',
  '.ppppppppp...',
  'ppeeppppppp..',
  'peeepppwwpppp',
]);

const PHANTOM = mirrorV(['....cc.....', '..ccccc....', '.ccwwcccc..', 'ccwwkwwcccc', 'cccwwwwcccc']);

const MINE = mirrorV(['...r...', '.r.r.r.', '..rkr..', 'rrkykrr']);

const DRONE_BASE = mirrorV(['...X...', '.XXwXX.', 'XwwkwwX']);

const DERELICT = mirrorV([
  '..ssseee..',
  '.seeecces.',
  'seedcwwces',
  'seedcwwces',
]);

const BEACON = mirrorH([
  '....yy',
  '...ywy',
  '..yccy',
  '.ycwwc',
  '.ycccy',
  '..ydy.',
  '..ydy.',
  '.ydddy',
  'yyyyyy',
]);

const CORE_CRYSTAL = mirrorV([
  '....c....',
  '...cwc...',
  '..cwwwc..',
  '.ccwwwcc.',
  'cwwlllwwc',
]);

const ANOMALY_RIFT = mirrorV([
  '...ppp...',
  '..plwlp..',
  '.plwwwlp.',
  'plwwkwwlp',
  'pwwkkkwwp',
]);

const BOSS_COLOSSO = mirrorH([
  '....ssseeeee',
  '..sseeeeeeee',
  '.seeeeeweeee',
  '.seeweeeeeee',
  'seeeeeeesees',
  'seeseeeeeeee',
  'seeeeeekkeee',
  'seeeeekrrkee',
  'seeeeekrrrke',
  'seeeeeekrrke',
  'seeesseekkee',
  'seeeeeeeeeee',
  'seeeeewweeee',
  '.seeeeeeeeee',
  '.sseeesseeee',
  '..seeeeeeeee',
  '...ssseeeeee',
  '.....ssseeee',
]);

const BOSS_CEIFEIRA = mirrorH([
  'r...........',
  'rr..........',
  'rrr.....o...',
  '.rrr...orr..',
  '.rrrr.orrrr.',
  '..rrrrrrrrrr',
  '..rrrrwwrrrr',
  '...rrrwwkwrr',
  '....rrrwwwww',
  '....rrrrrrrr',
  '.....rrrrrro',
  '......rrrrrr',
  '.......rrrrr',
  '........rrro',
  '.........rrr',
  '..........rr',
]);

const BOSS_SENTINELA = mirrorH([
  '....gggggggg',
  '..gggddddddd',
  '.gggdddgggdd',
  'gggddgggggdd',
  'gddddgyyygdd',
  'gdgggggyyygd',
  'gdgeeeggyyyg',
  'gddegggggggg',
  'gddeeeedddde',
  'gddddddddddd',
  'gggddddggggg',
  '.ggeeeggdddd',
  '.gggeeeggggg',
  '..ggggggeeee',
  '...gggggggee',
  '....gggggggg',
]);

const BOSS_ARQUIVISTA = mirrorH([
  '......pppppp',
  '....pppppppp',
  '...ppppddddd',
  '..pppddddddd',
  '..ppddddwwdd',
  '.pppdddwkwwd',
  '.ppdddddwwwd',
  '.ppddddddddd',
  '.pppdddpdddp',
  '..pppppppppp',
  '..ppplpplppp',
  '...pppplpppp',
  '...pppppplpp',
  '..ppppppppll',
  '..pppplllppp',
  '.ppplllppppp',
  '.ppllpppppp.',
  '.pppp.......',
]);

const BOSS_ALVORADA = mirrorH([
  '.....wwwwwww',
  '...wwwlllllw',
  '..wwllbbbbbl',
  '.wwlbbbddddb',
  '.wlbbdddwwwd',
  'wwlbddwwwwww',
  'wlbbdwwwkkkw',
  'wlbddwwwkwww',
  'wlbddwwwkkkw',
  'wwlbddwwwwww',
  '.wlbbdddwwwd',
  '.wwlbbbddddb',
  '..wwllbbbbbl',
  '...wwwlllllw',
  '.....wwwwwww',
]);

const SPRITE_ROWS: Record<string, Rows> = {
  ship: SHIP,
  scout: SCOUT,
  hunter: HUNTER,
  shooter: SHOOTER,
  minelayer: MINELAYER,
  phantom: PHANTOM,
  mine: MINE,
  'drone-sentinel': recolor(DRONE_BASE, 'X', 'c'),
  'drone-aegis': recolor(DRONE_BASE, 'X', 'b'),
  'drone-collector': recolor(DRONE_BASE, 'X', 'y'),
  derelict: DERELICT,
  beacon: BEACON,
  core: CORE_CRYSTAL,
  anomaly: ANOMALY_RIFT,
  colosso: BOSS_COLOSSO,
  ceifeira: BOSS_CEIFEIRA,
  sentinela: BOSS_SENTINELA,
  arquivista: BOSS_ARQUIVISTA,
  alvorada: BOSS_ALVORADA,
};

export interface Sprite {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function paint(rows: Rows, tint?: string): Sprite {
  const h = rows.length;
  const w = Math.max(1, ...rows.map((r) => r.length));
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    rows.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        const color = PALETTE[ch];
        if (!color) return;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      });
    });
    if (tint) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, w, h);
    }
  }
  return { canvas, w, h };
}

const cache = new Map<string, Sprite>();

export function getSprite(name: string, flash = false): Sprite | null {
  const key = flash ? `${name}:flash` : name;
  const hit = cache.get(key);
  if (hit) return hit;
  const rows = SPRITE_ROWS[name];
  if (!rows) return null;
  const sprite = paint(rows, flash ? 'rgba(255,255,255,0.85)' : undefined);
  cache.set(key, sprite);
  return sprite;
}

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  sprite: Sprite | null,
  x: number,
  y: number,
  scale: number,
  angle = 0,
  alpha = 1,
): void {
  if (!sprite) return;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (angle) ctx.rotate(angle);
  if (alpha < 1) ctx.globalAlpha = alpha;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    sprite.canvas,
    (-sprite.w * scale) / 2,
    (-sprite.h * scale) / 2,
    sprite.w * scale,
    sprite.h * scale,
  );
  ctx.restore();
}

/* ----------------------- Asteroides procedurais ----------------------- */

export const ROCK_CELL = 3;

function hash(i: number, j: number, seed: number): number {
  let h = (i * 374761393 + j * 668265263 + seed * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

const rockCache = new Map<string, Sprite>();

export function clearRockCache(): void {
  rockCache.clear();
}

export function getRockSprite(
  id: number,
  radius: number,
  vertices: number[],
  colors: [string, string, string],
  flash = false,
): Sprite {
  const key = `${id}:${colors[0]}:${flash ? 1 : 0}`;
  const hit = rockCache.get(key);
  if (hit) return hit;
  if (rockCache.size > 400) rockCache.clear();

  const n = Math.ceil((radius * 2.5) / ROCK_CELL);
  const canvas = makeCanvas(n, n);
  const ctx = canvas.getContext('2d');
  const half = n / 2;
  const count = vertices.length;
  if (ctx) {
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const dx = (i + 0.5 - half) * ROCK_CELL;
        const dy = (j + 0.5 - half) * ROCK_CELL;
        const dist = Math.hypot(dx, dy);
        const ang = (Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI * 2);
        const f = (ang / (Math.PI * 2)) * count;
        const i0 = Math.floor(f) % count;
        const i1 = (i0 + 1) % count;
        const t = f - Math.floor(f);
        const rr = radius * ((vertices[i0] ?? 1) * (1 - t) + (vertices[i1] ?? 1) * t);
        if (dist > rr) continue;
        const light = (-dx * 0.6 - dy * 0.8) / Math.max(1, rr);
        let shade = light > 0.3 ? 2 : light > -0.25 ? 1 : 0;
        if (hash(i, j, id) < 0.07) shade = Math.max(0, shade - 1);
        ctx.fillStyle = flash ? '#FFFFFF' : (colors[shade] ?? colors[1]);
        ctx.fillRect(i, j, 1, 1);
      }
    }
  }
  const sprite = { canvas, w: n, h: n };
  rockCache.set(key, sprite);
  return sprite;
}

/* ----------------------------- Nebulosa ------------------------------- */

function smoothNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf);
  const sy = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, seed);
  const b = hash(xi + 1, yi, seed);
  const c = hash(xi, yi + 1, seed);
  const d = hash(xi + 1, yi + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Nebulosa pixelada: ruído em baixa resolução, ampliado sem suavização. */
export function buildNebula(
  width: number,
  height: number,
  rgb: [number, number, number],
  seed: number,
): HTMLCanvasElement {
  const cell = 6;
  const w = Math.ceil(width / cell);
  const h = Math.ceil(height / cell);
  const small = makeCanvas(w, h);
  const ctx = small.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v =
          smoothNoise(x / 14, y / 14, seed) * 0.6 +
          smoothNoise(x / 6, y / 6, seed + 7) * 0.3 +
          smoothNoise(x / 3, y / 3, seed + 13) * 0.1;
        const level = Math.max(0, Math.floor((v - 0.45) * 5)) / 4;
        const a = Math.min(0.32, level * 0.32);
        const idx = (y * w + x) * 4;
        img.data[idx] = rgb[0];
        img.data[idx + 1] = rgb[1];
        img.data[idx + 2] = rgb[2];
        img.data[idx + 3] = Math.round(a * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const big = makeCanvas(w * cell, h * cell);
  const bctx = big.getContext('2d');
  if (bctx) {
    bctx.imageSmoothingEnabled = false;
    bctx.drawImage(small, 0, 0, w * cell, h * cell);
  }
  return big;
}
