<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Home, Globe, Palette, Code2, Wrench, StickyNote, Settings } from 'lucide-vue-next';
import whiteHoleUrl from '@/assets/img/white-hole.svg';
import { openExtensionPage } from '@/shared/chrome/tabs';
import { createOrbitTapTrigger } from '@/features/orbit/secretTrigger';

const route = useRoute();
const router = useRouter();
const tapLogo = createOrbitTapTrigger();

function onLogoClick(): void {
  if (!tapLogo()) {
    void router.push('/');
  }
}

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
    key: 'css',
    label: 'CSS (4)',
    to: '/css',
    match: (p: string) => p.startsWith('/css'),
    icon: Code2,
  },
  {
    key: 'tools',
    label: 'Ferramentas (5)',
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
    class="flex w-[52px] shrink-0 flex-col justify-between border-r border-[var(--line)] bg-[var(--bg-0)]"
  >
    <div class="flex w-full flex-col">
      <button
        type="button"
        title="Lex — Início"
        aria-label="Ir para o início do Lex"
        class="flex h-[50px] w-full items-center justify-center border-b border-[var(--line)] transition-opacity hover:opacity-80 cursor-pointer"
        @click="onLogoClick"
      >
        <img :src="whiteHoleUrl" alt="Lex" class="h-8 w-8" />
      </button>

      <div class="flex w-full flex-col">
        <button
          v-for="item in navItems"
          :key="item.key"
          type="button"
          :title="item.label"
          :aria-label="item.label"
          :aria-current="item.match(route.path) ? 'page' : undefined"
          class="relative flex h-11 w-full items-center justify-center transition-colors duration-[var(--dur-1)] cursor-pointer"
          :class="
            item.match(route.path)
              ? 'bg-[#525bff1a] text-[var(--lex-200)]'
              : 'text-[var(--fg-2)] hover:bg-white/[0.04] hover:text-[var(--fg-0)]'
          "
          @click="router.push(item.to)"
        >
          <span
            v-if="item.match(route.path)"
            class="absolute bottom-0 left-0 top-0 w-[2px] bg-[var(--lex-400)]"
            aria-hidden="true"
          />
          <component :is="item.icon" class="h-[19px] w-[19px]" :stroke-width="1.65" />
        </button>

        <button
          type="button"
          title="Lex Note (6)"
          aria-label="Abrir Lex Note em nova aba"
          class="flex h-11 w-full items-center justify-center text-[var(--fg-2)] transition-colors duration-[var(--dur-1)] hover:bg-white/[0.04] hover:text-[var(--fg-0)] cursor-pointer"
          @click="openNotes"
        >
          <StickyNote class="h-[19px] w-[19px]" :stroke-width="1.65" />
        </button>
      </div>
    </div>

    <button
      type="button"
      title="Configurações"
      aria-label="Configurações"
      :aria-current="isSettingsActive ? 'page' : undefined"
      class="relative flex h-11 w-full items-center justify-center border-t border-[var(--line)] transition-colors duration-[var(--dur-1)] cursor-pointer"
      :class="
        isSettingsActive
          ? 'bg-[#525bff1a] text-[var(--lex-200)]'
          : 'text-[var(--fg-2)] hover:bg-white/[0.04] hover:text-[var(--fg-0)]'
      "
      @click="router.push('/settings')"
    >
      <span
        v-if="isSettingsActive"
        class="absolute bottom-0 left-0 top-0 w-[2px] bg-[var(--lex-400)]"
        aria-hidden="true"
      />
      <Settings class="h-[19px] w-[19px]" :stroke-width="1.65" />
    </button>
  </nav>
</template>
