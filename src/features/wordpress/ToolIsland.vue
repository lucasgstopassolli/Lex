<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { sendRuntimeMessage } from '@/shared/chrome/messaging';

const expanded = ref(false);
const buttonsVisible = ref(false);
const feedback = ref('');

let hideBarTimeout: ReturnType<typeof setTimeout> | null = null;
let shrinkIslandTimeout: ReturnType<typeof setTimeout> | null = null;
let feedbackTimeout: ReturnType<typeof setTimeout> | null = null;

function clearTimers(): void {
  if (hideBarTimeout) clearTimeout(hideBarTimeout);
  if (shrinkIslandTimeout) clearTimeout(shrinkIslandTimeout);
  hideBarTimeout = null;
  shrinkIslandTimeout = null;
}

function showFeedback(text: string): void {
  feedback.value = text;
  if (feedbackTimeout) clearTimeout(feedbackTimeout);
  feedbackTimeout = setTimeout(() => {
    feedback.value = '';
  }, 2200);
}

function openBar(): void {
  clearTimers();
  expanded.value = true;
  buttonsVisible.value = true;
}

function handleMouseLeave(): void {
  hideBarTimeout = setTimeout(() => {
    buttonsVisible.value = false;
    shrinkIslandTimeout = setTimeout(() => {
      expanded.value = false;
    }, 400);
  }, 1500);
}

function handleMouseEnter(): void {
  clearTimers();
  if (expanded.value) {
    buttonsVisible.value = true;
  }
}

function handleEditAll(): void {
  const selectAllCheck = document.querySelector<HTMLInputElement>(
    '.check-column input[type="checkbox"]',
  );
  const bulkActionField = document.getElementById(
    'bulk-action-selector-top',
  ) as HTMLSelectElement | null;
  const applyBulkAction = document.getElementById('doaction') as HTMLElement | null;

  if (selectAllCheck && bulkActionField && applyBulkAction) {
    if (!selectAllCheck.checked) {
      selectAllCheck.click();
    }
    bulkActionField.value = 'edit';
    applyBulkAction.click();
  } else {
    showFeedback('Elementos de edição em massa não encontrados.');
  }
}

function handleViewAll(): void {
  const links = document.querySelectorAll<HTMLAnchorElement>('.view a');
  if (links.length === 0) {
    showFeedback('Nenhum link de visualização encontrado.');
    return;
  }
  links.forEach((link) => {
    if (link.href) {
      void sendRuntimeMessage({ type: 'CREATE_NEW_TAB', url: link.href, active: false });
    }
  });
  showFeedback(`${links.length} aba(s) aberta(s).`);
}

function handleViewSelected(): void {
  const checkedBoxes = document.querySelectorAll<HTMLInputElement>(
    'tbody .check-column input[type="checkbox"]:checked',
  );
  if (checkedBoxes.length === 0) {
    showFeedback('Nenhum item selecionado.');
    return;
  }

  let opened = 0;
  checkedBoxes.forEach((checkbox) => {
    const row = checkbox.closest('tr');
    const viewLink = row?.querySelector<HTMLAnchorElement>('.view a');
    if (viewLink?.href) {
      opened += 1;
      void sendRuntimeMessage({ type: 'CREATE_NEW_TAB', url: viewLink.href, active: false });
    }
  });

  if (opened > 0) {
    showFeedback(`${opened} item(ns) aberto(s).`);
  }
}

onBeforeUnmount(() => {
  clearTimers();
  if (feedbackTimeout) clearTimeout(feedbackTimeout);
});
</script>

<template>
  <div
    class="lex-island"
    :class="{ 'is-expanded': expanded }"
    role="region"
    aria-label="Lex Tool Island"
    @click="openBar"
    @mouseenter="handleMouseEnter"
    @mouseleave="handleMouseLeave"
  >
    <button
      v-if="!expanded"
      type="button"
      class="lex-trigger"
      aria-label="Abrir ferramentas rápidas do Lex"
      title="Lex Tool Island"
    >
      <svg viewBox="0 0 32 32" width="24" height="24" aria-hidden="true">
        <circle cx="16" cy="16" r="11" fill="none" stroke="#a9b5ff" stroke-width="2.2" />
        <circle cx="16" cy="16" r="5" fill="#f5f6ff" />
      </svg>
    </button>

    <div v-else class="lex-bar" :class="{ 'is-visible': buttonsVisible }">
      <button type="button" class="lex-btn" @click.stop="handleEditAll">Editar todos</button>
      <button type="button" class="lex-btn" @click.stop="handleViewAll">Ver todos</button>
      <button type="button" class="lex-btn" @click.stop="handleViewSelected">
        Ver selecionados
      </button>
    </div>

    <div v-if="feedback" class="lex-feedback" role="status">
      {{ feedback }}
    </div>
  </div>
</template>
