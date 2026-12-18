import { describe, expect, it, vi } from 'vitest';
import {
  computeAiControls,
  createShard,
  getShardPoints,
  normalizeAngleDiff,
  segmentIntersectsCircle,
  wrapCoord,
  type OrbitShip,
} from '@/features/orbit/orbit.engine';
import { createOrbitTapTrigger } from '@/features/orbit/secretTrigger';

describe('orbit.engine & secretTrigger', () => {
  it('detects swept line-segment collisions so fast bullets never tunnel past shards', () => {
    // Bullet jumps from x=0 to x=100 across a shard at (50, 5) with radius 12
    expect(segmentIntersectsCircle(0, 0, 100, 0, 50, 5, 12)).toBe(true);
    // Bullet misses far above
    expect(segmentIntersectsCircle(0, 0, 100, 0, 50, 35, 12)).toBe(false);
  });

  it('wraps screen coordinates and normalizes angle deltas', () => {
    expect(wrapCoord(820, 800, 10)).toBe(-10);
    expect(wrapCoord(-15, 800, 10)).toBe(810);
    expect(Math.abs(normalizeAngleDiff(Math.PI * 1.9, 0.1))).toBeLessThan(0.5);
  });

  it('computes AI pilot controls in attraction mode and scores shard tiers', () => {
    const ship: OrbitShip = {
      x: 400,
      y: 300,
      vx: 0,
      vy: 0,
      angle: 0,
      radius: 13,
      shieldTime: 0,
      invulnTime: 0,
      hyperspaceCooldown: 0,
      fireCooldown: 0,
      alive: true,
      respawnTimer: 0,
      thrusting: false,
    };
    const shard = createShard(1, 550, 300, 'large');
    shard.vx = 0;
    shard.vy = 0;

    const ai = computeAiControls(ship, [shard], 800, 600);
    expect(ai.fire).toBe(true);
    expect(getShardPoints('small')).toBeGreaterThan(getShardPoints('large'));
  });

  it('unlocks secret trigger only after 5 rapid taps', () => {
    const onUnlock = vi.fn();
    const tap = createOrbitTapTrigger(onUnlock, 5, 1600);

    expect(tap()).toBe(false);
    expect(tap()).toBe(false);
    expect(tap()).toBe(false);
    expect(tap()).toBe(false);
    expect(onUnlock).not.toHaveBeenCalled();

    expect(tap()).toBe(true);
    expect(onUnlock).toHaveBeenCalledTimes(1);
    // Resets counter after unlock
    expect(tap()).toBe(false);
  });
});
