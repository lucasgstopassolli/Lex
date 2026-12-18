<script setup lang="ts">
import { Download, Eye } from 'lucide-vue-next';
import type { PluginCatalogItem } from '@/types/models';
import IconButton from '@/components/ui/IconButton.vue';

defineProps<{
  plugin: PluginCatalogItem;
  busy?: boolean;
}>();

defineEmits<{
  install: [plugin: PluginCatalogItem];
  view: [plugin: PluginCatalogItem];
}>();
</script>

<template>
  <article
    class="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-white/[0.025]"
  >
    <div
      class="flex h-10 w-10 shrink-0 items-center justify-center border border-[var(--line)] font-mono-lex text-xs font-bold"
      :style="{ color: plugin.accent, borderColor: `${plugin.accent}55` }"
      aria-hidden="true"
    >
      {{ plugin.initials }}
    </div>

    <div class="min-w-0 flex-1">
      <h3 class="truncate text-sm font-semibold text-[var(--fg-0)]" :title="plugin.name">
        {{ plugin.name }}
      </h3>
      <p class="mt-0.5 line-clamp-1 text-[13px] text-[var(--fg-2)]">
        {{ plugin.description }}
      </p>
    </div>

    <div class="flex shrink-0 items-center gap-2">
      <IconButton
        label="Visualizar plugin no wp-admin"
        variant="ghost"
        size="sm"
        :disabled="busy"
        @click="$emit('view', plugin)"
      >
        <Eye class="h-4 w-4" />
      </IconButton>
      <IconButton
        label="Instalar plugin"
        variant="surface"
        size="sm"
        :disabled="busy"
        @click="$emit('install', plugin)"
      >
        <Download class="h-4 w-4" />
      </IconButton>
    </div>
  </article>
</template>
