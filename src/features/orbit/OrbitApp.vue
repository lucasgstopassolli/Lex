<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { Pause, Play, Sparkles, Volume2, VolumeX, X } from 'lucide-vue-next';
import whiteHoleUrl from '@/assets/img/white-hole.svg';
import BaseButton from '@/components/ui/BaseButton.vue';
import { getStorageValue, setStorageValue } from '@/shared/storage';
import { OrbitSynth } from '@/features/orbit/orbit.audio';
import {
  computeAiControls,
  createShard,
  getShardPoints,
  segmentIntersectsCircle,
  wrapCoord,
  type OrbitBullet,
  type OrbitControls,
  type OrbitHighScore,
  type OrbitParticle,
  type OrbitShard,
  type OrbitShip,
  type ScorePopup,
  type ShardTier,
} from '@/features/orbit/orbit.engine';

type GameMode = 'attract' | 'playing' | 'paused' | 'gameover';

const canvasRef = ref<HTMLCanvasElement | null>(null);
const containerRef = ref<HTMLElement | null>(null);

const mode = ref<GameMode>('attract');
const score = ref(0);
const wave = ref(1);
const lives = ref(3);
const highScores = ref<OrbitHighScore[]>([]);
const muted = ref(false);
const phosphorGlow = ref(true);

const synth = new OrbitSynth();
const bestScore = computed(() => {
  const savedBest = highScores.value[0]?.score ?? 0;
  return Math.max(savedBest, mode.value !== 'attract' ? score.value : 0);
});

let animFrameId = 0;
let lastTime = 0;
let shardSeq = 1;
let width = 1100;
let height = 700;
let nextExtraLifeAt = 5000;
let shakeAmount = 0;
let thrustAudioTick = 0;
let waveBannerTimer = 0;

const keys: OrbitControls = {
  left: false,
  right: false,
  thrust: false,
  fire: false,
  hyperspace: false,
};

let mouseFiring = false;

const ship: OrbitShip = {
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

let shards: OrbitShard[] = [];
let bullets: OrbitBullet[] = [];
let particles: OrbitParticle[] = [];
let popups: ScorePopup[] = [];

function resetShip(withShield = true): void {
  ship.x = width / 2;
  ship.y = height / 2;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = -Math.PI / 2;
  ship.alive = true;
  ship.respawnTimer = 0;
  ship.shieldTime = withShield ? 3.2 : 0;
  ship.invulnTime = 0;
  ship.fireCooldown = 0;
  ship.thrusting = false;
}

function spawnWave(waveNum: number): void {
  const count = Math.min(4 + waveNum, 12);
  const speedMult = 1 + Math.min(0.85, (waveNum - 1) * 0.09);
  for (let i = 0; i < count; i++) {
    let sx = Math.random() * width;
    let sy = Math.random() * height;
    // Ensure safe distance from center / ship
    while (Math.hypot(sx - ship.x, sy - ship.y) < 175) {
      sx = Math.random() * width;
      sy = Math.random() * height;
    }
    shards.push(createShard(shardSeq++, sx, sy, 'large', speedMult));
  }
  waveBannerTimer = 1.8;
}

function emitBurst(x: number, y: number, count: number, accent = false): void {
  for (let i = 0; i < count; i++) {
    const dir = Math.random() * Math.PI * 2;
    const spd = 45 + Math.random() * 190;
    const maxLife = 0.28 + Math.random() * 0.45;
    particles.push({
      x,
      y,
      vx: Math.cos(dir) * spd,
      vy: Math.sin(dir) * spd,
      life: maxLife,
      maxLife,
      accent: accent || Math.random() < 0.35,
      length: 4 + Math.random() * 9,
      angle: dir,
    });
  }
}

function startNewGame(): void {
  score.value = 0;
  wave.value = 1;
  lives.value = 3;
  nextExtraLifeAt = 5000;
  shards = [];
  bullets = [];
  particles = [];
  popups = [];
  resetShip(true);
  spawnWave(1);
  mode.value = 'playing';
}

function startAttractDemo(): void {
  shards = [];
  bullets = [];
  particles = [];
  popups = [];
  resetShip(true);
  spawnWave(2);
  mode.value = 'attract';
}

async function recordHighScore(finalScore: number, finalWave: number): Promise<void> {
  if (finalScore <= 0) return;
  const entry: OrbitHighScore = {
    score: finalScore,
    wave: finalWave,
    date: new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
  };
  const next = [...highScores.value, entry]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  highScores.value = next;
  try {
    await setStorageValue('orbitHighScores', next);
  } catch {
    // Ignore storage error
  }
}

async function toggleMute(): Promise<void> {
  muted.value = !muted.value;
  synth.muted = muted.value;
  try {
    await setStorageValue('orbitMuted', muted.value);
  } catch {
    // Ignore
  }
}

function togglePause(): void {
  if (mode.value === 'playing') mode.value = 'paused';
  else if (mode.value === 'paused') mode.value = 'playing';
}

function closeTab(): void {
  window.close();
}

function onCanvasMouseDown(): void {
  if (mode.value === 'playing') {
    mouseFiring = true;
  }
}

function onCanvasMouseUp(): void {
  mouseFiring = false;
}

function fireBullet(isAttract: boolean): void {
  if (ship.fireCooldown > 0 || !ship.alive) return;
  const activeFriendly = bullets.filter((b) => b.friendly).length;
  if (activeFriendly >= 7) return;

  const muzzleX = ship.x + Math.cos(ship.angle) * (ship.radius + 4);
  const muzzleY = ship.y + Math.sin(ship.angle) * (ship.radius + 4);
  const bulletSpeed = 560;

  bullets.push({
    x: muzzleX,
    y: muzzleY,
    prevX: ship.x,
    prevY: ship.y,
    vx: ship.vx * 0.35 + Math.cos(ship.angle) * bulletSpeed,
    vy: ship.vy * 0.35 + Math.sin(ship.angle) * bulletSpeed,
    ttl: 1.05,
    friendly: true,
  });

  // Subtle arcade kickback recoil
  ship.vx -= Math.cos(ship.angle) * 14;
  ship.vy -= Math.sin(ship.angle) * 14;
  ship.fireCooldown = 0.13;

  if (!isAttract) synth.laser();
}

function triggerHyperspace(isAttract: boolean): void {
  if (ship.hyperspaceCooldown > 0 || !ship.alive) return;
  emitBurst(ship.x, ship.y, 14, true);

  // Pick a safe destination away from large shards
  let bestX = Math.random() * (width - 120) + 60;
  let bestY = Math.random() * (height - 120) + 60;
  for (let attempt = 0; attempt < 10; attempt++) {
    const cx = Math.random() * (width - 120) + 60;
    const cy = Math.random() * (height - 120) + 60;
    const safe = shards.every((s) => Math.hypot(s.x - cx, s.y - cy) > s.radius + 95);
    if (safe) {
      bestX = cx;
      bestY = cy;
      break;
    }
  }

  ship.x = bestX;
  ship.y = bestY;
  ship.vx *= 0.25;
  ship.vy *= 0.25;
  ship.shieldTime = Math.max(ship.shieldTime, 1.3);
  ship.hyperspaceCooldown = 3.5;
  emitBurst(ship.x, ship.y, 14, true);

  if (!isAttract) synth.hyperspace();
}

function splitShard(shard: OrbitShard, isAttract: boolean): void {
  const pts = getShardPoints(shard.tier);
  if (!isAttract) {
    score.value += pts;
    if (score.value >= nextExtraLifeAt) {
      lives.value = Math.min(6, lives.value + 1);
      nextExtraLifeAt += 5000;
      synth.extraLife();
      popups.push({ x: ship.x, y: ship.y - 24, text: '+1 NAVE', life: 1.3 });
    }
    popups.push({ x: shard.x, y: shard.y, text: `+${pts}`, life: 0.75 });
    synth.explosion(shard.tier);
  }

  shakeAmount = Math.min(12, shakeAmount + (shard.tier === 'large' ? 6.5 : shard.tier === 'medium' ? 4 : 2.2));
  emitBurst(
    shard.x,
    shard.y,
    shard.tier === 'large' ? 18 : shard.tier === 'medium' ? 12 : 8,
    shard.tier === 'small',
  );

  const nextTier: ShardTier | null =
    shard.tier === 'large' ? 'medium' : shard.tier === 'medium' ? 'small' : null;

  if (nextTier) {
    const waveMult = 1 + Math.min(0.85, (wave.value - 1) * 0.08);
    shards.push(createShard(shardSeq++, shard.x, shard.y, nextTier, waveMult));
    shards.push(createShard(shardSeq++, shard.x, shard.y, nextTier, waveMult));
  }
}

function updateSimulation(dt: number): void {
  if (mode.value === 'paused') return;

  const isAttract = mode.value === 'attract' || mode.value === 'gameover';
  const ctrl = isAttract ? computeAiControls(ship, shards, width, height) : keys;

  shakeAmount = Math.max(0, shakeAmount - dt * 24);
  if (waveBannerTimer > 0) waveBannerTimer = Math.max(0, waveBannerTimer - dt);

  // Update ship
  if (ship.alive) {
    if (ship.shieldTime > 0) ship.shieldTime = Math.max(0, ship.shieldTime - dt);
    if (ship.invulnTime > 0) ship.invulnTime = Math.max(0, ship.invulnTime - dt);
    if (ship.hyperspaceCooldown > 0) {
      ship.hyperspaceCooldown = Math.max(0, ship.hyperspaceCooldown - dt);
    }
    if (ship.fireCooldown > 0) ship.fireCooldown = Math.max(0, ship.fireCooldown - dt);

    const turnSpeed = 4.3;
    if (ctrl.left) ship.angle -= turnSpeed * dt;
    if (ctrl.right) ship.angle += turnSpeed * dt;

    ship.thrusting = ctrl.thrust;
    if (ctrl.thrust) {
      const accel = 285;
      ship.vx += Math.cos(ship.angle) * accel * dt;
      ship.vy += Math.sin(ship.angle) * accel * dt;

      if (!isAttract) {
        thrustAudioTick -= dt;
        if (thrustAudioTick <= 0) {
          synth.thrustTick();
          thrustAudioTick = 0.075;
        }
      }
    }

    // Clamp max speed and apply gentle space drag
    const maxSpeed = 360;
    const spd = Math.hypot(ship.vx, ship.vy);
    if (spd > maxSpeed) {
      ship.vx = (ship.vx / spd) * maxSpeed;
      ship.vy = (ship.vy / spd) * maxSpeed;
    }
    const drag = Math.pow(0.62, dt);
    ship.vx *= drag;
    ship.vy *= drag;

    ship.x = wrapCoord(ship.x + ship.vx * dt, width, 16);
    ship.y = wrapCoord(ship.y + ship.vy * dt, height, 16);

    if (ctrl.fire || (!isAttract && mouseFiring)) {
      fireBullet(isAttract);
    }
    if (ctrl.hyperspace) {
      triggerHyperspace(isAttract);
      keys.hyperspace = false;
    }
  } else {
    ship.respawnTimer -= dt;
    if (ship.respawnTimer <= 0) {
      if (isAttract) {
        resetShip(true);
      } else if (lives.value > 0) {
        resetShip(true);
      }
    }
  }

  // Update bullets
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    if (!b) continue;
    b.prevX = b.x;
    b.prevY = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.ttl -= dt;

    // Wrap bullets across screen edges (resetting prev to avoid cross-screen line sweep)
    let wrapped = false;
    if (b.x < 0) {
      b.x += width;
      wrapped = true;
    } else if (b.x > width) {
      b.x -= width;
      wrapped = true;
    }
    if (b.y < 0) {
      b.y += height;
      wrapped = true;
    } else if (b.y > height) {
      b.y -= height;
      wrapped = true;
    }
    if (wrapped) {
      b.prevX = b.x;
      b.prevY = b.y;
    }

    if (b.ttl <= 0) {
      bullets.splice(i, 1);
    }
  }

  // Update shards
  for (const s of shards) {
    s.x = wrapCoord(s.x + s.vx * dt, width, s.radius);
    s.y = wrapCoord(s.y + s.vy * dt, height, s.radius);
    s.angle += s.spin * dt;
  }

  // Swept bullet vs shard collisions
  for (let bi = bullets.length - 1; bi >= 0; bi--) {
    const b = bullets[bi];
    if (!b) continue;
    let hit = false;

    for (let si = shards.length - 1; si >= 0; si--) {
      const s = shards[si];
      if (!s) continue;
      if (segmentIntersectsCircle(b.prevX, b.prevY, b.x, b.y, s.x, s.y, s.radius * 0.96)) {
        shards.splice(si, 1);
        splitShard(s, isAttract);
        hit = true;
        break;
      }
    }

    if (hit) {
      bullets.splice(bi, 1);
    }
  }

  // Ship vs shard collisions
  if (ship.alive) {
    for (let si = shards.length - 1; si >= 0; si--) {
      const s = shards[si];
      if (!s) continue;
      const dist = Math.hypot(s.x - ship.x, s.y - ship.y);
      const hitRadius = (ship.shieldTime > 0 ? ship.radius + 9 : ship.radius * 0.82) + s.radius * 0.85;

      if (dist < hitRadius) {
        if (ship.shieldTime > 0) {
          // Forgiving shield bounce + split!
          const nx = (s.x - ship.x) / (dist || 1);
          const ny = (s.y - ship.y) / (dist || 1);
          ship.vx -= nx * 130;
          ship.vy -= ny * 130;
          ship.shieldTime = Math.max(0, ship.shieldTime - 1.1);
          shards.splice(si, 1);
          splitShard(s, isAttract);
          if (!isAttract) synth.shieldHit();
        } else {
          // Ship destroyed
          emitBurst(ship.x, ship.y, 28, true);
          shakeAmount = 12;
          ship.alive = false;
          ship.thrusting = false;
          shards.splice(si, 1);
          splitShard(s, isAttract);

          if (isAttract) {
            ship.respawnTimer = 1.4;
          } else {
            lives.value -= 1;
            synth.explosion('large');
            if (lives.value <= 0) {
              mode.value = 'gameover';
              void recordHighScore(score.value, wave.value);
              ship.respawnTimer = 2.0;
            } else {
              ship.respawnTimer = 1.5;
            }
          }
        }
        break;
      }
    }
  }

  // Next wave check
  if (shards.length === 0) {
    if (isAttract) {
      spawnWave(2);
    } else {
      wave.value += 1;
      ship.shieldTime = Math.max(ship.shieldTime, 1.8);
      spawnWave(wave.value);
    }
  }

  // Update particles & floating popups
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    if (!p) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }

  for (let i = popups.length - 1; i >= 0; i--) {
    const pop = popups[i];
    if (!pop) continue;
    pop.y -= 28 * dt;
    pop.life -= dt;
    if (pop.life <= 0) popups.splice(i, 1);
  }
}

function renderCanvas(): void {
  const canvas = canvasRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Phosphor trail vs crisp clear
  if (phosphorGlow.value) {
    ctx.fillStyle = 'rgba(7, 9, 17, 0.42)';
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.fillStyle = '#070911';
    ctx.fillRect(0, 0, width, height);
  }

  ctx.save();

  // Apply camera shake
  if (shakeAmount > 0.2) {
    const sx = (Math.random() - 0.5) * shakeAmount * 1.8;
    const sy = (Math.random() - 0.5) * shakeAmount * 1.8;
    ctx.translate(sx, sy);
  }

  if (phosphorGlow.value) {
    ctx.shadowBlur = 10;
    ctx.shadowColor = 'rgba(82, 91, 255, 0.45)';
  }

  // Render shards
  ctx.lineWidth = 1.4;
  for (const s of shards) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.strokeStyle = s.tier === 'small' ? '#818CF8' : '#E2E8F0';
    ctx.beginPath();
    const count = s.vertices.length;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const r = s.radius * (s.vertices[i] ?? 1);
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // Render bullets
  ctx.strokeStyle = '#F4F6FF';
  ctx.lineWidth = 2;
  for (const b of bullets) {
    ctx.beginPath();
    ctx.moveTo(b.prevX, b.prevY);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Render particles (architectural vector line sparks)
  ctx.lineWidth = 1.3;
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.strokeStyle = p.accent
      ? `rgba(129, 140, 248, ${alpha})`
      : `rgba(244, 246, 255, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - Math.cos(p.angle) * p.length, p.y - Math.sin(p.angle) * p.length);
    ctx.stroke();
  }

  // Render ship
  if (ship.alive) {
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);

    // Thruster flame
    if (ship.thrusting && Math.random() > 0.2) {
      ctx.strokeStyle = '#818CF8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-10, -5);
      ctx.lineTo(-20 - Math.random() * 9, 0);
      ctx.lineTo(-10, 5);
      ctx.stroke();
    }

    // Ship vector hull
    ctx.strokeStyle = '#F4F6FF';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-12, -10);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-12, 10);
    ctx.closePath();
    ctx.stroke();

    // Temporary shield ring
    if (ship.shieldTime > 0) {
      const pulse = 0.35 + Math.min(0.55, ship.shieldTime * 0.2);
      ctx.strokeStyle = `rgba(82, 91, 255, ${pulse})`;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, ship.radius + 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  // Floating score popups
  ctx.shadowBlur = 0;
  ctx.font = '600 11px "JetBrains Mono Variable", monospace';
  ctx.textAlign = 'center';
  for (const pop of popups) {
    ctx.fillStyle = `rgba(165, 180, 252, ${Math.min(1, pop.life * 1.4)})`;
    ctx.fillText(pop.text, pop.x, pop.y);
  }

  // Wave banner during live play
  if (mode.value === 'playing' && waveBannerTimer > 0) {
    ctx.fillStyle = `rgba(244, 246, 255, ${Math.min(1, waveBannerTimer)})`;
    ctx.font = '600 13px "JetBrains Mono Variable", monospace';
    ctx.fillText(`ONDA ${String(wave.value).padStart(2, '0')}`, width / 2, 48);
  }

  ctx.restore();
}

function gameLoop(timestamp: number): void {
  if (!lastTime) lastTime = timestamp;
  const dt = Math.min(0.05, (timestamp - lastTime) / 1000);
  lastTime = timestamp;

  updateSimulation(dt);
  renderCanvas();

  animFrameId = window.requestAnimationFrame(gameLoop);
}

function resizeCanvas(): void {
  if (!containerRef.value || !canvasRef.value) return;
  const rect = containerRef.value.getBoundingClientRect();
  width = Math.max(640, Math.floor(rect.width));
  height = Math.max(420, Math.floor(rect.height));
  canvasRef.value.width = width;
  canvasRef.value.height = height;
}

function onKeyDown(e: KeyboardEvent): void {
  const code = e.code;

  if (code === 'KeyM') {
    e.preventDefault();
    void toggleMute();
    return;
  }
  if (code === 'KeyB') {
    e.preventDefault();
    phosphorGlow.value = !phosphorGlow.value;
    return;
  }
  if (code === 'KeyP') {
    e.preventDefault();
    togglePause();
    return;
  }
  if (code === 'Escape') {
    e.preventDefault();
    if (mode.value === 'playing' || mode.value === 'paused') {
      startAttractDemo();
    } else {
      closeTab();
    }
    return;
  }

  if (mode.value === 'attract' || mode.value === 'gameover') {
    if (code === 'Enter' || code === 'Space') {
      e.preventDefault();
      startNewGame();
    }
    return;
  }

  if (code === 'ArrowLeft' || code === 'KeyA') {
    e.preventDefault();
    keys.left = true;
  } else if (code === 'ArrowRight' || code === 'KeyD') {
    e.preventDefault();
    keys.right = true;
  } else if (code === 'ArrowUp' || code === 'KeyW') {
    e.preventDefault();
    keys.thrust = true;
  } else if (code === 'Space' || code === 'ControlLeft' || code === 'ControlRight') {
    e.preventDefault();
    keys.fire = true;
  } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'ArrowDown' || code === 'KeyS') {
    e.preventDefault();
    keys.hyperspace = true;
  }
}

function onKeyUp(e: KeyboardEvent): void {
  const code = e.code;
  if (code === 'ArrowLeft' || code === 'KeyA') keys.left = false;
  else if (code === 'ArrowRight' || code === 'KeyD') keys.right = false;
  else if (code === 'ArrowUp' || code === 'KeyW') keys.thrust = false;
  else if (code === 'Space' || code === 'ControlLeft' || code === 'ControlRight') keys.fire = false;
  else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'ArrowDown' || code === 'KeyS') {
    keys.hyperspace = false;
  }
}

onMounted(async () => {
  // Enforce single Lex Orbit tab per session
  try {
    const currentTab = await chrome.tabs.getCurrent();
    const notesUrl = chrome.runtime.getURL('notes.html');
    const openTabs = await chrome.tabs.query({ url: [notesUrl, `${notesUrl}*`] });
    const other = openTabs.find(
      (t) =>
        t.id !== undefined &&
        currentTab?.id !== undefined &&
        t.id !== currentTab.id &&
        t.url === currentTab.url,
    );
    if (other && other.id !== undefined) {
      if (other.windowId !== undefined && chrome.windows?.update) {
        await chrome.windows.update(other.windowId, { focused: true }).catch(() => undefined);
      }
      await chrome.tabs.update(other.id, { active: true });
      if (currentTab?.id !== undefined) {
        await chrome.tabs.remove(currentTab.id);
      }
      return;
    }
  } catch {
    // Ignore outside extension tab context
  }

  try {
    highScores.value = await getStorageValue('orbitHighScores');
    muted.value = await getStorageValue('orbitMuted');
    synth.muted = muted.value;
  } catch {
    // Ignore
  }

  resizeCanvas();
  startAttractDemo();

  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  animFrameId = window.requestAnimationFrame(gameLoop);
});

onBeforeUnmount(() => {
  window.cancelAnimationFrame(animFrameId);
  window.removeEventListener('resize', resizeCanvas);
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('keyup', onKeyUp);
});
</script>

<template>
  <div class="flex h-screen flex-col overflow-hidden bg-[var(--bg-0)] text-[var(--fg-0)] select-none">
    <!-- Barra superior de telemetria -->
    <header
      class="flex h-13 shrink-0 items-center justify-between border-b border-[var(--line)] bg-[var(--bg-0)] px-6"
    >
      <div class="flex items-center gap-3">
        <img :src="whiteHoleUrl" alt="Lex" class="h-7 w-7 opacity-90" />
        <span class="font-brand-lex text-base font-bold uppercase tracking-[0.12em]">Lex</span>
        <span class="font-mono-lex text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--lex-300)]">
          Orbit
        </span>
      </div>

      <!-- Placar e vidas -->
      <div class="flex items-center gap-7 font-mono-lex">
        <div class="flex items-baseline gap-2">
          <span class="text-[10px] uppercase tracking-[0.12em] text-[var(--fg-3)]">Pontos</span>
          <span class="text-base font-bold text-[var(--fg-0)]">
            {{ String(score).padStart(6, '0') }}
          </span>
        </div>

        <div class="flex items-baseline gap-2">
          <span class="text-[10px] uppercase tracking-[0.12em] text-[var(--fg-3)]">Recorde</span>
          <span class="text-sm font-semibold text-[var(--lex-300)]">
            {{ String(bestScore).padStart(6, '0') }}
          </span>
        </div>

        <div class="flex items-baseline gap-2">
          <span class="text-[10px] uppercase tracking-[0.12em] text-[var(--fg-3)]">Onda</span>
          <span class="text-sm font-semibold text-[var(--fg-1)]">
            {{ String(wave).padStart(2, '0') }}
          </span>
        </div>

        <!-- Vidas em ícones vetoriais -->
        <div class="flex items-center gap-1.5" title="Naves restantes">
          <svg
            v-for="n in lives"
            :key="n"
            viewBox="-12 -14 24 28"
            class="h-4 w-4 text-[var(--fg-0)]"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
          >
            <path d="M 0 -12 L -9 10 L 0 5 L 9 10 Z" />
          </svg>
        </div>
      </div>

      <!-- Controles de ambiente -->
      <div class="flex items-center gap-1.5">
        <button
          type="button"
          title="Alternar brilho vetorial (B)"
          class="flex h-8 items-center gap-1.5 border border-[var(--line)] px-2.5 font-mono-lex text-[11px] transition-colors cursor-pointer"
          :class="
            phosphorGlow
              ? 'border-[var(--lex-400)]/50 bg-[var(--lex-500)]/15 text-[var(--fg-0)]'
              : 'text-[var(--fg-3)] hover:text-[var(--fg-1)]'
          "
          @click="phosphorGlow = !phosphorGlow"
        >
          <Sparkles class="h-3.5 w-3.5" />
          CRT
        </button>

        <button
          type="button"
          title="Som (M)"
          class="flex h-8 w-8 items-center justify-center border border-[var(--line)] text-[var(--fg-2)] transition-colors hover:text-[var(--fg-0)] cursor-pointer"
          @click="toggleMute"
        >
          <VolumeX v-if="muted" class="h-4 w-4 text-[var(--fg-3)]" />
          <Volume2 v-else class="h-4 w-4" />
        </button>

        <button
          v-if="mode === 'playing' || mode === 'paused'"
          type="button"
          title="Pausar (P)"
          class="flex h-8 w-8 items-center justify-center border border-[var(--line)] text-[var(--fg-2)] transition-colors hover:text-[var(--fg-0)] cursor-pointer"
          @click="togglePause"
        >
          <Play v-if="mode === 'paused'" class="h-4 w-4 text-[var(--lex-300)]" />
          <Pause v-else class="h-4 w-4" />
        </button>

        <button
          type="button"
          title="Fechar (ESC)"
          class="flex h-8 w-8 items-center justify-center border border-[var(--line)] text-[var(--fg-2)] transition-colors hover:text-[var(--err)] cursor-pointer"
          @click="closeTab"
        >
          <X class="h-4 w-4" />
        </button>
      </div>
    </header>

    <!-- Arena vetorial com moldura arquitetural .draft-frame -->
    <main class="flex min-h-0 flex-1 p-5">
      <div
        ref="containerRef"
        class="draft-frame relative flex-1 overflow-hidden bg-[#070911]"
        @mousedown="onCanvasMouseDown"
        @mouseup="onCanvasMouseUp"
        @mouseleave="onCanvasMouseUp"
      >
        <canvas ref="canvasRef" class="block h-full w-full" />

        <!-- Overlay: Modo Atração / Fim de Jogo -->
        <div
          v-if="mode === 'attract' || mode === 'gameover'"
          class="absolute inset-0 flex items-center justify-center bg-[#070911]/55 backdrop-blur-[1px]"
        >
          <div class="draft-frame draft-frame--accent w-[440px] bg-[#070911]/94 p-7 text-center">
            <div class="font-mono-lex text-[10px] uppercase tracking-[0.22em] text-[var(--lex-300)]">
              {{ mode === 'gameover' ? 'Sinal encerrado' : 'Easter Egg · Simulação Vetorial' }}
            </div>

            <h1 class="mt-1.5 text-2xl font-bold uppercase tracking-[0.14em] text-[var(--fg-0)]">
              {{ mode === 'gameover' ? 'Fim de Órbita' : 'Lex Orbit' }}
            </h1>

            <p v-if="mode === 'gameover'" class="mt-2 font-mono-lex text-sm text-[var(--fg-1)]">
              Pontuação final: <strong class="text-[var(--lex-300)]">{{ score }}</strong> · Onda
              {{ wave }}
            </p>
            <p v-else class="mt-1.5 text-xs text-[var(--fg-2)]">
              Navegação inercial com escudo de entrada e salto de hiperespaço
            </p>

            <!-- Top 5 Recordes Locais -->
            <div
              v-if="highScores.length > 0"
              class="mt-5 border-t border-b border-[var(--line)] py-3 text-left font-mono-lex text-xs"
            >
              <div class="mb-1.5 text-[10px] uppercase tracking-[0.14em] text-[var(--fg-3)]">
                Melhores órbitas
              </div>
              <div
                v-for="(hs, idx) in highScores"
                :key="`${hs.score}-${idx}`"
                class="flex items-center justify-between py-0.5"
              >
                <span class="text-[var(--fg-3)]">0{{ idx + 1 }}</span>
                <span class="font-semibold text-[var(--fg-0)]">
                  {{ String(hs.score).padStart(6, '0') }}
                </span>
                <span class="text-[11px] text-[var(--fg-3)]">Onda {{ hs.wave }} · {{ hs.date }}</span>
              </div>
            </div>

            <div class="mt-6 flex justify-center">
              <BaseButton size="lg" @click="startNewGame">
                {{ mode === 'gameover' ? 'Jogar novamente (Enter)' : 'Iniciar órbita (Enter)' }}
              </BaseButton>
            </div>

            <div class="mt-5 grid grid-cols-2 gap-y-1.5 border-t border-[var(--line-subtle)] pt-4 text-left font-mono-lex text-[11px] text-[var(--fg-3)]">
              <span><strong class="text-[var(--fg-1)]">A / D · ← / →</strong> Girar</span>
              <span><strong class="text-[var(--fg-1)]">W · ↑</strong> Propulsão</span>
              <span><strong class="text-[var(--fg-1)]">Espaço / Clique</strong> Disparar</span>
              <span><strong class="text-[var(--fg-1)]">Shift / S</strong> Hiperespaço</span>
            </div>
          </div>
        </div>

        <!-- Overlay: Pausa -->
        <div
          v-if="mode === 'paused'"
          class="absolute inset-0 flex items-center justify-center bg-[#070911]/70"
        >
          <div class="draft-frame bg-[#070911] px-8 py-6 text-center">
            <div class="font-mono-lex text-xs uppercase tracking-[0.2em] text-[var(--lex-300)]">
              Simulação pausada
            </div>
            <div class="mt-4 flex items-center gap-3">
              <BaseButton @click="togglePause">Continuar (P)</BaseButton>
              <BaseButton variant="secondary" @click="startAttractDemo">Menu (ESC)</BaseButton>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>
