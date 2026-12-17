<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import Quill from 'quill';
import 'quill/dist/quill.snow.css';
import { sanitizeHtml } from '@/shared/sanitize';

const props = defineProps<{
  modelValue: string;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const editorEl = ref<HTMLElement | null>(null);
let quill: Quill | null = null;
let updatingFromParent = false;

onMounted(() => {
  if (!editorEl.value) return;

  quill = new Quill(editorEl.value, {
    theme: 'snow',
    placeholder: 'Escreva sua anotação aqui...',
    modules: {
      toolbar: [
        [{ header: [1, 2, 3, false] }],
        ['bold', 'italic', 'underline', 'strike'],
        [{ list: 'ordered' }, { list: 'bullet' }],
        [{ color: [] }, { background: [] }],
        [{ align: [] }],
        ['link', 'clean'],
      ],
    },
  });

  if (props.modelValue) {
    quill.clipboard.dangerouslyPasteHTML(sanitizeHtml(props.modelValue));
  }

  quill.on('text-change', () => {
    if (updatingFromParent || !quill) return;
    emit('update:modelValue', sanitizeHtml(quill.root.innerHTML));
  });
});

watch(
  () => props.modelValue,
  (nextValue) => {
    if (!quill) return;
    const currentHtml = quill.root.innerHTML;
    const safeNext = sanitizeHtml(nextValue);
    if (currentHtml !== safeNext) {
      updatingFromParent = true;
      quill.clipboard.dangerouslyPasteHTML(safeNext);
      updatingFromParent = false;
    }
  },
);

onBeforeUnmount(() => {
  quill = null;
});
</script>

<template>
  <div class="lex-quill-wrapper flex flex-1 flex-col overflow-hidden rounded-[var(--radius-md)] border border-[var(--line-strong)] bg-[var(--bg-1)]">
    <div ref="editorEl" class="flex-1" />
  </div>
</template>

<style scoped>
.lex-quill-wrapper :deep(.ql-toolbar.ql-snow) {
  border: none;
  border-bottom: 1px solid var(--line);
  background: var(--bg-2);
  padding: 8px 10px;
}

.lex-quill-wrapper :deep(.ql-container.ql-snow) {
  border: none;
  font-family: var(--font-ui);
  font-size: 14px;
  color: var(--fg-0);
  min-height: 320px;
  flex: 1;
  overflow-y: auto;
}

.lex-quill-wrapper :deep(.ql-editor.ql-blank::before) {
  color: var(--fg-3);
  font-style: normal;
}

.lex-quill-wrapper :deep(.ql-stroke) {
  stroke: var(--fg-2);
}

.lex-quill-wrapper :deep(.ql-fill) {
  fill: var(--fg-2);
}

.lex-quill-wrapper :deep(.ql-picker) {
  color: var(--fg-2);
}

.lex-quill-wrapper :deep(.ql-picker-options) {
  background: var(--bg-2);
  border-color: var(--line-strong);
}

.lex-quill-wrapper :deep(button:hover .ql-stroke),
.lex-quill-wrapper :deep(button.ql-active .ql-stroke) {
  stroke: var(--lex-300);
}

.lex-quill-wrapper :deep(button:hover .ql-fill),
.lex-quill-wrapper :deep(button.ql-active .ql-fill) {
  fill: var(--lex-300);
}
</style>
