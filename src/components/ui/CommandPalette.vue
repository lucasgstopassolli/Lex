<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  Search,
  Home,
  Globe,
  Puzzle,
  Palette,
  Type,
  Grid3x3,
  Image as ImageIcon,
  Crosshair,
  Contrast,
  Sparkles,
  Layers,
  Scaling,
  Droplets,
  Ruler,
  Wrench,
  StickyNote,
  Settings,
  Orbit,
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
  secret?: boolean;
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
    label: 'WordPress — Gerenciamento e Saúde',
    description: 'Criticidade do site, versão do WP e plugins instalados',
    keywords: 'wordpress wp detector gerenciamento saude criticidade download latest zip',
    icon: Globe,
    run: () => void router.push('/wordpress'),
  },
  {
    id: 'wp-plugins',
    label: 'WordPress — Catálogo de Plugins',
    description: '15 plugins essenciais com Ver e Instalar',
    keywords: 'wordpress plugins elementor rank math seopress wordfence',
    icon: Puzzle,
    run: () => void router.push('/wordpress/plugins'),
  },
  {
    id: 'design-palette',
    label: 'Design — Paleta de Cores da Página',
    description: '5 cores principais e todas as cores distintas da aba ativa',
    keywords: 'design cor paleta cores pagina site hex css root',
    icon: Palette,
    run: () => void router.push('/design'),
  },
  {
    id: 'design-typography',
    label: 'Design — Inspetor de Tipografia',
    description: 'Fontes carregadas, pesos, tamanhos e escala tipográfica da página',
    keywords: 'design tipografia fontes font family size weight line height',
    icon: Type,
    run: () => void router.push('/design/typography'),
  },
  {
    id: 'design-grid',
    label: 'Design — Grid & Espaçamento Overlay',
    description: 'Projeta colunas, gutter, margem e baseline sobre o site ativo',
    keywords: 'design grid colunas overlay gutter baseline layout',
    icon: Grid3x3,
    run: () => void router.push('/design/grid'),
  },
  {
    id: 'design-assets',
    label: 'Design — Extrator de SVGs & Imagens',
    description: 'Lista, copia código SVG e baixa assets visuais da página',
    keywords: 'design svg imagens assets extrair baixar copiar icone',
    icon: ImageIcon,
    run: () => void router.push('/design/assets'),
  },
  {
    id: 'design-inspector',
    label: 'Design — Inspetor CSS ao Vivo',
    description: 'Passe o cursor sobre elementos e copie o CSS resumido',
    keywords: 'design inspetor css elemento hover medidas padding',
    icon: Crosshair,
    run: () => void router.push('/design/inspector'),
  },
  {
    id: 'css-contrast',
    label: 'CSS — Contrast Checker WCAG 2.1',
    description: 'Calcular luminância, UI 3:1 e correção automática AA/AAA',
    keywords: 'css design contraste wcag acessibilidade aa aaa',
    icon: Contrast,
    run: () => void router.push('/css'),
  },
  {
    id: 'css-gradient',
    label: 'CSS — Gerador de Gradiente',
    description: 'Gradientes lineares, radiais e cônicos com múltiplas paradas',
    keywords: 'css design gradiente linear radial conico tailwind',
    icon: Sparkles,
    run: () => void router.push('/css/gradient'),
  },
  {
    id: 'css-shadow',
    label: 'CSS — Gerador de Box-Shadow',
    description: 'Sombras em multicamadas com presets e exportação CSS/Tailwind',
    keywords: 'css design sombra box shadow camadas elevacao tailwind',
    icon: Layers,
    run: () => void router.push('/css/shadow'),
  },
  {
    id: 'css-clamp',
    label: 'CSS — Gerador de clamp() Responsivo',
    description: 'Tipografia e espaçamento fluido com simulador de viewport',
    keywords: 'css design clamp fluido responsivo tipografia viewport rem',
    icon: Scaling,
    run: () => void router.push('/css/clamp'),
  },
  {
    id: 'css-glass',
    label: 'CSS — Gerador de Glassmorphism',
    description: 'Backdrop blur, opacidade, saturação e borda translúcida',
    keywords: 'css design glass glassmorphism blur backdrop vidro tailwind',
    icon: Droplets,
    run: () => void router.push('/css/glass'),
  },
  {
    id: 'css-units',
    label: 'CSS — Conversor de Unidades',
    description: 'Conversão instantânea px, rem, em, vw e vh + escala rápida',
    keywords: 'css design unidades conversor px rem em vw vh escala',
    icon: Ruler,
    run: () => void router.push('/css/units'),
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
  {
    id: 'lex-orbit',
    label: 'Lex Orbit — Simulação Vetorial',
    description: 'Easter egg oculto em tela cheia',
    keywords: 'orbit white hole easter egg jogo nave',
    icon: Orbit,
    secret: true,
    run: () => void openExtensionPage('notes.html?view=orbit'),
  },
];

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return commands.filter((c) => !c.secret);
  return commands.filter(
    (c) =>
      (!c.secret || ['orbit', 'white hole', 'easter'].some((k) => k.startsWith(q) && q.length >= 3 || q.includes(k))) &&
      (c.label.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.keywords.includes(q)),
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
        <kbd class="bg-white/8 px-2 py-0.5 font-mono-lex text-xs text-[var(--fg-2)]">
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
