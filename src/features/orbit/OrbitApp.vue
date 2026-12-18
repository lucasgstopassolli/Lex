<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { Coins, Pause, Play, Sparkles, Volume2, VolumeX, X } from 'lucide-vue-next';
import whiteHoleUrl from '@/assets/img/white-hole.svg';
import BaseButton from '@/components/ui/BaseButton.vue';
import OrbitShop from '@/features/orbit/OrbitShop.vue';
import { getStorageValue, setStorageValue } from '@/shared/storage';
import { OrbitSynth } from '@/features/orbit/orbit.audio';
import { OrbitGame, type GameCallbacks, type GameMode, type HudState } from '@/features/orbit/orbit.game';
import { BOSS_DEFS, POWER_DEFS, SECTORS, type BossId } from '@/features/orbit/orbit.data';
import {
  defaultOrbitSave,
  sanitizeOrbitSave,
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
  SECTOR_INTROS,
  SHOP_INTRO,
  SPEAKER_COLORS,
  type DialogueLine,
} from '@/features/orbit/orbit.story';
import type { OrbitHighScore } from '@/features/orbit/orbit.engine';

type Screen = 'menu' | 'cutscene' | 'playing' | 'paused' | 'shop' | 'choice' | 'gameover' | 'ending';

const canvasRef = ref<HTMLCanvasElement | null>(null);
const containerRef = ref<HTMLElement | null>(null);

const screen = ref<Screen>('menu');
const save = reactive(defaultOrbitSave());
const highScores = ref<OrbitHighScore[]>([]);
const muted = ref(false);
const scanlines = ref(true);
const hud = ref<HudState | null>(null);
const gameOverInfo = ref<{ score: number; wave: number; mode: GameMode } | null>(null);
const gameOverLine = ref(GAME_OVER_LINES[0] ?? '');
const endingKind = ref<OrbitEnding | null>(null);

const synth = new OrbitSynth();
let game: OrbitGame | null = null;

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
  }, 1500);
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
  synth.muted = muted.value;
  try {
    await setStorageValue('orbitMuted', muted.value);
  } catch {
    // ignore
  }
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
  'Eu vi tantas Lex passarem aqui… você tem o meu favoritismo.',
];

function pickQuote(): string {
  return SHOP_QUOTES[Math.floor(Math.random() * SHOP_QUOTES.length)] ?? '';
}

function openShop(ctx: { continueLabel: string; quote?: string; onContinue: () => void }): void {
  shopCtx.value = {
    continueLabel: ctx.continueLabel,
    quote: ctx.quote ?? pickQuote(),
    onContinue: ctx.onContinue,
  };
  game?.setFrozen(true);
  screen.value = 'shop';
  void persist();
}

function onShopChanged(ok: boolean): void {
  if (ok) {
    synth.buy();
    game?.refreshStats();
    markDirty();
  } else {
    synth.deny();
  }
}

function onShopContinue(): void {
  void persist();
  shopCtx.value.onContinue();
}

function openWorkshopFromMenu(): void {
  openShop({
    continueLabel: 'Voltar ao menu',
    onContinue: () => {
      screen.value = 'menu';
      game?.setFrozen(false);
    },
  });
}

function openWorkshopFromGameOver(): void {
  openShop({
    continueLabel: 'Voltar',
    onContinue: () => {
      screen.value = 'gameover';
    },
  });
}

/* --------------------------------- Fluxos --------------------------------- */

function beginPlaying(): void {
  screen.value = 'playing';
}

function startNewCampaign(): void {
  save.campaign = { sector: 0, started: true, finished: false, ending: null };
  void persist();
  screen.value = 'cutscene';
  runDialogue(PROLOGUE, () => {
    openShop({
      continueLabel: 'Partir para o Setor 1',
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
  const sector = save.campaign.sector;
  screen.value = 'cutscene';
  runDialogue(SECTOR_INTROS[sector] ?? [], () => {
    game?.startCampaign(sector);
    beginPlaying();
  });
}

function startFreeMode(): void {
  screen.value = 'cutscene';
  runDialogue(FREE_MODE_INTRO, () => {
    game?.startFree();
    beginPlaying();
  });
}

function retryFromCheckpoint(): void {
  if (gameOverInfo.value?.mode === 'free') {
    game?.startFree();
  } else {
    game?.beginSector(save.campaign.sector);
  }
  gameOverInfo.value = null;
  beginPlaying();
}

function backToMenu(): void {
  game?.quitToAttract();
  hud.value = null;
  screen.value = 'menu';
  void persist();
}

function chooseEnding(kind: OrbitEnding): void {
  endingKind.value = kind;
  save.campaign.finished = true;
  save.campaign.ending = kind;
  save.campaign.sector = 0;
  save.campaign.started = false;
  void persist();
  screen.value = 'cutscene';
  runDialogue(ENDINGS[kind].lines, () => {
    screen.value = 'ending';
  });
}

const callbacks: GameCallbacks = {
  onHud: (h) => {
    hud.value = h;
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
      onContinue: () => {
        game?.continueFree();
        beginPlaying();
      },
    });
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
  if (game && screen.value === 'playing') game.mouseFiring = true;
}

function onCanvasMouseUp(): void {
  if (game) game.mouseFiring = false;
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
    scanlines.value = !scanlines.value;
    return;
  }

  if (dlg.value) {
    if (code === 'Enter' || code === 'Space') {
      e.preventDefault();
      advanceDialogue();
    } else if (code === 'Escape') {
      e.preventDefault();
      // Pular o diálogo inteiro.
      if (dlg.value) {
        dlg.value.i = dlg.value.lines.length - 1;
        finishDialogue();
      }
    }
    return;
  }

  if (!game) return;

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
  // Uma única aba do Lex Orbit por sessão.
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
    synth.muted = muted.value;
    Object.assign(save, sanitizeOrbitSave(await getStorageValue('orbitSave')));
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
});

onBeforeUnmount(() => {
  stopTyping();
  game?.destroy();
  void persist();
  window.removeEventListener('resize', resize);
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('keyup', onKeyUp);
});

const inRunHud = computed(
  () => hud.value && hud.value.mode !== 'attract' && ['playing', 'paused', 'cutscene', 'shop', 'gameover'].includes(screen.value),
);
const bestWaveText = computed(() => (save.free.bestWave > 0 ? `Recorde: onda ${save.free.bestWave}` : 'Sem recordes ainda'));
const bossesText = computed(() => `${save.bosses.length}/5 chefões derrotados`);
const sectorForMenu = computed(() => SECTORS[save.campaign.sector]?.name ?? '');
const endingLabel = computed(() =>
  save.campaign.ending === 'cross' ? 'A Guardiã' : save.campaign.ending === 'seal' ? 'A Última Lex' : '',
);
const gameOverBoss = computed(() => (endingKind.value ? BOSS_DEFS.alvorada.name : ''));
</script>

<template>
  <div class="flex h-screen flex-col overflow-hidden bg-[var(--bg-0)] text-[var(--fg-0)] select-none">
    <!-- Barra superior -->
    <header
      class="flex h-13 shrink-0 items-center justify-between gap-4 border-b border-[var(--line)] bg-[var(--bg-0)] px-6"
    >
      <div class="flex items-center gap-3">
        <img :src="whiteHoleUrl" alt="Lex" class="h-7 w-7 opacity-90" />
        <span class="font-brand-lex text-base font-bold uppercase tracking-[0.12em]">Lex</span>
        <span class="font-mono-lex text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--lex-300)]">
          Orbit
        </span>
      </div>

      <div v-if="inRunHud && hud" class="flex min-w-0 items-center gap-5 font-mono-lex">
        <div class="flex items-baseline gap-1.5">
          <span class="text-[10px] uppercase tracking-[0.12em] text-[var(--fg-3)]">Pts</span>
          <span class="text-sm font-bold">{{ String(hud.score).padStart(6, '0') }}</span>
        </div>
        <div class="flex items-center gap-1.5 text-[#FACC15]" title="Créditos">
          <Coins class="h-3.5 w-3.5" />
          <span class="text-sm font-bold">{{ hud.credits }}</span>
        </div>
        <div class="flex items-center gap-1" title="Casco">
          <span
            v-for="n in hud.hullMax"
            :key="n"
            class="h-3 w-3 border"
            :class="n <= hud.hull ? 'border-[#4ADE80] bg-[#4ADE80]' : 'border-[var(--line-strong)]'"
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
              <span class="block h-full bg-[var(--lex-400)]" :style="{ width: `${hud.hyperReady * 100}%` }" />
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
          title="Scanlines (B)"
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
          title="Som (M)"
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
          style="background: repeating-linear-gradient(to bottom, rgba(0,0,0,0) 0, rgba(0,0,0,0) 2px, rgba(0,0,0,0.35) 3px)"
        />

        <!-- Menu principal -->
        <div
          v-if="screen === 'menu'"
          class="absolute inset-0 z-20 flex items-center justify-center bg-[#070911]/60"
        >
          <div class="draft-frame draft-frame--accent w-[480px] bg-[#070911]/95 p-7 text-center">
            <div class="font-mono-lex text-[10px] uppercase tracking-[0.22em] text-[var(--lex-300)]">
              Easter Egg · Pixel Space Opera
            </div>
            <h1 class="mt-1.5 text-3xl font-bold uppercase tracking-[0.14em]">Lex Orbit</h1>
            <p class="mt-1 text-xs text-[var(--fg-2)]">O Sinal de Alvorada</p>

            <div class="mt-6 flex flex-col gap-2.5">
              <template v-if="save.campaign.started && !save.campaign.finished">
                <BaseButton size="lg" block @click="continueCampaign">
                  Continuar campanha · Setor {{ save.campaign.sector + 1 }}
                </BaseButton>
                <div class="-mt-1 text-[11px] text-[var(--fg-3)]">{{ sectorForMenu }} · {{ bossesText }}</div>
                <BaseButton variant="secondary" block @click="startNewCampaign">Nova campanha</BaseButton>
              </template>
              <template v-else>
                <BaseButton size="lg" block @click="startNewCampaign">
                  {{ save.campaign.finished ? 'Nova campanha (mantém upgrades)' : 'Iniciar campanha' }}
                </BaseButton>
                <div v-if="save.campaign.finished" class="-mt-1 text-[11px] text-[#4ADE80]">
                  Campanha concluída · Final: {{ endingLabel }}
                </div>
              </template>
              <BaseButton variant="secondary" block @click="startFreeMode">
                Modo livre (infinito)
              </BaseButton>
              <div class="-mt-1 text-[11px] text-[var(--fg-3)]">{{ bestWaveText }}</div>
              <BaseButton variant="ghost" block @click="openWorkshopFromMenu">
                <Coins class="h-4 w-4 text-[#FACC15]" /> Oficina · {{ save.credits }} ¢
              </BaseButton>
            </div>

            <div
              v-if="highScores.length > 0"
              class="mt-5 border-t border-b border-[var(--line)] py-3 text-left font-mono-lex text-xs"
            >
              <div class="mb-1.5 text-[10px] uppercase tracking-[0.14em] text-[var(--fg-3)]">
                Melhores órbitas (modo livre)
              </div>
              <div
                v-for="(hs, idx) in highScores"
                :key="`${hs.score}-${idx}`"
                class="flex items-center justify-between py-0.5"
              >
                <span class="text-[var(--fg-3)]">0{{ idx + 1 }}</span>
                <span class="font-semibold">{{ String(hs.score).padStart(6, '0') }}</span>
                <span class="text-[11px] text-[var(--fg-3)]">Onda {{ hs.wave }} · {{ hs.date }}</span>
              </div>
            </div>

            <div
              class="mt-5 grid grid-cols-2 gap-y-1.5 border-t border-[var(--line-subtle)] pt-4 text-left font-mono-lex text-[11px] text-[var(--fg-3)]"
            >
              <span><strong class="text-[var(--fg-1)]">A / D · ← / →</strong> Girar</span>
              <span><strong class="text-[var(--fg-1)]">W · ↑</strong> Propulsão</span>
              <span><strong class="text-[var(--fg-1)]">Espaço / Clique</strong> Disparar</span>
              <span><strong class="text-[var(--fg-1)]">Shift / S</strong> Hiperespaço</span>
              <span><strong class="text-[var(--fg-1)]">Q</strong> Bomba Nova</span>
              <span><strong class="text-[var(--fg-1)]">R</strong> Kit de Reparo</span>
            </div>
          </div>
        </div>

        <!-- Pausa -->
        <div v-if="screen === 'paused'" class="absolute inset-0 z-20 flex items-center justify-center bg-[#070911]/70">
          <div class="draft-frame bg-[#070911] px-8 py-6 text-center">
            <div class="font-mono-lex text-xs uppercase tracking-[0.2em] text-[var(--lex-300)]">
              Simulação pausada
            </div>
            <div class="mt-4 flex items-center gap-3">
              <BaseButton @click="togglePause">Continuar (P)</BaseButton>
              <BaseButton variant="secondary" @click="backToMenu">Sair para o menu</BaseButton>
            </div>
            <p class="mt-3 text-[11px] text-[var(--fg-3)]">O progresso da campanha é salvo a cada setor.</p>
          </div>
        </div>

        <!-- Loja -->
        <OrbitShop
          v-if="screen === 'shop'"
          :save="save"
          :continue-label="shopCtx.continueLabel"
          :quote="shopCtx.quote"
          @changed="onShopChanged"
          @continue="onShopContinue"
        />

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
              ·
              {{ gameOverInfo.mode === 'free' ? `Onda ${gameOverInfo.wave}` : `Setor ${gameOverInfo.wave}` }}
            </p>
            <div class="mt-6 flex flex-col gap-2.5">
              <BaseButton size="lg" block @click="retryFromCheckpoint">
                {{ gameOverInfo?.mode === 'free' ? 'Jogar novamente (Enter)' : 'Recomeçar o setor (Enter)' }}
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
          <div class="draft-frame draft-frame--accent w-[480px] bg-[#070911] p-8 text-center">
            <div class="font-mono-lex text-[10px] uppercase tracking-[0.22em] text-[var(--lex-300)]">
              Fim da campanha
            </div>
            <h2 class="mt-2 text-2xl font-bold uppercase tracking-[0.12em]">{{ ENDINGS[endingKind].title }}</h2>
            <p class="mt-3 text-xs text-[var(--fg-2)]">
              {{ gameOverBoss }} derrotada · {{ save.kills }} inimigos destruídos · {{ save.credits }} ¢ guardados.
            </p>
            <p class="mt-1 text-xs text-[var(--fg-3)]">
              Seus upgrades foram mantidos. Jogue de novo para ver o outro final.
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
            <div class="font-mono-lex text-[11px] font-bold uppercase tracking-[0.2em]" :style="{ color: speakerColor }">
              {{ speaker }}
            </div>
            <p class="mt-2 min-h-[3.2em] text-[15px] leading-relaxed text-[var(--fg-0)]">{{ typed }}</p>
            <div class="mt-1 flex justify-between font-mono-lex text-[10px] text-[var(--fg-3)]">
              <span>ESC pular tudo</span>
              <span>Enter ▶ {{ (dlg.i + 1) }}/{{ dlg.lines.length }}</span>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>
