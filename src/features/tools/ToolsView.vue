<script setup lang="ts">
import EmailValidation from './EmailValidation.vue';
import DesignModeCard from './DesignModeCard.vue';
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-xl font-bold tracking-tight text-[var(--fg-0)]">Ferramentas</h1>
      <p class="mt-0.5 text-[13px] text-[var(--fg-2)]">
        Utilitários técnicos para front-end e edição rápida em página
      </p>
    </div>

    <div class="draft-frame divide-y divide-[var(--line)]">
      <DesignModeCard />
      <EmailValidation />
    </div>
  </div>
</template>
