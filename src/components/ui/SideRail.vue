<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Home, Globe, Palette, Wrench, StickyNote, Settings } from 'lucide-vue-next';
import whiteHoleUrl from '@/assets/img/white-hole.svg';
import { openExtensionPage } from '@/shared/chrome/tabs';

const route = useRoute();
const router = useRouter();

const navItems = [
  { key: 'home', label: 'Início (1)', to: '/', match: (p: string) => p === '/', icon: Home },
  {
    key: 'wordpress',
    label: 'WordPress (2)',
    to: '/wordpress',
    match: (p: string) => p.startsWith('/wordpress'),
    icon: Globe,
  },
  {
    key: 'design',
    label: 'Design (3)',
    to: '/design',
    match: (p: string) => p.startsWith('/design'),
    icon: Palette,
  },
  {
    key: 'tools',
    label: 'Ferramentas (4)',
    to: '/tools',
    match: (p: string) => p.startsWith('/tools'),
    icon: Wrench,
  },
];

const isSettingsActive = computed(() => route.path.startsWith('/settings'));

function openNotes(): void {
  void openExtensionPage('notes.html');
}
</script>

<template>
  <nav
    aria-label="Navegação principal"
    class="flex w-[72px] shrink-0 flex-col items-center justify-between border-r border-[var(--line)] bg-[var(--bg-1)] py-4"
  >
    <div class="flex flex-col items-center gap-4">
      <button
        type="button"
        title="Lex — Início"
        aria-label="Ir para o início do Lex"
        class="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--line-strong)] bg-[var(--bg-2)] transition-colors hover:border-[var(--lex-400)] cursor-pointer"
        @click="router.push('/')"
      >
        <img :src="whiteHoleUrl" alt="Lex" class="h-7 w-7" />
      </button>

      <div class="h-px w-9 bg-[var(--line)]" />

      <div class="flex flex-col items-center gap-2">
        <button
          v-for="item in navItems"
          :key="item.key"
          type="button"
          :title="item.label"
          :aria-label="item.label"
          :aria-current="item.match(route.path) ? 'page' : undefined"
          class="relative flex h-11 w-11 items-center justify-center rounded-xl transition-colors duration-[var(--dur-1)] cursor-pointer"
          :class="
            item.match(route.path)
              ? 'bg-[#525bff24] text-[var(--lex-200)]'
              : 'text-[var(--fg-2)] hover:bg-white/6 hover:text-[var(--fg-0)]'
          "
          @click="router.push(item.to)"
        >
          <span
            v-if="item.match(route.path)"
            class="absolute -left-[14px] h-6 w-1 rounded-r-full bg-[var(--lex-400)]"
            aria-hidden="true"
          />
          <component :is="item.icon" class="h-5 w-5" :stroke-width="1.75" />
        </button>

        <button
          type="button"
          title="Lex Note (5)"
          aria-label="Abrir Lex Note em nova aba"
          class="flex h-11 w-11 items-center justify-center rounded-xl text-[var(--fg-2)] transition-colors duration-[var(--dur-1)] hover:bg-white/6 hover:text-[var(--fg-0)] cursor-pointer"
          @click="openNotes"
        >
          <StickyNote class="h-5 w-5" :stroke-width="1.75" />
        </button>
      </div>
    </div>

    <button
      type="button"
      title="Configurações"
      aria-label="Configurações"
      :aria-current="isSettingsActive ? 'page' : undefined"
      class="relative flex h-11 w-11 items-center justify-center rounded-xl transition-colors duration-[var(--dur-1)] cursor-pointer"
      :class="
        isSettingsActive
          ? 'bg-[#525bff24] text-[var(--lex-200)]'
          : 'text-[var(--fg-2)] hover:bg-white/6 hover:text-[var(--fg-0)]'
      "
      @click="router.push('/settings')"
    >
      <span
        v-if="isSettingsActive"
        class="absolute -left-[14px] h-6 w-1 rounded-r-full bg-[var(--lex-400)]"
        aria-hidden="true"
      />
      <Settings class="h-5 w-5" :stroke-width="1.75" />
    </button>
  </nav>
</template>
