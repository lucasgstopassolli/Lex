<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Coins, HelpCircle, Play, Sparkles } from 'lucide-vue-next';
import BaseButton from '@/components/ui/BaseButton.vue';
import {
  CONSUMABLES,
  DRONES,
  MAX_CAMPAIGN_CORES,
  POWER_DEFS,
  RELICS,
  RESOURCE_GUIDES,
  UPGRADES,
  WEAPONS,
  type DroneId,
  type PowerKind,
  type ResourceGuideId,
} from '@/features/orbit/orbit.data';
import {
  buyConsumable,
  buyDrone,
  buyOrEquipWeapon,
  buyRelic,
  buySlot,
  buyUpgrade,
  droneLevel,
  nextDroneCost,
  nextSlotCost,
  nextUpgradeCost,
  toggleDrone,
  upgradeLevel,
  type OrbitSave,
} from '@/features/orbit/orbit.save';
import { drawSprite, getSprite } from '@/features/orbit/orbit.sprites';

const props = defineProps<{
  save: OrbitSave;
  inCampaign: boolean;
  continueLabel: string;
  quote: string;
}>();

const emit = defineEmits<{
  (e: 'changed', ok: boolean, kind?: string): void;
  (e: 'continue'): void;
}>();

type Tab = 'upgrades' | 'weapons' | 'drones' | 'supplies' | 'relics';
const tab = ref<Tab>('upgrades');

const tabs = computed<{ id: Tab; label: string; badge?: string }[]>(() => [
  { id: 'upgrades', label: 'Melhorias' },
  { id: 'weapons', label: 'Armas' },
  { id: 'drones', label: 'Drones' },
  { id: 'supplies', label: 'Suprimentos' },
  {
    id: 'relics',
    label: 'Relíquias',
    badge: props.save.campaign.started && !props.save.campaign.finished
      ? `${props.save.campaign.cores}◈`
      : '◈',
  },
]);

type InspectFocus =
  | { kind: 'upgrade'; id: string }
  | { kind: 'weapon'; id: string }
  | { kind: 'drone'; id: DroneId }
  | { kind: 'slot' }
  | { kind: 'consumable'; id: 'repair' | 'nova' }
  | { kind: 'relic'; id: string }
  | { kind: 'resource'; id: ResourceGuideId };

const focus = ref<InspectFocus>({ kind: 'upgrade', id: 'cannon' });
const previewLevel = ref<number>(1);
const previewPower = ref<PowerKind>('triple');
const manualPulse = ref(0);

watch(tab, (nextTab) => {
  if (nextTab === 'upgrades') focus.value = { kind: 'upgrade', id: UPGRADES[0]?.id ?? 'cannon' };
  else if (nextTab === 'weapons') focus.value = { kind: 'weapon', id: props.save.weapon };
  else if (nextTab === 'drones') focus.value = { kind: 'drone', id: 'sentinel' };
  else if (nextTab === 'supplies') focus.value = { kind: 'consumable', id: 'repair' };
  else if (nextTab === 'relics') focus.value = { kind: 'relic', id: RELICS[0]?.id ?? 'heart' };
});

watch(focus, (f) => {
  if (f.kind === 'drone') {
    previewLevel.value = Math.max(1, droneLevel(props.save, f.id));
  }
});

const credits = computed(() => props.save.credits);
const campaignActive = computed(
  () => props.inCampaign || (props.save.campaign.started && !props.save.campaign.finished),
);

function selectFocus(next: InspectFocus): void {
  focus.value = next;
  manualPulse.value = 1;
}

function act(fn: () => boolean, tag?: string): void {
  emit('changed', fn(), tag);
}

function pips(level: number, max: number): string {
  return '■'.repeat(level) + '□'.repeat(Math.max(0, max - level));
}

function isFocused(kind: InspectFocus['kind'], id?: string): boolean {
  if (focus.value.kind !== kind) return false;
  if (id === undefined) return true;
  return 'id' in focus.value && focus.value.id === id;
}

/* --------------------- Metadados do Inspetor Lateral --------------------- */

const inspectCard = computed(() => {
  const f = focus.value;
  if (f.kind === 'resource') {
    const g = RESOURCE_GUIDES[f.id];
    return {
      tag: g.scope,
      title: `${g.symbol} ${g.name}`,
      color: g.color,
      desc: g.summary,
      lore: '',
      bullets: g.details,
      stats: [] as { label: string; pct: number; text: string }[],
    };
  }
  if (f.kind === 'upgrade') {
    const u = UPGRADES.find((x) => x.id === f.id) ?? UPGRADES[0]!;
    const lv = upgradeLevel(props.save, u.id);
    return {
      tag: `Melhoria Base · Créditos Globais (¢)`,
      title: u.name,
      color: '#818CF8',
      desc: u.desc(lv),
      lore: u.lore,
      bullets: [
        `Progresso: Nível ${lv}/${u.costs.length} (${u.statLabel(lv)})`,
        'Permanente: vale na Campanha, no Modo Livre e nas Expedições.',
      ],
      stats: [
        {
          label: 'Nível atual',
          pct: (lv / u.costs.length) * 100,
          text: `${lv}/${u.costs.length}`,
        },
      ],
    };
  }
  if (f.kind === 'weapon') {
    const w = WEAPONS.find((x) => x.id === f.id) ?? WEAPONS[0]!;
    const dps = (w.damage * w.pellets) / w.cooldown;
    return {
      tag: 'Armamento Principal · Créditos Globais (¢)',
      title: w.name,
      color: w.color,
      desc: w.desc,
      lore: w.lore,
      bullets: [
        w.pierce > 0
          ? `Perfuração: atravessa até ${w.pierce + 1} alvos alinhados.`
          : w.homing
            ? 'Guiado: curva automaticamente em direção ao inimigo mais próximo.'
            : w.pellets > 1
              ? `Disparo múltiplo: ${w.pellets} projéteis simultâneos.`
              : 'Feixe linear concentrado de resposta imediata.',
      ],
      stats: [
        { label: 'Dano / tiro', pct: Math.min(100, ((w.damage * w.pellets) / 4.3) * 100), text: `${(w.damage * w.pellets).toFixed(1)}` },
        { label: 'Cadência', pct: Math.min(100, (0.15 / w.cooldown) * 100), text: `${(1 / w.cooldown).toFixed(1)}/s` },
        { label: 'DPS base', pct: Math.min(100, (dps / 11) * 100), text: dps.toFixed(1) },
        { label: 'Alcance', pct: Math.min(100, ((w.speed * w.ttl) / 820) * 100), text: `${Math.round(w.speed * w.ttl)}px` },
      ],
    };
  }
  if (f.kind === 'drone') {
    const d = DRONES.find((x) => x.id === f.id) ?? DRONES[0]!;
    const lv = previewLevel.value;
    return {
      tag: 'Ajudante Orbital · Créditos Globais (¢)',
      title: `${d.name} (Simulando Nv.${lv})`,
      color: d.color,
      desc: d.desc(lv),
      lore: d.lore,
      bullets: [
        `Seu nível comprado: ${droneLevel(props.save, d.id)}/3`,
        'Use os botões Nv.1 / Nv.2 / Nv.3 acima da tela para comparar a evolução antes de comprar!',
      ],
      stats: [
        { label: 'Eficiência', pct: (lv / 3) * 100, text: `Nível ${lv}/3` },
      ],
    };
  }
  if (f.kind === 'slot') {
    return {
      tag: 'Anel de Acoplamento · Créditos Globais (¢)',
      title: 'Expansão de Slots de Drone',
      color: '#A5B4FC',
      desc: `Permite orbitar até ${props.save.slots} drones ao mesmo tempo (máx. 3).`,
      lore: 'Trilhos giroscópicos que sincronizam múltiplos satélites sem interferência magnética.',
      bullets: ['Equipar 3 drones ao mesmo tempo desbloqueia a conquista Esquadrão Orbital.'],
      stats: [{ label: 'Capacidade', pct: (props.save.slots / 3) * 100, text: `${props.save.slots}/3` }],
    };
  }
  if (f.kind === 'consumable') {
    const c = CONSUMABLES[f.id];
    return {
      tag: 'Suprimento Tático · Créditos Globais (¢)',
      title: c.name,
      color: f.id === 'nova' ? '#F472B6' : '#4ADE80',
      desc: c.desc,
      lore: c.lore,
      bullets: [
        `Estoque atual: ${props.save[f.id]}/${c.max}`,
        'Clique em "Testar na Bancada" para ver o efeito em tempo real!',
      ],
      stats: [
        { label: 'Estoque', pct: (props.save[f.id] / c.max) * 100, text: `${props.save[f.id]}/${c.max}` },
      ],
    };
  }
  const rel = RELICS.find((x) => x.id === f.id) ?? RELICS[0]!;
  return {
    tag: 'Relíquia de Campanha · Núcleos Não Renováveis (◈)',
    title: rel.name,
    color: rel.color,
    desc: rel.desc,
    lore: rel.lore,
    bullets: [
      `Custo: ${rel.cost} Núcleo(s) de Arquivo ◈ (limite de ${MAX_CAMPAIGN_CORES}◈ em toda a campanha).`,
      'Exclusivo da campanha atual: não funciona no Modo Livre e reseta ao iniciar uma Nova Campanha.',
    ],
    stats: [],
  };
});

/* --------------------- Mini-Canvas de Simulação ao Vivo ------------------ */

const simCanvas = ref<HTMLCanvasElement | null>(null);
let simRaf = 0;
let simLast = 0;
let simAimAngle = 0;
let simMouseInside = false;

interface SimBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ttl: number;
  color: string;
  friendly: boolean;
  homing: boolean;
  pierce: number;
}

interface SimCoin {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

let simBullets: SimBullet[] = [];
let simCoins: SimCoin[] = [];
let simFireCd = 0;
let simDroneCd = 0;
let simEnemyCd = 0;
let simClock = 0;
let simRingR = 0;
let simShipX = 82;
let simShipY = 88;

function triggerManualTest(): void {
  manualPulse.value = 1.2;
  const f = focus.value;
  if (f.kind === 'consumable' && f.id === 'nova') {
    simRingR = 8;
    simBullets = simBullets.filter((b) => b.friendly);
  } else if (f.kind === 'upgrade' && f.id === 'hyper') {
    simShipX = 55 + Math.random() * 140;
    simShipY = 45 + Math.random() * 86;
  } else {
    simFireCd = 0;
  }
}

function onSimMouseMove(e: MouseEvent): void {
  const c = simCanvas.value;
  if (!c) return;
  const rect = c.getBoundingClientRect();
  const mx = ((e.clientX - rect.left) / rect.width) * c.width;
  const my = ((e.clientY - rect.top) / rect.height) * c.height;
  simAimAngle = Math.atan2(my - simShipY, mx - simShipX);
  simMouseInside = true;
}

function onSimMouseLeave(): void {
  simMouseInside = false;
}

function stepSimulation(dt: number): void {
  const c = simCanvas.value;
  if (!c) return;
  const ctx = c.getContext('2d');
  if (!ctx) return;

  const W = c.width;
  const H = c.height;
  simClock += dt;
  if (manualPulse.value > 0) manualPulse.value = Math.max(0, manualPulse.value - dt);

  if (focus.value.kind !== 'upgrade' || focus.value.id !== 'hyper') {
    simShipX += (78 - simShipX) * Math.min(1, dt * 6);
    simShipY += (H / 2 - simShipY) * Math.min(1, dt * 6);
  }
  if (!simMouseInside) {
    simAimAngle = Math.sin(simClock * 1.4) * 0.22;
  }

  // Fundo estilo bancada holográfica pixel art
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#070911';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(82, 91, 255, 0.12)';
  ctx.lineWidth = 1;
  const gridShift = (simClock * (focus.value.kind === 'upgrade' && focus.value.id === 'thrust' ? 95 : 22)) % 24;
  for (let gx = -gridShift; gx < W; gx += 24) {
    ctx.beginPath();
    ctx.moveTo(Math.round(gx), 0);
    ctx.lineTo(Math.round(gx), H);
    ctx.stroke();
  }
  for (let gy = 0; gy < H; gy += 24) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }

  const targetX = W - 56;
  const targetY = H / 2 + Math.sin(simClock * 2.1) * 38;
  const f = focus.value;

  // Lógica específica por foco
  if (f.kind === 'weapon' || (f.kind === 'upgrade' && (f.id === 'cannon' || f.id === 'rate'))) {
    const w =
      f.kind === 'weapon'
        ? (WEAPONS.find((x) => x.id === f.id) ?? WEAPONS[0]!)
        : (WEAPONS.find((x) => x.id === props.save.weapon) ?? WEAPONS[0]!);
    const rateBoost =
      f.kind === 'upgrade' && f.id === 'rate'
        ? 1 + 0.08 * Math.max(1, upgradeLevel(props.save, 'rate') + 1)
        : 1;
    simFireCd -= dt;
    if (simFireCd <= 0) {
      simFireCd = w.cooldown / rateBoost;
      for (let i = 0; i < w.pellets; i++) {
        const off =
          w.pellets > 1 && w.spread > 0 ? -w.spread / 2 + (w.spread * i) / (w.pellets - 1) : 0;
        const lat = w.parallel > 0 ? (i - (w.pellets - 1) / 2) * w.parallel : 0;
        const a = simAimAngle + off;
        const perp = simAimAngle + Math.PI / 2;
        simBullets.push({
          x: simShipX + Math.cos(simAimAngle) * 16 + Math.cos(perp) * lat,
          y: simShipY + Math.sin(simAimAngle) * 16 + Math.sin(perp) * lat,
          vx: Math.cos(a) * (w.speed * 0.52),
          vy: Math.sin(a) * (w.speed * 0.52),
          ttl: w.ttl,
          color: w.color,
          friendly: true,
          homing: w.homing,
          pierce: w.pierce,
        });
      }
    }
    drawSprite(ctx, getSprite('hunter'), targetX, targetY, 3, Math.PI);
  } else if (f.kind === 'drone' || f.kind === 'slot') {
    const list: DroneId[] =
      f.kind === 'slot' ? ['sentinel', 'aegis', 'collector'] : [f.id];
    const lv = f.kind === 'slot' ? 2 : previewLevel.value;

    if (list.includes('sentinel')) {
      drawSprite(ctx, getSprite('scout'), targetX, targetY, 3, Math.PI);
      simDroneCd -= dt;
      if (simDroneCd <= 0) {
        simDroneCd = Math.max(0.3, 1.45 - lv * 0.33);
        const dx = simShipX + Math.cos(simClock * 2.4) * 32;
        const dy = simShipY + Math.sin(simClock * 2.4) * 32;
        const ang = Math.atan2(targetY - dy, targetX - dx);
        simBullets.push({
          x: dx,
          y: dy,
          vx: Math.cos(ang) * 280,
          vy: Math.sin(ang) * 280,
          ttl: 1.1,
          color: '#38BDF8',
          friendly: true,
          homing: false,
          pierce: 0,
        });
      }
    }
    if (list.includes('aegis')) {
      simEnemyCd -= dt;
      if (simEnemyCd <= 0) {
        simEnemyCd = Math.max(0.55, 1.5 - lv * 0.3);
        const ang = Math.atan2(simShipY - targetY, simShipX - targetX);
        simBullets.push({
          x: targetX,
          y: targetY,
          vx: Math.cos(ang) * 150,
          vy: Math.sin(ang) * 150,
          ttl: 2,
          color: '#FB7185',
          friendly: false,
          homing: false,
          pierce: 0,
        });
      }
      drawSprite(ctx, getSprite('shooter'), targetX, targetY, 3, 0);
    }
    if (list.includes('collector')) {
      if (simCoins.length < 6 && Math.random() < dt * 4) {
        simCoins.push({
          x: W - 30 - Math.random() * 80,
          y: 22 + Math.random() * (H - 44),
          vx: 0,
          vy: 0,
        });
      }
      const magR = 54 + lv * 22;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.25)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(simShipX, simShipY, magR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    list.forEach((dId, idx) => {
      const a = simClock * 2.4 + (idx / list.length) * Math.PI * 2;
      const dx = simShipX + Math.cos(a) * 32;
      const dy = simShipY + Math.sin(a) * 32;
      drawSprite(ctx, getSprite(`drone-${dId}`), dx, dy, 2);
      if (dId === 'aegis') {
        for (let bi = simBullets.length - 1; bi >= 0; bi--) {
          const b = simBullets[bi];
          if (b && !b.friendly && Math.hypot(b.x - dx, b.y - dy) < 22) {
            simBullets.splice(bi, 1);
          }
        }
      }
    });
  } else if (
    (f.kind === 'upgrade' && f.id === 'magnet') ||
    (f.kind === 'resource' && f.id === 'credits')
  ) {
    if (simCoins.length < 7 && Math.random() < dt * 5) {
      simCoins.push({
        x: W - 24 - Math.random() * 95,
        y: 20 + Math.random() * (H - 40),
        vx: 0,
        vy: 0,
      });
    }
    const magR = 64 + upgradeLevel(props.save, 'magnet') * 12;
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.28)';
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(simShipX, simShipY, magR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (f.kind === 'relic' || (f.kind === 'resource' && f.id === 'cores')) {
    const col =
      f.kind === 'relic'
        ? (RELICS.find((r) => r.id === f.id)?.color ?? '#38BDF8')
        : '#38BDF8';
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.45 + 0.25 * Math.sin(simClock * 4);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(simShipX, simShipY, 34 + Math.sin(simClock * 3) * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    drawSprite(ctx, getSprite('core'), targetX - 18, H / 2, 4, simClock * 1.4);
  } else if (
    (f.kind === 'resource' && f.id === 'powerups') ||
    (f.kind === 'upgrade' && f.id === 'luck')
  ) {
    const pDef = POWER_DEFS[previewPower.value];
    const px = Math.round(targetX - 16);
    const py = Math.round(H / 2 + Math.sin(simClock * 4) * 5);
    ctx.fillStyle = '#0B0D1A';
    ctx.fillRect(px - 14, py - 14, 28, 28);
    ctx.strokeStyle = pDef.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(px - 13, py - 13, 26, 26);
    ctx.fillStyle = pDef.color;
    ctx.font = '800 15px "JetBrains Mono Variable", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(pDef.label, px, py + 5);
  } else if (f.kind === 'consumable') {
    if (f.id === 'nova') {
      if (simEnemyCd <= 0) {
        simEnemyCd = 0.65;
        simBullets.push({
          x: W - 20,
          y: 25 + Math.random() * (H - 50),
          vx: -110,
          vy: 0,
          ttl: 2.4,
          color: '#FB7185',
          friendly: false,
          homing: false,
          pierce: 0,
        });
      }
      simEnemyCd -= dt;
      if (simRingR > 0) {
        simRingR += dt * 360;
        ctx.strokeStyle = '#F472B6';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(simShipX, simShipY, simRingR, 0, Math.PI * 2);
        ctx.stroke();
        simBullets = simBullets.filter(
          (b) => b.friendly || Math.hypot(b.x - simShipX, b.y - simShipY) > simRingR,
        );
        if (simRingR > W) simRingR = 0;
      }
    } else {
      // Placas de casco regenerando
      const total = 5;
      const filled = Math.min(total, 2 + (Math.floor(simClock * 1.6) % 4));
      for (let i = 0; i < total; i++) {
        ctx.fillStyle = i < filled ? '#4ADE80' : '#1E293B';
        ctx.fillRect(targetX - 42 + i * 16, Math.round(H / 2 - 7), 12, 14);
      }
    }
  }

  // Atualiza moedas simuladas
  for (let i = simCoins.length - 1; i >= 0; i--) {
    const coin = simCoins[i]!;
    const dx = simShipX - coin.x;
    const dy = simShipY - coin.y;
    const d = Math.hypot(dx, dy) || 1;
    coin.vx += (dx / d) * 260 * dt;
    coin.vy += (dy / d) * 260 * dt;
    coin.x += coin.vx * dt;
    coin.y += coin.vy * dt;
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(Math.round(coin.x) - 4, Math.round(coin.y) - 4, 8, 8);
    ctx.fillStyle = '#FEF9C3';
    ctx.fillRect(Math.round(coin.x) - 3, Math.round(coin.y) - 3, 3, 3);
    if (d < 16) simCoins.splice(i, 1);
  }

  // Atualiza projéteis simulados
  for (let i = simBullets.length - 1; i >= 0; i--) {
    const b = simBullets[i]!;
    if (b.homing) {
      const cur = Math.atan2(b.vy, b.vx);
      const want = Math.atan2(targetY - b.y, targetX - b.x);
      let diff = want - cur;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const na = cur + Math.max(-4.5 * dt, Math.min(4.5 * dt, diff));
      const sp = Math.hypot(b.vx, b.vy);
      b.vx = Math.cos(na) * sp;
      b.vy = Math.sin(na) * sp;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.ttl -= dt;
    ctx.fillStyle = b.color;
    ctx.fillRect(Math.round(b.x) - 3, Math.round(b.y) - 2, b.friendly ? 8 : 6, b.friendly ? 3 : 6);

    const hitTarget = b.friendly && Math.hypot(b.x - targetX, b.y - targetY) < 16;
    if (hitTarget && b.pierce <= 0) {
      simBullets.splice(i, 1);
      continue;
    }
    if (b.ttl <= 0 || b.x < -10 || b.x > W + 10 || b.y < -10 || b.y > H + 10) {
      simBullets.splice(i, 1);
    }
  }

  // Chama do propulsor e nave Lex
  ctx.save();
  ctx.translate(simShipX, simShipY);
  ctx.rotate(simAimAngle);
  const thrustLen = f.kind === 'upgrade' && f.id === 'thrust' ? 18 : 10;
  ctx.fillStyle = '#FB923C';
  ctx.fillRect(-16 - thrustLen, -3, thrustLen, 6);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(-14 - Math.round(thrustLen * 0.6), -1.5, Math.round(thrustLen * 0.6), 3);
  ctx.restore();

  drawSprite(ctx, getSprite('ship'), simShipX, simShipY, 3, simAimAngle);

  if (
    (f.kind === 'upgrade' && (f.id === 'hull' || f.id === 'hyper')) ||
    (f.kind === 'relic' && f.id === 'phase')
  ) {
    ctx.strokeStyle = 'rgba(129, 140, 248, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(simShipX, simShipY, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function simLoop(ts: number): void {
  if (!simLast) simLast = ts;
  const dt = Math.min(0.05, (ts - simLast) / 1000);
  simLast = ts;
  stepSimulation(dt);
  simRaf = window.requestAnimationFrame(simLoop);
}

onMounted(() => {
  simLast = 0;
  simRaf = window.requestAnimationFrame(simLoop);
});

onBeforeUnmount(() => {
  window.cancelAnimationFrame(simRaf);
});
</script>

<template>
  <div class="absolute inset-0 z-20 flex items-center justify-center bg-[#070911]/90 p-4">
    <div
      class="draft-frame draft-frame--accent flex max-h-full w-full max-w-[1040px] flex-col bg-[#0B0D1A] p-5"
    >
      <!-- Cabeçalho + Pílulas Interativas de Recursos -->
      <header
        class="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3"
      >
        <div>
          <div class="font-mono-lex text-[10px] uppercase tracking-[0.22em] text-[var(--lex-300)]">
            Posto Âncora · Oficina Interativa
          </div>
          <div class="mt-0.5 text-sm italic text-[#FACC15]">“{{ quote }}”</div>
        </div>

        <!-- Clique em qualquer recurso para saber tudo sobre ele -->
        <div class="flex flex-wrap items-center gap-2 font-mono-lex">
          <button
            type="button"
            title="Clique para inspecionar como funcionam os Créditos Globais"
            class="flex cursor-pointer items-center gap-2 border px-3 py-1.5 text-xs transition-colors"
            :class="
              isFocused('resource', 'credits')
                ? 'border-[#FACC15] bg-[#FACC15]/15 text-[#FACC15]'
                : 'border-[var(--line)] text-[#FACC15] hover:border-[#FACC15]/60'
            "
            @click="selectFocus({ kind: 'resource', id: 'credits' })"
          >
            <Coins class="h-4 w-4" />
            <span class="font-bold">{{ credits }} ¢</span>
            <span class="text-[10px] uppercase text-[var(--fg-3)]">Global</span>
            <HelpCircle class="h-3.5 w-3.5 opacity-70" />
          </button>

          <button
            type="button"
            title="Clique para inspecionar os Núcleos de Arquivo (exclusivos e não renováveis da campanha)"
            class="flex cursor-pointer items-center gap-2 border px-3 py-1.5 text-xs transition-colors"
            :class="
              isFocused('resource', 'cores')
                ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                : 'border-[var(--line)] text-[#38BDF8] hover:border-[#38BDF8]/60'
            "
            @click="selectFocus({ kind: 'resource', id: 'cores' })"
          >
            <span class="text-sm font-bold">◈ {{ save.campaign.cores }}</span>
            <span class="text-[10px] uppercase text-[var(--fg-3)]">
              {{
                campaignActive
                  ? `Campanha (${save.campaign.claimedCoreSources.length}/${MAX_CAMPAIGN_CORES})`
                  : 'Só Campanha'
              }}
            </span>
            <HelpCircle class="h-3.5 w-3.5 opacity-70" />
          </button>

          <button
            type="button"
            title="Guia de Cápsulas Táticas (Power-ups)"
            class="flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 text-xs transition-colors"
            :class="
              isFocused('resource', 'powerups')
                ? 'border-[#4ADE80] bg-[#4ADE80]/15 text-[#4ADE80]'
                : 'border-[var(--line)] text-[var(--fg-2)] hover:text-[var(--fg-0)]'
            "
            @click="selectFocus({ kind: 'resource', id: 'powerups' })"
          >
            <Sparkles class="h-3.5 w-3.5 text-[#4ADE80]" />
            <span class="text-[10px] uppercase">Power-ups</span>
          </button>
        </div>
      </header>

      <!-- Abas -->
      <nav class="mt-3 flex flex-wrap gap-1.5">
        <button
          v-for="t in tabs"
          :key="t.id"
          type="button"
          class="flex cursor-pointer items-center gap-1.5 border px-3 py-1.5 font-mono-lex text-[11px] uppercase tracking-[0.12em] transition-colors"
          :class="
            tab === t.id
              ? 'border-[var(--lex-400)]/70 bg-[var(--lex-500)]/20 text-[var(--fg-0)]'
              : 'border-[var(--line)] text-[var(--fg-3)] hover:text-[var(--fg-1)]'
          "
          @click="tab = t.id"
        >
          <span>{{ t.label }}</span>
          <span
            v-if="t.badge"
            class="px-1 text-[10px] font-bold text-[#38BDF8]"
          >
            {{ t.badge }}
          </span>
        </button>
      </nav>

      <!-- Corpo em 2 colunas: Catálogo + Bancada Interativa -->
      <div class="mt-3 grid min-h-0 flex-1 grid-cols-1 gap-4 md:grid-cols-12">
        <!-- Lista de itens -->
        <div class="min-h-0 overflow-y-auto pr-1 md:col-span-7">
          <!-- Melhorias -->
          <template v-if="tab === 'upgrades'">
            <div
              v-for="u in UPGRADES"
              :key="u.id"
              class="flex cursor-pointer items-center justify-between gap-3 border-b border-[var(--line-subtle)] px-2.5 py-2.5 transition-colors"
              :class="
                isFocused('upgrade', u.id)
                  ? 'bg-[var(--lex-500)]/12'
                  : 'hover:bg-white/[0.03]'
              "
              @mouseenter="focus = { kind: 'upgrade', id: u.id }"
              @click="selectFocus({ kind: 'upgrade', id: u.id })"
            >
              <div class="min-w-0">
                <div class="flex items-baseline gap-2 text-sm font-semibold text-[var(--fg-0)]">
                  {{ u.name }}
                  <span class="font-mono-lex text-[11px] tracking-widest text-[var(--lex-300)]">
                    {{ pips(upgradeLevel(save, u.id), u.costs.length) }}
                  </span>
                </div>
                <div class="text-xs text-[var(--fg-3)]">{{ u.desc(upgradeLevel(save, u.id)) }}</div>
              </div>
              <BaseButton
                size="sm"
                :disabled="
                  nextUpgradeCost(save, u.id) === null ||
                    credits < (nextUpgradeCost(save, u.id) ?? 0)
                "
                @click.stop="act(() => buyUpgrade(save, u.id), 'upgrade')"
              >
                {{
                  nextUpgradeCost(save, u.id) === null
                    ? 'MÁX'
                    : `${nextUpgradeCost(save, u.id)} ¢`
                }}
              </BaseButton>
            </div>
          </template>

          <!-- Armas -->
          <template v-else-if="tab === 'weapons'">
            <div
              v-for="w in WEAPONS"
              :key="w.id"
              class="flex cursor-pointer items-center justify-between gap-3 border-b border-[var(--line-subtle)] px-2.5 py-2.5 transition-colors"
              :class="
                isFocused('weapon', w.id)
                  ? 'bg-[var(--lex-500)]/12'
                  : 'hover:bg-white/[0.03]'
              "
              @mouseenter="focus = { kind: 'weapon', id: w.id }"
              @click="selectFocus({ kind: 'weapon', id: w.id })"
            >
              <div class="min-w-0">
                <div class="flex items-baseline gap-2 text-sm font-semibold text-[var(--fg-0)]">
                  <span class="inline-block h-2.5 w-2.5" :style="{ background: w.color }" />
                  {{ w.name }}
                  <span
                    v-if="save.weapon === w.id"
                    class="font-mono-lex text-[10px] text-[#4ADE80]"
                  >
                    EQUIPADA
                  </span>
                </div>
                <div class="text-xs text-[var(--fg-3)]">{{ w.desc }}</div>
              </div>
              <BaseButton
                size="sm"
                :variant="save.weaponsOwned.includes(w.id) ? 'secondary' : 'primary'"
                :disabled="
                  save.weapon === w.id || (!save.weaponsOwned.includes(w.id) && credits < w.cost)
                "
                @click.stop="act(() => buyOrEquipWeapon(save, w.id), 'weapon')"
              >
                {{
                  save.weapon === w.id
                    ? 'Em uso'
                    : save.weaponsOwned.includes(w.id)
                      ? 'Equipar'
                      : `${w.cost} ¢`
                }}
              </BaseButton>
            </div>
          </template>

          <!-- Drones -->
          <template v-else-if="tab === 'drones'">
            <div
              class="mb-2 flex cursor-pointer items-center justify-between gap-3 border border-[var(--line)] p-3 text-xs text-[var(--fg-2)] transition-colors"
              :class="isFocused('slot') ? 'bg-[var(--lex-500)]/12' : 'hover:bg-white/[0.03]'"
              @mouseenter="focus = { kind: 'slot' }"
              @click="selectFocus({ kind: 'slot' })"
            >
              <span>
                Slots orbitais:
                <strong class="text-[var(--fg-0)]">
                  {{ save.equipped.length }}/{{ save.slots }}
                </strong>
                ativos
              </span>
              <BaseButton
                size="sm"
                :disabled="nextSlotCost(save) === null || credits < (nextSlotCost(save) ?? 0)"
                @click.stop="act(() => buySlot(save), 'slot')"
              >
                {{ nextSlotCost(save) === null ? '3/3 MÁX' : `+ Slot · ${nextSlotCost(save)} ¢` }}
              </BaseButton>
            </div>

            <div
              v-for="d in DRONES"
              :key="d.id"
              class="flex cursor-pointer items-center justify-between gap-3 border-b border-[var(--line-subtle)] px-2.5 py-2.5 transition-colors"
              :class="
                isFocused('drone', d.id)
                  ? 'bg-[var(--lex-500)]/12'
                  : 'hover:bg-white/[0.03]'
              "
              @mouseenter="focus = { kind: 'drone', id: d.id }"
              @click="selectFocus({ kind: 'drone', id: d.id })"
            >
              <div class="min-w-0">
                <div class="flex items-baseline gap-2 text-sm font-semibold text-[var(--fg-0)]">
                  <span class="inline-block h-2.5 w-2.5" :style="{ background: d.color }" />
                  {{ d.name }}
                  <span class="font-mono-lex text-[11px] tracking-widest text-[var(--lex-300)]">
                    {{ pips(droneLevel(save, d.id), 3) }}
                  </span>
                  <span
                    v-if="save.equipped.includes(d.id as DroneId)"
                    class="font-mono-lex text-[10px] text-[#4ADE80]"
                  >
                    EQUIPADO
                  </span>
                </div>
                <div class="text-xs text-[var(--fg-3)]">
                  {{ d.desc(Math.max(1, droneLevel(save, d.id))) }}
                </div>
              </div>
              <div class="flex shrink-0 items-center gap-1.5">
                <BaseButton
                  v-if="droneLevel(save, d.id) > 0"
                  size="sm"
                  variant="secondary"
                  @click.stop="act(() => toggleDrone(save, d.id), 'drone')"
                >
                  {{ save.equipped.includes(d.id) ? 'Guardar' : 'Equipar' }}
                </BaseButton>
                <BaseButton
                  size="sm"
                  :disabled="
                    nextDroneCost(save, d.id) === null ||
                      credits < (nextDroneCost(save, d.id) ?? 0)
                  "
                  @click.stop="act(() => buyDrone(save, d.id), 'drone')"
                >
                  {{
                    nextDroneCost(save, d.id) === null
                      ? 'MÁX'
                      : `${droneLevel(save, d.id) === 0 ? 'Comprar' : 'Evoluir'} · ${nextDroneCost(save, d.id)} ¢`
                  }}
                </BaseButton>
              </div>
            </div>
          </template>

          <!-- Suprimentos -->
          <template v-else-if="tab === 'supplies'">
            <div
              v-for="(def, key) in CONSUMABLES"
              :key="key"
              class="flex cursor-pointer items-center justify-between gap-3 border-b border-[var(--line-subtle)] px-2.5 py-3 transition-colors"
              :class="
                isFocused('consumable', key)
                  ? 'bg-[var(--lex-500)]/12'
                  : 'hover:bg-white/[0.03]'
              "
              @mouseenter="focus = { kind: 'consumable', id: key }"
              @click="selectFocus({ kind: 'consumable', id: key })"
            >
              <div>
                <div class="text-sm font-semibold text-[var(--fg-0)]">
                  {{ def.name }}
                  <span class="ml-2 font-mono-lex text-[11px] text-[var(--lex-300)]">
                    {{ save[key] }}/{{ def.max }}
                  </span>
                </div>
                <div class="text-xs text-[var(--fg-3)]">{{ def.desc }}</div>
              </div>
              <BaseButton
                size="sm"
                :disabled="save[key] >= def.max || credits < def.cost"
                @click.stop="act(() => buyConsumable(save, key), 'consumable')"
              >
                {{ save[key] >= def.max ? 'CHEIO' : `${def.cost} ¢` }}
              </BaseButton>
            </div>
          </template>

          <!-- Relíquias exclusivas da campanha (Núcleos ◈ não renováveis) -->
          <template v-else>
            <div
              class="mb-2.5 border border-[#38BDF8]/35 bg-[#38BDF8]/8 p-3 text-xs text-[var(--fg-1)]"
            >
              <div class="flex items-center justify-between font-mono-lex text-[11px] text-[#38BDF8]">
                <span>NÚCLEOS DE ARQUIVO ◈ · RECURSO FINITO DE CAMPANHA</span>
                <span>{{ save.campaign.claimedCoreSources.length }}/{{ MAX_CAMPAIGN_CORES }} extraídos</span>
              </div>
              <p class="mt-1 text-[11px] text-[var(--fg-2)]">
                <template v-if="campaignActive">
                  Você possui <strong class="text-[#38BDF8]">{{ save.campaign.cores }} ◈</strong> disponíveis
                  nesta campanha. Eles não renovam ao repetir setores e ficam somente nesta jornada.
                </template>
                <template v-else>
                  Inicie uma Campanha para extrair Núcleos de Arquivo ◈ e ativar Relíquias exclusivas.
                </template>
              </p>
            </div>

            <div
              v-for="rel in RELICS"
              :key="rel.id"
              class="flex cursor-pointer items-center justify-between gap-3 border-b border-[var(--line-subtle)] px-2.5 py-2.5 transition-colors"
              :class="
                isFocused('relic', rel.id)
                  ? 'bg-[#38BDF8]/12'
                  : 'hover:bg-white/[0.03]'
              "
              @mouseenter="focus = { kind: 'relic', id: rel.id }"
              @click="selectFocus({ kind: 'relic', id: rel.id })"
            >
              <div class="min-w-0">
                <div class="flex items-baseline gap-2 text-sm font-semibold text-[var(--fg-0)]">
                  <span class="inline-block h-2.5 w-2.5" :style="{ background: rel.color }" />
                  {{ rel.name }}
                  <span
                    v-if="save.campaign.relics.includes(rel.id)"
                    class="font-mono-lex text-[10px] text-[#38BDF8]"
                  >
                    ATIVA NA CAMPANHA
                  </span>
                </div>
                <div class="text-xs text-[var(--fg-3)]">{{ rel.desc }}</div>
              </div>
              <BaseButton
                size="sm"
                :variant="save.campaign.relics.includes(rel.id) ? 'secondary' : 'primary'"
                :disabled="
                  !campaignActive ||
                    save.campaign.relics.includes(rel.id) ||
                    save.campaign.cores < rel.cost
                "
                @click.stop="act(() => buyRelic(save, rel.id), 'relic')"
              >
                {{
                  save.campaign.relics.includes(rel.id)
                    ? 'Ativada'
                    : `${rel.cost} ◈`
                }}
              </BaseButton>
            </div>
          </template>
        </div>

        <!-- Coluna Direita: Bancada Holográfica Interativa -->
        <aside
          class="flex flex-col justify-between border border-[var(--line)] bg-[#070911] p-3.5 md:col-span-5"
        >
          <div>
            <div class="flex items-center justify-between gap-2">
              <span
                class="font-mono-lex text-[10px] uppercase tracking-[0.16em]"
                :style="{ color: inspectCard.color }"
              >
                {{ inspectCard.tag }}
              </span>
              <button
                type="button"
                class="flex cursor-pointer items-center gap-1 border border-[var(--line)] px-2 py-0.5 font-mono-lex text-[10px] text-[var(--fg-2)] hover:border-[var(--lex-400)] hover:text-[var(--fg-0)]"
                @click="triggerManualTest"
              >
                <Play class="h-2.5 w-2.5" />
                Testar na bancada
              </button>
            </div>

            <!-- Seletores interativos dentro da pré-visualização -->
            <div
              v-if="focus.kind === 'drone'"
              class="mt-2 flex items-center gap-1.5 font-mono-lex text-[10px]"
            >
              <span class="text-[var(--fg-3)]">Simular nível:</span>
              <button
                v-for="lv in [1, 2, 3]"
                :key="lv"
                type="button"
                class="cursor-pointer border px-2 py-0.5"
                :class="
                  previewLevel === lv
                    ? 'border-[var(--lex-400)] bg-[var(--lex-500)]/20 text-[var(--fg-0)]'
                    : 'border-[var(--line)] text-[var(--fg-3)]'
                "
                @click="previewLevel = lv"
              >
                Nv.{{ lv }}
              </button>
            </div>

            <div
              v-if="focus.kind === 'resource' && focus.id === 'powerups'"
              class="mt-2 flex flex-wrap items-center gap-1 font-mono-lex text-[10px]"
            >
              <button
                v-for="(pDef, pKey) in POWER_DEFS"
                :key="pKey"
                type="button"
                class="cursor-pointer border px-1.5 py-0.5 font-bold"
                :style="{
                  borderColor: previewPower === pKey ? pDef.color : 'var(--line)',
                  color: pDef.color,
                }"
                @click="previewPower = pKey"
              >
                [{{ pDef.label }}] {{ pDef.name }}
              </button>
            </div>

            <!-- Tela de simulação pixel art interativa -->
            <div class="relative mt-2.5 overflow-hidden border border-[var(--line)]">
              <canvas
                ref="simCanvas"
                width="320"
                height="156"
                class="block h-[156px] w-full cursor-crosshair"
                style="image-rendering: pixelated"
                @mousemove="onSimMouseMove"
                @mouseleave="onSimMouseLeave"
                @click="triggerManualTest"
              />
              <div
                class="pointer-events-none absolute right-2 bottom-1.5 font-mono-lex text-[9px] uppercase tracking-wider text-[var(--fg-3)]"
              >
                Mova o mouse para mirar · Clique para testar
              </div>
            </div>

            <!-- Título, descrição e história do item/recurso -->
            <h3 class="mt-3 text-base font-bold text-[var(--fg-0)]">
              {{ inspectCard.title }}
            </h3>
            <p class="mt-1 text-xs text-[var(--fg-1)]">{{ inspectCard.desc }}</p>
            <p v-if="inspectCard.lore" class="mt-1.5 text-[11px] italic text-[var(--fg-3)]">
              {{ inspectCard.lore }}
            </p>

            <!-- Barras comparativas de atributos -->
            <div v-if="inspectCard.stats.length > 0" class="mt-3 space-y-1.5">
              <div
                v-for="st in inspectCard.stats"
                :key="st.label"
                class="font-mono-lex text-[10px]"
              >
                <div class="flex justify-between text-[var(--fg-2)]">
                  <span>{{ st.label }}</span>
                  <span class="text-[var(--fg-0)]">{{ st.text }}</span>
                </div>
                <div class="mt-0.5 h-1.5 w-full bg-[var(--line)]">
                  <div
                    class="h-full transition-all duration-200"
                    :style="{ width: `${st.pct}%`, background: inspectCard.color }"
                  />
                </div>
              </div>
            </div>

            <!-- Detalhes sobre o funcionamento do recurso -->
            <ul
              v-if="inspectCard.bullets.length > 0"
              class="mt-3 space-y-1 border-t border-[var(--line-subtle)] pt-2.5 text-[11px] text-[var(--fg-2)]"
            >
              <li v-for="(b, idx) in inspectCard.bullets" :key="idx" class="flex gap-1.5">
                <span :style="{ color: inspectCard.color }">▸</span>
                <span>{{ b }}</span>
              </li>
            </ul>
          </div>
        </aside>
      </div>

      <footer class="mt-4 flex items-center justify-between border-t border-[var(--line)] pt-3">
        <span class="font-mono-lex text-[11px] text-[var(--fg-3)]">
          Clique nas moedas (¢) ou nos núcleos (◈) no topo para ver como cada economia funciona.
        </span>
        <BaseButton size="lg" @click="emit('continue')">{{ continueLabel }}</BaseButton>
      </footer>
    </div>
  </div>
</template>
