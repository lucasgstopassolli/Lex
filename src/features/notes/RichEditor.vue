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
    placeholder: 'Comece a escrever suas ideias, checklists ou trechos de código...',
    modules: {
      toolbar: [
        [{ header: [1, 2, 3, false] }],
        ['bold', 'italic', 'underline', 'strike'],
        [{ list: 'check' }, { list: 'bullet' }, { list: 'ordered' }],
        ['blockquote', 'code-block'],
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
  <div class="lex-quill-wrapper flex min-h-0 flex-1 flex-col overflow-hidden">
    <div ref="editorEl" class="flex-1" />
  </div>
</template>

<style scoped>
.lex-quill-wrapper :deep(.ql-toolbar.ql-snow) {
  border: none;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.015);
  padding: 8px 24px;
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
}

.lex-quill-wrapper :deep(.ql-container.ql-snow) {
  border: none;
  font-family: var(--font-ui);
  font-size: 15px;
  line-height: 1.75;
  color: var(--fg-0);
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.lex-quill-wrapper :deep(.ql-editor) {
  padding: 24px 32px 48px;
  min-height: 100%;
}

.lex-quill-wrapper :deep(.ql-editor h1) {
  font-size: 1.55em;
  font-weight: 700;
  margin-bottom: 0.5em;
  letter-spacing: -0.02em;
}

.lex-quill-wrapper :deep(.ql-editor h2) {
  font-size: 1.28em;
  font-weight: 600;
  margin-top: 1em;
  margin-bottom: 0.4em;
}

.lex-quill-wrapper :deep(.ql-editor h3) {
  font-size: 1.1em;
  font-weight: 600;
  margin-top: 0.8em;
  margin-bottom: 0.35em;
}

.lex-quill-wrapper :deep(.ql-editor blockquote) {
  border-left: 2px solid var(--lex-400);
  padding-left: 14px;
  margin: 12px 0;
  color: var(--fg-1);
}

.lex-quill-wrapper :deep(.ql-editor pre.ql-syntax),
.lex-quill-wrapper :deep(.ql-editor .ql-code-block-container) {
  background: #05070d;
  border: 1px solid var(--line);
  border-radius: 0;
  color: #cbd5e1;
  font-family: var(--font-mono);
  font-size: 13px;
  padding: 12px 14px;
  margin: 12px 0;
}

.lex-quill-wrapper :deep(.ql-editor a) {
  color: var(--lex-300);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.lex-quill-wrapper :deep(.ql-editor.ql-blank::before) {
  color: var(--fg-3);
  font-style: normal;
  left: 32px;
  right: 32px;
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
  border-radius: 0;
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
