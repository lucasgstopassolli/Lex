<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import {
  Award,
  Coins,
  Compass,
  Music,
  Pause,
  Play,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-vue-next';
import whiteHoleUrl from '@/assets/img/white-hole.svg';
import BaseButton from '@/components/ui/BaseButton.vue';
import OrbitShop from '@/features/orbit/OrbitShop.vue';
import { getStorageValue, setStorageValue } from '@/shared/storage';
import { OrbitSynth, type MusicTheme } from '@/features/orbit/orbit.audio';
import {
  OrbitGame,
  type GameCallbacks,
  type GameMode,
  type HudState,
  type OrbitToast,
} from '@/features/orbit/orbit.game';
import {
  ACHIEVEMENTS,
  BOSS_DEFS,
  MAX_CAMPAIGN_CORES,
  POWER_DEFS,
  SECRET_SECTORS,
  SECTORS,
  type BossId,
  type SecretSectorDef,
} from '@/features/orbit/orbit.data';
import {
  defaultOrbitSave,
  sanitizeOrbitSave,
  startFreshCampaignState,
  unlockAchievement,
  type OrbitEnding,
} from '@/features/orbit/orbit.save';
import {
  BOSS_DEFEATS,
  BOSS_INTROS,
  ENDINGS,
  ENDING_CHOICE_PROMPT,
  FREE_MODE_INTRO,
  GAME_OVER_LINES,
  PROLOGUE,
  SECRET_SECTOR_INTROS,
  SECTOR_INTROS,
  SHOP_INTRO,
  SPEAKER_COLORS,
  type DialogueLine,
} from '@/features/orbit/orbit.story';
import type { OrbitHighScore } from '@/features/orbit/orbit.engine';

type Screen =
  | 'menu'
  | 'expeditions'
  | 'achievements'
  | 'cutscene'
  | 'playing'
  | 'paused'
  | 'shop'
  | 'choice'
  | 'gameover'
  | 'ending'
  | 'expedition_clear';

const canvasRef = ref<HTMLCanvasElement | null>(null);
const containerRef = ref<HTMLElement | null>(null);

const screen = ref<Screen>('menu');
const save = reactive(defaultOrbitSave());
const highScores = ref<OrbitHighScore[]>([]);
const muted = ref(false);
const scanlines = ref(true);
const hud = ref<HudState | null>(null);
const gameOverInfo = ref<{ score: number; wave: number; mode: GameMode; label: string } | null>(
  null,
);
const gameOverLine = ref(GAME_OVER_LINES[0] ?? '');
const endingKind = ref<OrbitEnding | null>(null);
const clearedExpedition = ref<{ sector: SecretSectorDef; reward: number } | null>(null);
const activeExpeditionKey = ref<string | null>(null);

interface ToastItem extends OrbitToast {
  id: number;
}
const toasts = ref<ToastItem[]>([]);
let toastSeq = 1;

const synth = new OrbitSynth();
let game: OrbitGame | null = null;
let lastGameMusic: { theme: MusicTheme; variant: number } = { theme: 'menu', variant: 0 };

function pushToast(toast: OrbitToast): void {
  const id = toastSeq++;
  toasts.value.push({ ...toast, id });
  if (toasts.value.length > 4) toasts.value.shift();
  window.setTimeout(() => {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }, 4600);
}

function awardUiAchievement(id: string): void {
  const res = unlockAchievement(save, id);
  if (res.unlocked) {
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (def) {
      synth.achievement();
      pushToast({
        title: `Conquista · ${def.name}`,
        subtitle: def.desc,
        badge: def.badge,
        color: def.color,
      });
    }
    markDirty();
  }
  if (res.sectorUnlocked) {
    const sec = SECRET_SECTORS.find((s) => s.key === res.sectorUnlocked);
    if (sec) {
      pushToast({
        title: 'Novo Setor Desbloqueado!',
        subtitle: `${sec.name} disponível em Expedições`,
        badge: '★',
        color: sec.palette.accent,
      });
    }
    markDirty();
  }
}

/* ------------------------------ Persistência ------------------------------ */

let persistTimer = 0;

async function persist(): Promise<void> {
  try {
    await setStorageValue('orbitSave', JSON.parse(JSON.stringify(save)));
  } catch {
    // Fora do contexto da extensão: ignora.
  }
}

function markDirty(): void {
  if (persistTimer) return;
  persistTimer = window.setTimeout(() => {
    persistTimer = 0;
    void persist();
  }, 1400);
}

async function recordHighScore(score: number, wave: number): Promise<void> {
  if (score <= 0) return;
  const entry: OrbitHighScore = {
    score,
    wave,
    date: new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
  };
  const next = [...highScores.value, entry].sort((a, b) => b.score - a.score).slice(0, 5);
  highScores.value = next;
  try {
    await setStorageValue('orbitHighScores', next);
  } catch {
    // ignore
  }
}

async function toggleMute(): Promise<void> {
  muted.value = !muted.value;
  synth.setMasterMuted(muted.value);
  try {
    await setStorageValue('orbitMuted', muted.value);
  } catch {
    // ignore
  }
}

function toggleMusic(): void {
  save.musicMuted = !save.musicMuted;
  synth.setMusicMuted(save.musicMuted);
  markDirty();
}

function onUserInteract(): void {
  synth.unlock();
}

/* -------------------------------- Diálogo --------------------------------- */

const dlg = ref<{ lines: DialogueLine[]; i: number } | null>(null);
const typed = ref('');
let dlgDone: (() => void) | null = null;
let typeTimer = 0;
let fullText = '';

function stopTyping(): void {
  if (typeTimer) window.clearInterval(typeTimer);
  typeTimer = 0;
}

function showLine(): void {
  stopTyping();
  const line = dlg.value?.lines[dlg.value.i];
  if (!line) return;
  fullText = line.text;
  typed.value = '';
  let n = 0;
  typeTimer = window.setInterval(() => {
    n += 1;
    typed.value = fullText.slice(0, n);
    if (n % 3 === 0) synth.dialogueTick();
    if (n >= fullText.length) stopTyping();
  }, 22);
}

function runDialogue(lines: DialogueLine[], done: () => void): void {
  if (lines.length === 0) {
    done();
    return;
  }
  game?.setFrozen(true);
  dlg.value = { lines, i: 0 };
  dlgDone = done;
  showLine();
}

function finishDialogue(): void {
  stopTyping();
  const done = dlgDone;
  dlg.value = null;
  dlgDone = null;
  done?.();
}

function advanceDialogue(): void {
  synth.unlock();
  if (!dlg.value) return;
  if (typeTimer) {
    stopTyping();
    typed.value = fullText;
    return;
  }
  if (dlg.value.i + 1 >= dlg.value.lines.length) {
    finishDialogue();
    return;
  }
  dlg.value.i += 1;
  showLine();
}

const speakerColor = computed(() => {
  const who = dlg.value?.lines[dlg.value.i]?.who ?? '';
  return SPEAKER_COLORS[who] ?? '#F4F6FF';
});
const speaker = computed(() => dlg.value?.lines[dlg.value.i]?.who ?? '');

/* ---------------------------------- Loja ---------------------------------- */

const shopInCampaign = ref(false);
const shopCtx = ref<{ continueLabel: string; quote: string; onContinue: () => void }>({
  continueLabel: 'Voltar',
  quote: '',
  onContinue: () => undefined,
});

const SHOP_QUOTES = [
  'Crédito é crédito. Não aceito promessa.',
  'Casco novo, cliente vivo. É a minha filosofia.',
  'Drone bom é drone que você paga adiantado.',
  'Esse canhão? Quase não foi usado. Só em duas guerras.',
  'Núcleos de Arquivo? Esses eu não vendo por dinheiro — só troco por Relíquias.',
];

function pickQuote(): string {
  return SHOP_QUOTES[Math.floor(Math.random() * SHOP_QUOTES.length)] ?? '';
}

function openShop(ctx: {
  continueLabel: string;
  inCampaign?: boolean;
  quote?: string;
  onContinue: () => void;
}): void {
  synth.unlock();
  shopInCampaign.value = Boolean(ctx.inCampaign);
  shopCtx.value = {
    continueLabel: ctx.continueLabel,
    quote: ctx.quote ?? pickQuote(),
    onContinue: ctx.onContinue,
  };
  game?.setFrozen(true);
  synth.setMusicTheme('shop', 0);
  screen.value = 'shop';
  void persist();
}

function onShopChanged(ok: boolean, kind?: string): void {
  synth.unlock();
  if (ok) {
    synth.buy();
    if (kind === 'relic') awardUiAchievement('relic_hunter');
    if (save.equipped.length >= 3) awardUiAchievement('drone_commander');
    game?.refreshStats();
    markDirty();
  } else {
    synth.deny();
  }
}

function onShopContinue(): void {
  synth.unlock();
  void persist();
  shopCtx.value.onContinue();
}

function openWorkshopFromMenu(): void {
  openShop({
    continueLabel: 'Voltar ao menu',
    inCampaign: save.campaign.started && !save.campaign.finished,
    onContinue: () => {
      screen.value = 'menu';
      synth.setMusicTheme('menu', 0);
      game?.setFrozen(false);
    },
  });
}

function openWorkshopFromGameOver(): void {
  openShop({
    continueLabel: 'Voltar',
    inCampaign: gameOverInfo.value?.mode === 'campaign',
    onContinue: () => {
      synth.setMusicTheme('menu', 0);
      screen.value = 'gameover';
    },
  });
}

function openWorkshopFromExpeditionClear(): void {
  openShop({
    continueLabel: 'Voltar às Expedições',
    inCampaign: false,
    onContinue: () => {
      game?.quitToAttract();
      hud.value = null;
      screen.value = 'expeditions';
    },
  });
}

/* --------------------------------- Fluxos --------------------------------- */

function beginPlaying(): void {
  screen.value = 'playing';
}

function startNewCampaign(): void {
  synth.unlock();
  startFreshCampaignState(save);
  void persist();
  pushToast({
    title: '+1 Núcleo de Arquivo ◈',
    subtitle: 'Fragmento inicial de Nó disponível para Relíquias desta campanha.',
    badge: '◈',
    color: '#38BDF8',
  });
  screen.value = 'cutscene';
  runDialogue(PROLOGUE, () => {
    openShop({
      continueLabel: 'Partir para o Setor 1',
      inCampaign: true,
      quote: SHOP_INTRO[0]?.text ?? '',
      onContinue: () => {
        screen.value = 'cutscene';
        runDialogue(SECTOR_INTROS[0] ?? [], () => {
          game?.startCampaign(0);
          beginPlaying();
        });
      },
    });
  });
}

function continueCampaign(): void {
  synth.unlock();
  const sector = save.campaign.sector;
  screen.value = 'cutscene';
  runDialogue(SECTOR_INTROS[sector] ?? [], () => {
    game?.startCampaign(sector);
    beginPlaying();
  });
}

function launchExpedition(sec: SecretSectorDef): void {
  synth.unlock();
  if (!save.unlockedSectors.includes(sec.key)) {
    synth.deny();
    return;
  }
  activeExpeditionKey.value = sec.key;
  screen.value = 'cutscene';
  runDialogue(SECRET_SECTOR_INTROS[sec.key] ?? [], () => {
    game?.startExpedition(sec.key);
    beginPlaying();
  });
}

function startFreeMode(): void {
  synth.unlock();
  screen.value = 'cutscene';
  runDialogue(FREE_MODE_INTRO, () => {
    game?.startFree();
    beginPlaying();
  });
}

function retryFromCheckpoint(): void {
  synth.unlock();
  const mode = gameOverInfo.value?.mode;
  if (mode === 'free') {
    game?.startFree();
  } else if (mode === 'expedition' && activeExpeditionKey.value) {
    game?.startExpedition(activeExpeditionKey.value);
  } else {
    game?.beginSector(save.campaign.sector);
  }
  gameOverInfo.value = null;
  beginPlaying();
}

function backToMenu(): void {
  synth.unlock();
  game?.quitToAttract();
  hud.value = null;
  screen.value = 'menu';
  void persist();
}

function chooseEnding(kind: OrbitEnding): void {
  synth.unlock();
  endingKind.value = kind;
  save.campaign.finished = true;
  save.campaign.ending = kind;
  save.campaign.sector = 0;
  save.campaign.started = false;
  if (!save.eventStats.endingsSeen.includes(kind)) {
    save.eventStats.endingsSeen.push(kind);
  }
  awardUiAchievement('campaign_clear');
  if (
    save.eventStats.endingsSeen.includes('cross') &&
    save.eventStats.endingsSeen.includes('seal')
  ) {
    awardUiAchievement('dual_destiny');
  }
  void persist();
  screen.value = 'cutscene';
  synth.setMusicTheme('menu', 0);
  runDialogue(ENDINGS[kind].lines, () => {
    screen.value = 'ending';
  });
}

const callbacks: GameCallbacks = {
  onHud: (h) => {
    hud.value = h;
  },
  onToast: pushToast,
  onMusicChange: (theme, variant = 0) => {
    lastGameMusic = { theme, variant };
    if (screen.value !== 'shop') {
      synth.setMusicTheme(theme, variant);
    }
  },
  onSaveDirty: markDirty,
  onBossIntro: (id: BossId, mode: GameMode) => {
    if (mode === 'campaign') {
      runDialogue(BOSS_INTROS[id], () => {
        game?.beginBoss();
      });
    } else {
      game?.beginBoss();
    }
  },
  onSectorClear: (sector: number) => {
    const bossId = SECTORS[sector]?.boss;
    runDialogue(bossId ? BOSS_DEFEATS[bossId] : [], () => {
      if (sector >= SECTORS.length - 1) {
        runDialogue(ENDING_CHOICE_PROMPT, () => {
          screen.value = 'choice';
        });
        return;
      }
      save.campaign.sector = sector + 1;
      save.campaign.started = true;
      void persist();
      openShop({
        continueLabel: `Partir para o Setor ${sector + 2}`,
        inCampaign: true,
        onContinue: () => {
          screen.value = 'cutscene';
          runDialogue(SECTOR_INTROS[sector + 1] ?? [], () => {
            game?.beginSector(sector + 1);
            beginPlaying();
          });
        },
      });
    });
  },
  onFreeBossCleared: (wave: number) => {
    openShop({
      continueLabel: `Continuar para a onda ${wave + 1}`,
      inCampaign: false,
      onContinue: () => {
        synth.setMusicTheme(lastGameMusic.theme, lastGameMusic.variant);
        game?.continueFree();
        beginPlaying();
      },
    });
  },
  onExpeditionClear: (sec: SecretSectorDef, reward: number) => {
    clearedExpedition.value = { sector: sec, reward };
    synth.setMusicTheme('menu', 0);
    screen.value = 'expedition_clear';
    void persist();
  },
  onGameOver: (info) => {
    gameOverInfo.value = info;
    gameOverLine.value =
      GAME_OVER_LINES[Math.floor(Math.random() * GAME_OVER_LINES.length)] ?? '';
    screen.value = 'gameover';
    if (info.mode === 'free') void recordHighScore(info.score, info.wave);
    void persist();
  },
};

/* --------------------------------- Teclado -------------------------------- */

function togglePause(): void {
  if (screen.value === 'playing') {
    screen.value = 'paused';
    game?.setPaused(true);
  } else if (screen.value === 'paused') {
    screen.value = 'playing';
    game?.setPaused(false);
  }
}

function closeTab(): void {
  window.close();
}

function onCanvasMouseDown(): void {
  synth.unlock();
  if (game && screen.value === 'playing') game.mouseFiring = true;
}

function onCanvasMouseUp(): void {
  if (game) game.mouseFiring = false;
}

function onKeyDown(e: KeyboardEvent): void {
  synth.unlock();
  const code = e.code;
  if (code === 'KeyM') {
    e.preventDefault();
    void toggleMute();
    return;
  }
  if (code === 'KeyN') {
    e.preventDefault();
    toggleMusic();
    return;
  }
  if (code === 'KeyB') {
    e.preventDefault();
    scanlines.value = !scanlines.value;
    return;
  }

  if (dlg.value) {
    if (code === 'Enter' || code === 'Space') {
      e.preventDefault();
      advanceDialogue();
    } else if (code === 'Escape') {
      e.preventDefault();
      dlg.value.i = dlg.value.lines.length - 1;
      finishDialogue();
    }
    return;
  }

  if (!game) return;

  if (screen.value === 'expeditions' || screen.value === 'achievements') {
    if (code === 'Escape') {
      e.preventDefault();
      screen.value = 'menu';
    }
    return;
  }
  if (screen.value === 'menu') {
    if (code === 'Escape') closeTab();
    else if (code === 'Enter') primaryMenuAction();
    return;
  }
  if (screen.value === 'gameover') {
    if (code === 'Enter') {
      e.preventDefault();
      retryFromCheckpoint();
    } else if (code === 'Escape') backToMenu();
    return;
  }
  if (screen.value === 'paused') {
    if (code === 'KeyP' || code === 'Escape') {
      e.preventDefault();
      togglePause();
    }
    return;
  }
  if (screen.value !== 'playing') return;

  const k = game.keys;
  if (code === 'KeyP' || code === 'Escape') {
    e.preventDefault();
    togglePause();
  } else if (code === 'KeyQ') {
    e.preventDefault();
    game.useNova();
  } else if (code === 'KeyR') {
    e.preventDefault();
    game.useRepair();
  } else if (code === 'ArrowLeft' || code === 'KeyA') {
    e.preventDefault();
    k.left = true;
  } else if (code === 'ArrowRight' || code === 'KeyD') {
    e.preventDefault();
    k.right = true;
  } else if (code === 'ArrowUp' || code === 'KeyW') {
    e.preventDefault();
    k.thrust = true;
  } else if (code === 'Space' || code === 'ControlLeft' || code === 'ControlRight') {
    e.preventDefault();
    k.fire = true;
  } else if (
    code === 'ShiftLeft' ||
    code === 'ShiftRight' ||
    code === 'ArrowDown' ||
    code === 'KeyS'
  ) {
    e.preventDefault();
    k.hyperspace = true;
  }
}

function onKeyUp(e: KeyboardEvent): void {
  if (!game) return;
  const code = e.code;
  const k = game.keys;
  if (code === 'ArrowLeft' || code === 'KeyA') k.left = false;
  else if (code === 'ArrowRight' || code === 'KeyD') k.right = false;
  else if (code === 'ArrowUp' || code === 'KeyW') k.thrust = false;
  else if (code === 'Space' || code === 'ControlLeft' || code === 'ControlRight') k.fire = false;
  else if (
    code === 'ShiftLeft' ||
    code === 'ShiftRight' ||
    code === 'ArrowDown' ||
    code === 'KeyS'
  ) {
    k.hyperspace = false;
  }
}

function primaryMenuAction(): void {
  if (save.campaign.started && !save.campaign.finished) continueCampaign();
  else startNewCampaign();
}

function resize(): void {
  if (!containerRef.value || !game) return;
  const rect = containerRef.value.getBoundingClientRect();
  game.resize(rect.width, rect.height);
}

/* ---------------------------------- Vida ---------------------------------- */

onMounted(async () => {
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
      if (currentTab?.id !== undefined) await chrome.tabs.remove(currentTab.id);
      return;
    }
  } catch {
    // Fora do contexto de aba da extensão
  }

  try {
    highScores.value = await getStorageValue('orbitHighScores');
    muted.value = await getStorageValue('orbitMuted');
    Object.assign(save, sanitizeOrbitSave(await getStorageValue('orbitSave')));
    synth.setMasterMuted(muted.value);
    synth.setMusicMuted(save.musicMuted);
  } catch {
    // Usa o save padrão
  }

  if (!canvasRef.value) return;
  game = new OrbitGame(canvasRef.value, synth, save, callbacks);
  resize();
  game.startAttract();
  game.start();

  window.addEventListener('resize', resize);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('pointerdown', onUserInteract, { once: true });
});

onBeforeUnmount(() => {
  stopTyping();
  game?.destroy();
  synth.destroy();
  void persist();
  window.removeEventListener('resize', resize);
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('keyup', onKeyUp);
  window.removeEventListener('pointerdown', onUserInteract);
});

const inRunHud = computed(
  () =>
    hud.value &&
    hud.value.mode !== 'attract' &&
    ['playing', 'paused', 'cutscene', 'shop', 'gameover', 'expedition_clear'].includes(
      screen.value,
    ),
);
const bestWaveText = computed(() =>
  save.free.bestWave > 0 ? `Recorde: onda ${save.free.bestWave}` : 'Sem recordes ainda',
);
const sectorForMenu = computed(() => SECTORS[save.campaign.sector]?.name ?? '');
const endingLabel = computed(() =>
  save.campaign.ending === 'cross'
    ? 'A Guardiã'
    : save.campaign.ending === 'seal'
      ? 'A Última Lex'
      : '',
);
const gameOverBoss = computed(() => (endingKind.value ? BOSS_DEFS.alvorada.name : ''));
</script>

<template>
  <div
    class="flex h-screen flex-col overflow-hidden bg-[var(--bg-0)] text-[var(--fg-0)] select-none"
  >
    <!-- Barra superior -->
    <header
      class="flex h-13 shrink-0 items-center justify-between gap-4 border-b border-[var(--line)] bg-[var(--bg-0)] px-6"
    >
      <div class="flex items-center gap-3">
        <img :src="whiteHoleUrl" alt="Lex" class="h-7 w-7 opacity-90" />
        <span class="font-brand-lex text-base font-bold uppercase tracking-[0.12em]">Lex</span>
        <span
          class="font-mono-lex text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--lex-300)]"
        >
          Orbit
        </span>
      </div>

      <div v-if="inRunHud && hud" class="flex min-w-0 items-center gap-4 font-mono-lex">
        <div class="flex items-baseline gap-1.5">
          <span class="text-[10px] uppercase tracking-[0.12em] text-[var(--fg-3)]">Pts</span>
          <span class="text-sm font-bold">{{ String(hud.score).padStart(6, '0') }}</span>
        </div>
        <div class="flex items-center gap-1.5 text-[#FACC15]" title="Créditos Globais">
          <Coins class="h-3.5 w-3.5" />
          <span class="text-sm font-bold">{{ hud.credits }}</span>
        </div>
        <div
          v-if="hud.showCores"
          class="flex items-center gap-1 text-[#38BDF8]"
          title="Núcleos de Arquivo desta campanha (não renováveis)"
        >
          <span class="text-sm font-bold">◈ {{ hud.cores }}</span>
        </div>
        <div class="flex items-center gap-1" title="Casco">
          <span
            v-for="n in hud.hullMax"
            :key="n"
            class="h-3 w-3 border"
            :class="
              n <= hud.hull ? 'border-[#4ADE80] bg-[#4ADE80]' : 'border-[var(--line-strong)]'
            "
          />
        </div>
        <div class="flex items-center gap-1" title="Naves">
          <svg
            v-for="n in hud.lives"
            :key="n"
            viewBox="-12 -14 24 28"
            class="h-4 w-4"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path d="M 0 -12 L -9 10 L 0 5 L 9 10 Z" />
          </svg>
        </div>
        <div class="truncate text-[11px] text-[var(--fg-2)]">
          <span class="text-[var(--lex-300)]">{{ hud.sectorName }}</span>
          <span v-if="hud.sectorName"> · </span>{{ hud.waveLabel }}
        </div>
        <div class="flex items-center gap-2 text-[11px] text-[var(--fg-2)]">
          <span title="Bomba Nova (Q)">Q·{{ hud.nova }}</span>
          <span title="Kit de Reparo (R)">R·{{ hud.repair }}</span>
          <span title="Hiperespaço (Shift)" class="flex items-center gap-1">
            ⇧
            <span class="inline-block h-1.5 w-8 bg-[var(--line)]">
              <span
                class="block h-full bg-[var(--lex-400)]"
                :style="{ width: `${hud.hyperReady * 100}%` }"
              />
            </span>
          </span>
        </div>
        <div v-for="p in hud.powers" :key="p.kind" class="flex items-center gap-1 text-[10px]">
          <span
            class="px-1 font-bold text-[#0B0D1A]"
            :style="{ background: POWER_DEFS[p.kind].color }"
          >
            {{ POWER_DEFS[p.kind].label }}
          </span>
          {{ p.left.toFixed(0) }}s
        </div>
      </div>

      <div class="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          title="Scanlines CRT (B)"
          class="flex h-8 cursor-pointer items-center gap-1.5 border border-[var(--line)] px-2.5 font-mono-lex text-[11px] transition-colors"
          :class="
            scanlines
              ? 'border-[var(--lex-400)]/50 bg-[var(--lex-500)]/15 text-[var(--fg-0)]'
              : 'text-[var(--fg-3)] hover:text-[var(--fg-1)]'
          "
          @click="scanlines = !scanlines"
        >
          <Sparkles class="h-3.5 w-3.5" />
          CRT
        </button>
        <button
          type="button"
          title="Música de fundo (N)"
          class="flex h-8 cursor-pointer items-center gap-1 border border-[var(--line)] px-2 font-mono-lex text-[11px] transition-colors"
          :class="
            !save.musicMuted && !muted
              ? 'border-[var(--lex-400)]/50 bg-[var(--lex-500)]/15 text-[var(--fg-0)]'
              : 'text-[var(--fg-3)] hover:text-[var(--fg-1)]'
          "
          @click="toggleMusic"
        >
          <Music class="h-3.5 w-3.5" />
          BGM
        </button>
        <button
          type="button"
          title="Áudio geral (M)"
          class="flex h-8 w-8 cursor-pointer items-center justify-center border border-[var(--line)] text-[var(--fg-2)] transition-colors hover:text-[var(--fg-0)]"
          @click="toggleMute"
        >
          <VolumeX v-if="muted" class="h-4 w-4 text-[var(--fg-3)]" />
          <Volume2 v-else class="h-4 w-4" />
        </button>
        <button
          v-if="screen === 'playing' || screen === 'paused'"
          type="button"
          title="Pausar (P)"
          class="flex h-8 w-8 cursor-pointer items-center justify-center border border-[var(--line)] text-[var(--fg-2)] transition-colors hover:text-[var(--fg-0)]"
          @click="togglePause"
        >
          <Play v-if="screen === 'paused'" class="h-4 w-4 text-[var(--lex-300)]" />
          <Pause v-else class="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Fechar (ESC no menu)"
          class="flex h-8 w-8 cursor-pointer items-center justify-center border border-[var(--line)] text-[var(--fg-2)] transition-colors hover:text-[var(--err)]"
          @click="closeTab"
        >
          <X class="h-4 w-4" />
        </button>
      </div>
    </header>

    <main class="flex min-h-0 flex-1 p-5">
      <div
        ref="containerRef"
        class="draft-frame relative flex-1 overflow-hidden bg-[#070911]"
        @mousedown="onCanvasMouseDown"
        @mouseup="onCanvasMouseUp"
        @mouseleave="onCanvasMouseUp"
      >
        <canvas ref="canvasRef" class="block h-full w-full" style="image-rendering: pixelated" />

        <div
          v-if="scanlines"
          class="pointer-events-none absolute inset-0 z-10 opacity-40"
          style="
            background: repeating-linear-gradient(
              to bottom,
              rgba(0, 0, 0, 0) 0,
              rgba(0, 0, 0, 0) 2px,
              rgba(0, 0, 0, 0.35) 3px
            );
          "
        />

        <!-- HUD de Evento Aleatório em tempo real -->
        <div
          v-if="screen === 'playing' && hud?.activeEvent"
          class="pointer-events-none absolute top-3 left-4 z-15 w-72 border bg-[#0B0D1A]/90 px-3 py-2 font-mono-lex"
          :style="{ borderColor: hud.activeEvent.color }"
        >
          <div class="flex items-center justify-between text-[10px] font-bold uppercase">
            <span :style="{ color: hud.activeEvent.color }">
              ⚡ {{ hud.activeEvent.name }}
              <span v-if="hud.activeEvent.hasCore" class="text-[#38BDF8]">· +1◈</span>
            </span>
            <span class="text-[var(--fg-2)]">{{ hud.activeEvent.timeLeft.toFixed(0) }}s</span>
          </div>
          <div class="mt-0.5 text-[11px] text-[var(--fg-1)]">
            {{ hud.activeEvent.instruction }}
          </div>
          <div class="mt-1.5 h-1.5 w-full bg-[var(--line)]">
            <div
              class="h-full transition-all duration-100"
              :style="{
                width: `${hud.activeEvent.progress * 100}%`,
                background: hud.activeEvent.color,
              }"
            />
          </div>
        </div>

        <!-- Toasts de Conquistas, Setores Desbloqueados e Núcleos -->
        <div
          class="pointer-events-none absolute top-3 right-4 z-40 flex w-80 flex-col gap-2"
        >
          <div
            v-for="t in toasts"
            :key="t.id"
            class="flex items-start gap-3 border bg-[#0B0D1A]/95 px-3.5 py-2.5 shadow-lg"
            :style="{ borderColor: t.color }"
          >
            <span
              class="flex h-7 w-7 shrink-0 items-center justify-center font-mono-lex text-sm font-bold text-[#0B0D1A]"
              :style="{ background: t.color }"
            >
              {{ t.badge }}
            </span>
            <div class="min-w-0">
              <div class="font-mono-lex text-xs font-bold text-[var(--fg-0)]">{{ t.title }}</div>
              <div class="mt-0.5 text-[11px] text-[var(--fg-2)]">{{ t.subtitle }}</div>
            </div>
          </div>
        </div>

        <!-- Menu principal -->
        <div
          v-if="screen === 'menu'"
          class="absolute inset-0 z-20 flex items-center justify-center bg-[#070911]/60 p-4"
        >
          <div class="draft-frame draft-frame--accent w-[510px] bg-[#070911]/95 p-7 text-center">
            <div class="font-mono-lex text-[10px] uppercase tracking-[0.22em] text-[var(--lex-300)]">
              Easter Egg · Pixel Space Opera
            </div>
            <h1 class="mt-1.5 text-3xl font-bold uppercase tracking-[0.14em]">Lex Orbit</h1>
            <p class="mt-1 text-xs text-[var(--fg-2)]">O Sinal de Alvorada</p>

            <div class="mt-5 flex flex-col gap-2.5">
              <template v-if="save.campaign.started && !save.campaign.finished">
                <BaseButton size="lg" block @click="continueCampaign">
                  Continuar campanha · Setor {{ save.campaign.sector + 1 }}
                </BaseButton>
                <div class="-mt-1 font-mono-lex text-[11px] text-[var(--fg-3)]">
                  {{ sectorForMenu }} ·
                  <span class="text-[#38BDF8]">◈ {{ save.campaign.cores }} núcleos</span> ·
                  {{ save.campaign.relics.length }} relíquia(s)
                </div>
                <BaseButton variant="secondary" size="sm" block @click="startNewCampaign">
                  Reiniciar campanha do zero
                </BaseButton>
              </template>
              <template v-else>
                <BaseButton size="lg" block @click="startNewCampaign">
                  {{
                    save.campaign.finished
                      ? 'Nova campanha (mantém moedas e upgrades)'
                      : 'Iniciar campanha'
                  }}
                </BaseButton>
                <div v-if="save.campaign.finished" class="-mt-1 text-[11px] text-[#4ADE80]">
                  Último final: {{ endingLabel }} ({{ save.eventStats.endingsSeen.length }}/2 finais)
                </div>
              </template>

              <div class="grid grid-cols-2 gap-2">
                <BaseButton variant="secondary" block @click="screen = 'expeditions'">
                  <Compass class="h-4 w-4 text-[#38BDF8]" />
                  Expedições ({{ save.unlockedSectors.length }}/{{ SECRET_SECTORS.length }})
                </BaseButton>
                <BaseButton variant="secondary" block @click="startFreeMode">
                  Modo livre · ∞
                </BaseButton>
              </div>
              <div class="-mt-1 text-[11px] text-[var(--fg-3)]">{{ bestWaveText }}</div>

              <div class="grid grid-cols-2 gap-2">
                <BaseButton variant="ghost" block @click="openWorkshopFromMenu">
                  <Coins class="h-4 w-4 text-[#FACC15]" />
                  Oficina · {{ save.credits }} ¢
                </BaseButton>
                <BaseButton variant="ghost" block @click="screen = 'achievements'">
                  <Award class="h-4 w-4 text-[var(--lex-300)]" />
                  Conquistas · {{ save.achievements.length }}/{{ ACHIEVEMENTS.length }}
                </BaseButton>
              </div>
            </div>

            <div
              v-if="highScores.length > 0"
              class="mt-4 border-t border-b border-[var(--line)] py-2.5 text-left font-mono-lex text-xs"
            >
              <div class="mb-1 text-[10px] uppercase tracking-[0.14em] text-[var(--fg-3)]">
                Melhores órbitas (modo livre)
              </div>
              <div
                v-for="(hs, idx) in highScores.slice(0, 3)"
                :key="`${hs.score}-${idx}`"
                class="flex items-center justify-between py-0.5"
              >
                <span class="text-[var(--fg-3)]">0{{ idx + 1 }}</span>
                <span class="font-semibold">{{ String(hs.score).padStart(6, '0') }}</span>
                <span class="text-[11px] text-[var(--fg-3)]">
                  Onda {{ hs.wave }} · {{ hs.date }}
                </span>
              </div>
            </div>

            <div
              class="mt-4 grid grid-cols-2 gap-y-1 border-t border-[var(--line-subtle)] pt-3 text-left font-mono-lex text-[11px] text-[var(--fg-3)]"
            >
              <span><strong class="text-[var(--fg-1)]">A / D · ← / →</strong> Girar</span>
              <span><strong class="text-[var(--fg-1)]">W · ↑</strong> Propulsão</span>
              <span><strong class="text-[var(--fg-1)]">Espaço / Clique</strong> Disparar</span>
              <span><strong class="text-[var(--fg-1)]">Shift / S</strong> Hiperespaço</span>
              <span><strong class="text-[var(--fg-1)]">Q / R</strong> Nova / Reparo</span>
              <span><strong class="text-[var(--fg-1)]">N / M</strong> Música / Som</span>
            </div>
          </div>
        </div>

        <!-- Tela de Expedições (Setores Secretos desbloqueados em Eventos Aleatórios) -->
        <div
          v-if="screen === 'expeditions'"
          class="absolute inset-0 z-20 flex items-center justify-center bg-[#070911]/88 p-4"
        >
          <div
            class="draft-frame draft-frame--accent flex max-h-full w-full max-w-[780px] flex-col bg-[#0B0D1A] p-6"
          >
            <div class="flex items-center justify-between border-b border-[var(--line)] pb-3">
              <div>
                <div
                  class="font-mono-lex text-[10px] uppercase tracking-[0.22em] text-[#38BDF8]"
                >
                  Cartografia Oculta · Expedições
                </div>
                <h2 class="mt-0.5 text-lg font-bold uppercase tracking-[0.1em]">
                  Setores Secretos do Universo
                </h2>
              </div>
              <span class="font-mono-lex text-xs text-[var(--fg-3)]">
                {{ save.unlockedSectors.length }}/{{ SECRET_SECTORS.length }} descobertos
              </span>
            </div>

            <p class="mt-2.5 text-xs text-[var(--fg-2)]">
              Eventos aleatórios durante as ondas revelam coordenadas ocultas. Cada setor secreto
              possui leis físicas próprias e paga uma recompensa generosa em Créditos Globais (¢).
            </p>

            <div class="mt-4 grid gap-3 overflow-y-auto md:grid-cols-3">
              <div
                v-for="sec in SECRET_SECTORS"
                :key="sec.key"
                class="flex flex-col justify-between border p-4"
                :style="{
                  borderColor: save.unlockedSectors.includes(sec.key)
                    ? sec.palette.accent
                    : 'var(--line)',
                }"
              >
                <div>
                  <div class="flex items-center justify-between font-mono-lex text-[10px]">
                    <span
                      :style="{
                        color: save.unlockedSectors.includes(sec.key)
                          ? sec.palette.accent
                          : 'var(--fg-3)',
                      }"
                    >
                      {{
                        save.unlockedSectors.includes(sec.key)
                          ? 'COORDENADA ATIVA'
                          : 'SINAL BLOQUEADO'
                      }}
                    </span>
                    <span
                      v-if="save.clearedSectors.includes(sec.key)"
                      class="text-[#4ADE80]"
                    >
                      ✓ CONCLUÍDO
                    </span>
                  </div>

                  <h3 class="mt-1.5 text-base font-bold text-[var(--fg-0)]">
                    {{ save.unlockedSectors.includes(sec.key) ? sec.name : 'Setor ???' }}
                  </h3>
                  <p class="mt-1 text-xs text-[var(--fg-2)]">
                    {{
                      save.unlockedSectors.includes(sec.key)
                        ? sec.subtitle
                        : 'Complete o evento correspondente em combate para triangular a rota.'
                    }}
                  </p>

                  <div
                    v-if="save.unlockedSectors.includes(sec.key)"
                    class="mt-3 space-y-1 border-t border-[var(--line-subtle)] pt-2 font-mono-lex text-[11px]"
                  >
                    <div class="text-[var(--fg-1)]">{{ sec.modifierText }}</div>
                    <div class="text-[#FACC15]">Recompensa: +{{ sec.reward }} ¢</div>
                    <div class="text-[var(--fg-3)]">
                      Guardião: {{ BOSS_DEFS[sec.boss].name }}
                    </div>
                  </div>
                  <div
                    v-else
                    class="mt-3 border-t border-[var(--line-subtle)] pt-2 font-mono-lex text-[11px] text-[#38BDF8]"
                  >
                    Pista: {{ sec.hint }}
                  </div>
                </div>

                <div class="mt-4">
                  <BaseButton
                    size="sm"
                    block
                    :disabled="!save.unlockedSectors.includes(sec.key)"
                    @click="launchExpedition(sec)"
                  >
                    {{
                      save.unlockedSectors.includes(sec.key) ? 'Iniciar expedição' : 'Bloqueado'
                    }}
                  </BaseButton>
                </div>
              </div>
            </div>

            <div class="mt-5 flex justify-end border-t border-[var(--line)] pt-3">
              <BaseButton variant="secondary" @click="screen = 'menu'">Voltar ao menu</BaseButton>
            </div>
          </div>
        </div>

        <!-- Tela de Conquistas & Registro -->
        <div
          v-if="screen === 'achievements'"
          class="absolute inset-0 z-20 flex items-center justify-center bg-[#070911]/88 p-4"
        >
          <div
            class="draft-frame draft-frame--accent flex max-h-full w-full max-w-[780px] flex-col bg-[#0B0D1A] p-6"
          >
            <div class="flex items-center justify-between border-b border-[var(--line)] pb-3">
              <div>
                <div
                  class="font-mono-lex text-[10px] uppercase tracking-[0.22em] text-[var(--lex-300)]"
                >
                  Memória de Bordo · Lex-412
                </div>
                <h2 class="mt-0.5 text-lg font-bold uppercase tracking-[0.1em]">
                  Conquistas & Eventos
                </h2>
              </div>
              <div class="font-mono-lex text-xs text-[var(--fg-2)]">
                {{ save.achievements.length }}/{{ ACHIEVEMENTS.length }} desbloqueadas
              </div>
            </div>

            <div
              class="mt-3 grid grid-cols-4 gap-2 border-b border-[var(--line-subtle)] pb-3 text-center font-mono-lex text-[11px]"
            >
              <div class="border border-[var(--line)] p-2">
                <div class="text-sm font-bold text-[#38BDF8]">{{ save.eventStats.derelicts }}</div>
                <div class="text-[10px] text-[var(--fg-3)]">Destroços</div>
              </div>
              <div class="border border-[var(--line)] p-2">
                <div class="text-sm font-bold text-[#FACC15]">{{ save.eventStats.beacons }}</div>
                <div class="text-[10px] text-[var(--fg-3)]">Faróis</div>
              </div>
              <div class="border border-[var(--line)] p-2">
                <div class="text-sm font-bold text-[#FB923C]">{{ save.eventStats.storms }}</div>
                <div class="text-[10px] text-[var(--fg-3)]">Tormentas</div>
              </div>
              <div class="border border-[var(--line)] p-2">
                <div class="text-sm font-bold text-[#C084FC]">{{ save.eventStats.anomalies }}</div>
                <div class="text-[10px] text-[var(--fg-3)]">Fendas</div>
              </div>
            </div>

            <div class="mt-3 grid min-h-0 flex-1 gap-2 overflow-y-auto pr-1 md:grid-cols-2">
              <div
                v-for="ach in ACHIEVEMENTS"
                :key="ach.id"
                class="flex items-start gap-3 border p-2.5"
                :class="
                  save.achievements.includes(ach.id)
                    ? 'border-[var(--line-strong)] bg-white/[0.03]'
                    : 'border-[var(--line-subtle)] opacity-55'
                "
              >
                <span
                  class="flex h-8 w-8 shrink-0 items-center justify-center font-mono-lex text-sm font-bold"
                  :style="{
                    background: save.achievements.includes(ach.id) ? ach.color : '#1E293B',
                    color: save.achievements.includes(ach.id) ? '#0B0D1A' : '#64748B',
                  }"
                >
                  {{ ach.badge }}
                </span>
                <div class="min-w-0">
                  <div class="text-xs font-bold text-[var(--fg-0)]">{{ ach.name }}</div>
                  <div class="mt-0.5 text-[11px] text-[var(--fg-3)]">{{ ach.desc }}</div>
                </div>
              </div>
            </div>

            <div class="mt-4 flex justify-end border-t border-[var(--line)] pt-3">
              <BaseButton variant="secondary" @click="screen = 'menu'">Voltar ao menu</BaseButton>
            </div>
          </div>
        </div>

        <!-- Pausa -->
        <div
          v-if="screen === 'paused'"
          class="absolute inset-0 z-20 flex items-center justify-center bg-[#070911]/70"
        >
          <div class="draft-frame bg-[#070911] px-8 py-6 text-center">
            <div class="font-mono-lex text-xs uppercase tracking-[0.2em] text-[var(--lex-300)]">
              Simulação pausada
            </div>
            <div class="mt-4 flex items-center gap-3">
              <BaseButton @click="togglePause">Continuar (P)</BaseButton>
              <BaseButton variant="secondary" @click="backToMenu">Sair para o menu</BaseButton>
            </div>
            <p class="mt-3 text-[11px] text-[var(--fg-3)]">
              Créditos e conquistas são salvos imediatamente; a campanha salva a cada setor.
            </p>
          </div>
        </div>

        <!-- Loja Interativa -->
        <OrbitShop
          v-if="screen === 'shop'"
          :save="save"
          :in-campaign="shopInCampaign"
          :continue-label="shopCtx.continueLabel"
          :quote="shopCtx.quote"
          @changed="onShopChanged"
          @continue="onShopContinue"
        />

        <!-- Vitória em Expedição Secreta -->
        <div
          v-if="screen === 'expedition_clear' && clearedExpedition"
          class="absolute inset-0 z-20 flex items-center justify-center bg-[#070911]/82"
        >
          <div class="draft-frame draft-frame--accent w-[460px] bg-[#070911] p-7 text-center">
            <div class="font-mono-lex text-[10px] uppercase tracking-[0.22em] text-[#4ADE80]">
              Expedição concluída
            </div>
            <h2 class="mt-1.5 text-2xl font-bold uppercase tracking-[0.12em]">
              {{ clearedExpedition.sector.name }}
            </h2>
            <p class="mt-2 font-mono-lex text-sm text-[#FACC15]">
              Recompensa transferida: +{{ clearedExpedition.reward }} ¢
            </p>
            <p class="mt-1 text-xs text-[var(--fg-3)]">
              Saldo global na Âncora: {{ save.credits }} ¢
            </p>
            <div class="mt-6 flex flex-col gap-2.5">
              <BaseButton size="lg" block @click="openWorkshopFromExpeditionClear">
                Ir para a Oficina · {{ save.credits }} ¢
              </BaseButton>
              <BaseButton variant="secondary" block @click="backToMenu">Menu principal</BaseButton>
            </div>
          </div>
        </div>

        <!-- Escolha final -->
        <div
          v-if="screen === 'choice'"
          class="absolute inset-0 z-20 flex items-center justify-center bg-[#070911]/85"
        >
          <div class="draft-frame draft-frame--accent w-[560px] bg-[#070911] p-7 text-center">
            <div class="font-mono-lex text-[10px] uppercase tracking-[0.22em] text-[var(--lex-300)]">
              A escolha de Lex
            </div>
            <h2 class="mt-2 text-xl font-bold uppercase tracking-[0.1em]">Alvorada espera</h2>
            <div class="mt-6 grid grid-cols-2 gap-3 text-left">
              <button
                type="button"
                class="cursor-pointer border border-[var(--line-strong)] p-4 transition-colors hover:border-[var(--lex-400)] hover:bg-white/[0.04]"
                @click="chooseEnding('cross')"
              >
                <div class="text-sm font-bold">Atravessar</div>
                <div class="mt-1 text-xs text-[var(--fg-3)]">
                  Tornar-se a nova guardiã. O Arquivo da humanidade sobrevive. Lex não volta.
                </div>
              </button>
              <button
                type="button"
                class="cursor-pointer border border-[var(--line-strong)] p-4 transition-colors hover:border-[var(--lex-400)] hover:bg-white/[0.04]"
                @click="chooseEnding('seal')"
              >
                <div class="text-sm font-bold">Selar o buraco</div>
                <div class="mt-1 text-xs text-[var(--fg-3)]">
                  Libertar todas as cópias. O Arquivo se apaga. Lex vive.
                </div>
              </button>
            </div>
          </div>
        </div>

        <!-- Fim de jogo -->
        <div
          v-if="screen === 'gameover'"
          class="absolute inset-0 z-20 flex items-center justify-center bg-[#070911]/70"
        >
          <div class="draft-frame draft-frame--accent w-[440px] bg-[#070911]/95 p-7 text-center">
            <div class="font-mono-lex text-[10px] uppercase tracking-[0.22em] text-[var(--lex-300)]">
              Sinal encerrado
            </div>
            <h2 class="mt-1.5 text-2xl font-bold uppercase tracking-[0.14em]">Fim de Órbita</h2>
            <p class="mt-2 text-xs text-[var(--fg-2)]">{{ gameOverLine }}</p>
            <p v-if="gameOverInfo" class="mt-2 font-mono-lex text-sm text-[var(--fg-1)]">
              Pontuação: <strong class="text-[var(--lex-300)]">{{ gameOverInfo.score }}</strong>
              · {{ gameOverInfo.label }}
            </p>
            <div class="mt-6 flex flex-col gap-2.5">
              <BaseButton size="lg" block @click="retryFromCheckpoint">
                {{
                  gameOverInfo?.mode === 'free'
                    ? 'Jogar novamente (Enter)'
                    : gameOverInfo?.mode === 'expedition'
                      ? 'Repetir expedição (Enter)'
                      : 'Recomeçar o setor (Enter)'
                }}
              </BaseButton>
              <BaseButton variant="secondary" block @click="openWorkshopFromGameOver">
                Oficina · {{ save.credits }} ¢
              </BaseButton>
              <BaseButton variant="ghost" block @click="backToMenu">Menu</BaseButton>
            </div>
          </div>
        </div>

        <!-- Final -->
        <div
          v-if="screen === 'ending' && endingKind"
          class="absolute inset-0 z-20 flex items-center justify-center bg-[#070911]/92"
        >
          <div class="draft-frame draft-frame--accent w-[490px] bg-[#070911] p-8 text-center">
            <div class="font-mono-lex text-[10px] uppercase tracking-[0.22em] text-[var(--lex-300)]">
              Fim da campanha
            </div>
            <h2 class="mt-2 text-2xl font-bold uppercase tracking-[0.12em]">
              {{ ENDINGS[endingKind].title }}
            </h2>
            <p class="mt-3 text-xs text-[var(--fg-2)]">
              {{ gameOverBoss }} derrotada · {{ save.kills }} inimigos destruídos ·
              {{ save.credits }} ¢ guardados.
            </p>
            <p class="mt-1 text-xs text-[var(--fg-3)]">
              Núcleos de campanha ({{ MAX_CAMPAIGN_CORES }}◈ máx.) cumpriram seu ciclo; suas moedas
              globais, upgrades e setores secretos continuam salvos.
            </p>
            <div class="mt-6">
              <BaseButton size="lg" @click="backToMenu">Voltar ao menu</BaseButton>
            </div>
          </div>
        </div>

        <!-- Caixa de diálogo -->
        <div
          v-if="dlg"
          class="absolute inset-x-0 bottom-0 z-30 cursor-pointer p-5"
          @click.stop="advanceDialogue"
          @mousedown.stop
        >
          <div class="draft-frame mx-auto max-w-[760px] bg-[#0B0D1A]/96 px-6 py-4">
            <div
              class="font-mono-lex text-[11px] font-bold uppercase tracking-[0.2em]"
              :style="{ color: speakerColor }"
            >
              {{ speaker }}
            </div>
            <p class="mt-2 min-h-[3.2em] text-[15px] leading-relaxed text-[var(--fg-0)]">
              {{ typed }}
            </p>
            <div class="mt-1 flex justify-between font-mono-lex text-[10px] text-[var(--fg-3)]">
              <span>ESC pular tudo</span>
              <span>Enter ▶ {{ dlg.i + 1 }}/{{ dlg.lines.length }}</span>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>
