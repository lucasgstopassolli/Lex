<script setup lang="ts">
import { useUiStore } from '@/stores/ui';
import { CheckCircle2, AlertTriangle, XCircle, Info, Loader2, X } from 'lucide-vue-next';

const ui = useUiStore();
</script>

<template>
  <div
    aria-live="polite"
    aria-atomic="false"
    class="pointer-events-none fixed bottom-12 right-4 z-50 flex w-84 flex-col gap-2.5"
  >
    <TransitionGroup
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="translate-y-2 opacity-0"
      enter-to-class="translate-y-0 opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="translate-x-4 opacity-0"
    >
      <div
        v-for="toast in ui.toasts"
        :key="toast.id"
        role="status"
        class="pointer-events-auto flex items-start gap-3 rounded-[var(--radius-md)] border bg-[var(--bg-2)]/95 p-3.5 shadow-[var(--shadow-1)] backdrop-blur-md"
        :class="[
          toast.variant === 'success' && 'border-[#34d39944]',
          toast.variant === 'error' && 'border-[#fb718544]',
          toast.variant === 'warning' && 'border-[#fbbf2444]',
          toast.variant === 'info' && 'border-[#60a5fa44]',
          toast.variant === 'loading' && 'border-[#7c87ff55]',
        ]"
      >
        <CheckCircle2
          v-if="toast.variant === 'success'"
          class="mt-0.5 h-5 w-5 shrink-0 text-[var(--ok)]"
        />
        <XCircle
          v-else-if="toast.variant === 'error'"
          class="mt-0.5 h-5 w-5 shrink-0 text-[var(--err)]"
        />
        <AlertTriangle
          v-else-if="toast.variant === 'warning'"
          class="mt-0.5 h-5 w-5 shrink-0 text-[var(--warn)]"
        />
        <Loader2
          v-else-if="toast.variant === 'loading'"
          class="mt-0.5 h-5 w-5 shrink-0 animate-spin text-[var(--lex-300)]"
        />
        <Info v-else class="mt-0.5 h-5 w-5 shrink-0 text-[var(--info)]" />

        <div class="min-w-0 flex-1 text-[13px]">
          <p v-if="toast.title" class="font-semibold text-[var(--fg-0)]">
            {{ toast.title }}
          </p>
          <p class="text-[var(--fg-1)]" :class="toast.title && 'mt-0.5'">
            {{ toast.message }}
          </p>
        </div>

        <button
          type="button"
          aria-label="Fechar notificação"
          class="rounded-md p-1 text-[var(--fg-3)] hover:bg-white/8 hover:text-[var(--fg-0)] cursor-pointer"
          @click="ui.dismissToast(toast.id)"
        >
          <X class="h-4 w-4" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>
