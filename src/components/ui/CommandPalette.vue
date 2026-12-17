<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Search,
  Home,
  Globe,
  Puzzle,
  ArrowLeftRight,
  Palette,
  Contrast,
  Sparkles,
  Wrench,
  StickyNote,
  Settings,
} from 'lucide-vue-next';
import { useUiStore } from '@/stores/ui';
import { openExtensionPage } from '@/shared/chrome/tabs';

const ui = useUiStore();
const router = useRouter();

const query = ref('');
const selectedIndex = ref(0);
const inputRef = ref<HTMLInputElement | null>(null);

interface CommandItem {
  id: string;
  label: string;
  description: string;
  keywords: string;
  icon: typeof Home;
  run: () => void;
}

const commands: CommandItem[] = [
  {
    id: 'home',
    label: 'Início — Versículo do dia',
    description: 'Versículo aleatório, favoritos e atalhos',
    keywords: 'inicio home biblia versiculo favoritos',
    icon: Home,
    run: () => void router.push('/'),
  },
  {
    id: 'wp-detector',
    label: 'WordPress — Detector',
    description: 'Inspecionar meta, REST API e diretórios WP',
    keywords: 'wordpress wp detector download latest zip',
    icon: Globe,
    run: () => void router.push('/wordpress'),
  },
  {
    id: 'wp-plugins',
    label: 'WordPress — Catálogo de Plugins',
    description: '15 plugins essenciais com Ver e Instalar',
    keywords: 'wordpress plugins elementor rank math seopress redirection wordfence',
    icon: Puzzle,
    run: () => void router.push('/wordpress/plugins'),
  },
  {
    id: 'wp-redirect',
    label: 'WordPress — Criar Redirect 301',
    description: 'Integração direta com o plugin Redirection',
    keywords: 'wordpress redirect 301 redirection url slug',
    icon: ArrowLeftRight,
    run: () => void router.push('/wordpress/redirection'),
  },
  {
    id: 'design-picker',
    label: 'Design — Color Picker',
    description: 'Seletor HSV com HEX, RGB e HSL',
    keywords: 'design cor color picker hex rgb hsl hsv',
    icon: Palette,
    run: () => void router.push('/design'),
  },
  {
    id: 'design-contrast',
    label: 'Design — Contrast Checker WCAG 2.1',
    description: 'Calcular luminância e conformidade AA/AAA',
    keywords: 'design contraste wcag acessibilidade aa aaa',
    icon: Contrast,
    run: () => void router.push('/design/contrast'),
  },
  {
    id: 'design-gradient',
    label: 'Design — Gerador de Gradiente CSS',
    description: 'Gradientes lineares e radiais prontos para copiar',
    keywords: 'design gradiente css linear radial',
    icon: Sparkles,
    run: () => void router.push('/design/gradient'),
  },
  {
    id: 'tools',
    label: 'Ferramentas — Design Mode & Validador de E-mail',
    description: 'Editar texto da página e gerar script de e-mail corporativo',
    keywords: 'ferramentas tools design mode email corporativo validacao script',
    icon: Wrench,
    run: () => void router.push('/tools'),
  },
  {
    id: 'notes',
    label: 'Lex Note — Abrir Bloco de Notas',
    description: 'Abre o editor completo em uma nova aba',
    keywords: 'notas notes bloco quill',
    icon: StickyNote,
    run: () => void openExtensionPage('notes.html'),
  },
  {
    id: 'settings',
    label: 'Configurações',
    description: 'Exportar/importar notas, permissões e dados locais',
    keywords: 'configuracoes settings backup exportar importar permissoes',
    icon: Settings,
    run: () => void router.push('/settings'),
  },
];

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return commands;
  return commands.filter(
    (c) =>
      c.label.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q) ||
      c.keywords.includes(q),
  );
});

watch(
  () => ui.commandPaletteOpen,
  async (isOpen) => {
    if (isOpen) {
      query.value = '';
      selectedIndex.value = 0;
      await nextTick();
      inputRef.value?.focus();
    }
  },
);

watch(filtered, () => {
  selectedIndex.value = 0;
});

function execute(item: CommandItem): void {
  ui.closeCommandPalette();
  item.run();
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    if (filtered.value.length > 0) {
      selectedIndex.value = (selectedIndex.value + 1) % filtered.value.length;
    }
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    if (filtered.value.length > 0) {
      selectedIndex.value =
        (selectedIndex.value - 1 + filtered.value.length) % filtered.value.length;
    }
  } else if (event.key === 'Enter') {
    event.preventDefault();
    const target = filtered.value[selectedIndex.value];
    if (target) execute(target);
  } else if (event.key === 'Escape') {
    ui.closeCommandPalette();
  }
}
</script>

<template>
  <div
    v-if="ui.commandPaletteOpen"
    class="fixed inset-0 z-50 flex items-start justify-center bg-black/65 pt-16 backdrop-blur-[2px]"
    @click.self="ui.closeCommandPalette()"
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Paleta de comandos"
      class="w-[520px] overflow-hidden rounded-[var(--radius-lg)] border border-[var(--line-strong)] bg-[var(--bg-2)] shadow-2xl"
      @keydown="onKeydown"
    >
      <div class="flex items-center gap-3 border-b border-[var(--line)] px-4 py-3">
        <Search class="h-5 w-5 text-[var(--lex-300)]" />
        <input
          ref="inputRef"
          v-model="query"
          type="text"
          placeholder="Ir para ferramenta ou ação..."
          aria-label="Buscar comando"
          class="flex-1 bg-transparent text-sm text-[var(--fg-0)] placeholder:text-[var(--fg-3)] focus:outline-none"
        />
        <kbd class="rounded bg-white/8 px-2 py-0.5 font-mono-lex text-xs text-[var(--fg-2)]">
          ESC
        </kbd>
      </div>

      <div class="max-h-80 overflow-y-auto p-2">
        <div v-if="filtered.length === 0" class="py-10 text-center text-sm text-[var(--fg-3)]">
          Nenhum comando encontrado.
        </div>

        <button
          v-for="(item, idx) in filtered"
          :key="item.id"
          type="button"
          class="flex w-full items-center gap-3.5 rounded-[var(--radius-sm)] px-3.5 py-2.5 text-left transition-colors cursor-pointer"
          :class="
            idx === selectedIndex
              ? 'bg-[#525bff24] text-[var(--fg-0)]'
              : 'text-[var(--fg-1)] hover:bg-white/5'
          "
          @mouseenter="selectedIndex = idx"
          @click="execute(item)"
        >
          <component :is="item.icon" class="h-5 w-5 shrink-0 text-[var(--lex-300)]" />
          <div class="min-w-0 flex-1">
            <div class="truncate text-sm font-semibold">{{ item.label }}</div>
            <div class="truncate text-xs text-[var(--fg-2)]">{{ item.description }}</div>
          </div>
        </button>
      </div>
    </div>
  </div>
</template>
