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
    class="flex items-center gap-3.5 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg-2)] p-4 transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--bg-3)]"
  >
    <div
      class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-mono-lex text-xs font-bold text-white"
      :style="{ backgroundColor: plugin.accent }"
      aria-hidden="true"
    >
      {{ plugin.initials }}
    </div>

    <div class="min-w-0 flex-1">
      <h3 class="truncate text-sm font-semibold text-[var(--fg-0)]" :title="plugin.name">
        {{ plugin.name }}
      </h3>
      <p class="mt-1 line-clamp-2 text-[13px] leading-snug text-[var(--fg-2)]">
        {{ plugin.description }}
      </p>
    </div>

    <div class="flex shrink-0 items-center gap-2">
      <IconButton
        label="Visualizar plugin no wp-admin"
        variant="surface"
        size="sm"
        :disabled="busy"
        @click="$emit('view', plugin)"
      >
        <Eye class="h-4 w-4" />
      </IconButton>
      <IconButton
        label="Instalar plugin"
        variant="primary"
        size="sm"
        :disabled="busy"
        @click="$emit('install', plugin)"
      >
        <Download class="h-4 w-4" />
      </IconButton>
    </div>
  </article>
</template>
