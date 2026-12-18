export interface Vec2 {
  x: number;
  y: number;
}

export type ShardTier = 'large' | 'medium' | 'small';

export interface OrbitShard {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  spin: number;
  tier: ShardTier;
  vertices: number[]; // radial multipliers for jagged vector polygon
}

export interface OrbitBullet {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  ttl: number;
  friendly: boolean;
}

export interface OrbitParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  accent: boolean;
  length: number;
  angle: number;
}

export interface ScorePopup {
  x: number;
  y: number;
  text: string;
  life: number;
}

export interface OrbitShip {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  shieldTime: number;
  invulnTime: number;
  hyperspaceCooldown: number;
  fireCooldown: number;
  alive: boolean;
  respawnTimer: number;
  thrusting: boolean;
}

export interface OrbitHighScore {
  score: number;
  wave: number;
  date: string;
}

export interface OrbitControls {
  left: boolean;
  right: boolean;
  thrust: boolean;
  fire: boolean;
  hyperspace: boolean;
}

/**
 * Continuous swept-segment vs circle intersection so fast bullets never tunnel
 * past fast shards between frames.
 */
export function segmentIntersectsCircle(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  radius: number,
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;

  if (lenSq === 0) {
    const px = cx - ax;
    const py = cy - ay;
    return px * px + py * py <= radius * radius;
  }

  let t = ((cx - ax) * dx + (cy - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));

  const closestX = ax + t * dx;
  const closestY = ay + t * dy;
  const distX = cx - closestX;
  const distY = cy - closestY;

  return distX * distX + distY * distY <= radius * radius;
}

export function wrapCoord(value: number, max: number, margin = 0): number {
  if (value < -margin) return max + margin;
  if (value > max + margin) return -margin;
  return value;
}

export function normalizeAngleDiff(target: number, current: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

const TIER_CONFIG: Record<ShardTier, { radius: number; speed: number; points: number }> = {
  large: { radius: 40, speed: 68, points: 25 },
  medium: { radius: 22, speed: 112, points: 50 },
  small: { radius: 11, speed: 165, points: 100 },
};

export function createShard(
  id: number,
  x: number,
  y: number,
  tier: ShardTier,
  waveMultiplier = 1,
): OrbitShard {
  const cfg = TIER_CONFIG[tier];
  const dir = Math.random() * Math.PI * 2;
  const speed = cfg.speed * (0.75 + Math.random() * 0.55) * waveMultiplier;
  const vertexCount = tier === 'large' ? 11 : tier === 'medium' ? 9 : 7;
  const vertices: number[] = [];
  for (let i = 0; i < vertexCount; i++) {
    vertices.push(0.74 + Math.random() * 0.42);
  }

  return {
    id,
    x,
    y,
    vx: Math.cos(dir) * speed,
    vy: Math.sin(dir) * speed,
    radius: cfg.radius,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 2.2,
    tier,
    vertices,
  };
}

export function computeAiControls(
  ship: OrbitShip,
  shards: OrbitShard[],
  width: number,
  height: number,
): OrbitControls {
  if (!ship.alive || shards.length === 0) {
    return { left: false, right: false, thrust: false, fire: false, hyperspace: false };
  }

  let nearest: OrbitShard | null = null;
  let bestDist = Infinity;

  for (const s of shards) {
    const dx = s.x - ship.x;
    const dy = s.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < bestDist) {
      bestDist = d;
      nearest = s;
    }
  }

  if (!nearest) {
    return { left: false, right: false, thrust: false, fire: false, hyperspace: false };
  }

  // Lead target slightly based on bullet speed (~540px/s)
  const travelTime = Math.min(0.8, bestDist / 540);
  const aimX = nearest.x + nearest.vx * travelTime;
  const aimY = nearest.y + nearest.vy * travelTime;
  const desiredAngle = Math.atan2(aimY - ship.y, aimX - ship.x);
  const diff = normalizeAngleDiff(desiredAngle, ship.angle);

  const dangerClose = bestDist < nearest.radius + 70 && ship.shieldTime <= 0;
  const nearCenter =
    Math.hypot(ship.x - width / 2, ship.y - height / 2) > Math.min(width, height) * 0.36;

  return {
    left: diff < -0.09,
    right: diff > 0.09,
    thrust: bestDist > 220 ? nearCenter : false,
    fire: Math.abs(diff) < 0.24 && bestDist < 520,
    hyperspace: dangerClose && ship.hyperspaceCooldown <= 0,
  };
}

export function getShardPoints(tier: ShardTier): number {
  return TIER_CONFIG[tier].points;
}
